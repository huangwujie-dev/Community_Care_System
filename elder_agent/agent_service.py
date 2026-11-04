"""智能助手 HTTP 服务（FastAPI，端口 9010）。

网关路由：/api/agent/** -> 本服务 /agent/**（StripPrefix=1）。

接口：
    GET  /agent/health                      存活探针
    POST /agent/chat     {message}          发一句话，返回答复或预约草稿
    POST /agent/approve  {approved}         确认/取消草稿，恢复执行
    GET  /agent/history                     当前会话历史（用于页面回显）

身份：
    小程序把登录 token 放在 Authorization 头里带过来；本服务再原样转发给网关，
    由网关校验并注入 X-User-Id / X-User-Role。请求体里的 userId 只用于拼接会话 ID
    和做「只服务老人端」的判断，拿不到任何越权能力。
"""

from __future__ import annotations

import base64
import json
import os
import re
import sqlite3
import threading
import traceback
from pathlib import Path
from typing import Any

import httpx
import uvicorn
from fastapi import FastAPI, Header
from fastapi.responses import JSONResponse
from langchain_core.messages import HumanMessage
from pydantic import BaseModel, Field

import care_agent

BASE_DIR = Path(__file__).resolve().parent
MODEL_CONFIG_FILE = BASE_DIR / ".model_config.json"
DATA_DIR = Path(os.environ.get("ELDER_DATA_DIR", BASE_DIR / "data"))
CHECKPOINT_DB = DATA_DIR / "checkpoints.sqlite"

ELDERLY_ROLE = 1
MODEL_ENV_KEYS = ("OPENAI_API_KEY", "OPENAI_BASE_URL", "OPENAI_MODEL")


def _ok(data: Any = None) -> dict:
    return {"code": 200, "message": "success", "data": data}


def _fail(message: str, code: int = 500) -> JSONResponse:
    return JSONResponse(status_code=code, content={"code": code, "message": message, "data": None})


def _friendly(exc: Exception) -> str:
    """把模型侧异常翻译成老人看得懂的话，细节只留在服务端日志。"""
    name = type(exc).__name__
    text = str(exc).lower()
    if "authentication" in name.lower() or "401" in text or "api key" in text:
        return "智能助手还没配置好模型密钥，请联系社区管理员处理。"
    if "ratelimit" in name.lower() or "429" in text:
        return "现在问的人有点多，请稍后再试一次。"
    if "timeout" in name.lower() or "connect" in text:
        return "网络有点慢，请稍后再试一次。"
    if "recursion" in name.lower() or "recursion limit" in text:
        return "这次没理清您的意思，麻烦换个说法再说一遍（比如“明天早上约外出陪同出行”）。"
    return "服务开小差了，请稍后再试一次。"


# ---------------------------------------------------------------------------
# 模型配置（与 web_app.py 共用 .model_config.json）
# ---------------------------------------------------------------------------


def _apply_model_config() -> None:
    for name in MODEL_ENV_KEYS:
        os.environ.pop(name, None)
    if not MODEL_CONFIG_FILE.exists():
        print("[model] 未找到 .model_config.json，使用环境变量中的 OPENAI_* 配置")
        return
    try:
        data = json.loads(MODEL_CONFIG_FILE.read_text(encoding="utf-8"))
    except Exception as exc:  # noqa: BLE001
        print(f"[model] 配置读取失败：{exc}")
        return
    profiles = data.get("profiles") or []
    active = next((p for p in profiles if p.get("id") == data.get("active_id")), None)
    if not active:
        return
    if active.get("api_key"):
        os.environ["OPENAI_API_KEY"] = str(active["api_key"])
    if active.get("base_url"):
        os.environ["OPENAI_BASE_URL"] = str(active["base_url"])
    model = str(active.get("model") or "").strip()
    if model:
        os.environ["OPENAI_MODEL"] = model
        care_agent.MODEL_NAME = model
    print(f"[model] {active.get('name') or model or '默认'} / {model}")


_apply_model_config()

DATA_DIR.mkdir(parents=True, exist_ok=True)
try:
    from langgraph.checkpoint.sqlite import SqliteSaver

    _ckpt_conn = sqlite3.connect(str(CHECKPOINT_DB), check_same_thread=False)
    checkpointer = SqliteSaver(_ckpt_conn)
    checkpointer.setup()
    print(f"[checkpoint] {CHECKPOINT_DB}")
except Exception as exc:  # noqa: BLE001 - 持久化不可用时退回内存
    from langgraph.checkpoint.memory import MemorySaver

    print(f"[checkpoint] 落盘失败（{exc}），改用内存 checkpoint")
    checkpointer = MemorySaver()

graph = care_agent.build_app(checkpointer)

app = FastAPI(title="Care Community Agent")

_thread_locks: dict[str, threading.Lock] = {}
_registry_lock = threading.Lock()


def _lock_for(thread_id: str) -> threading.Lock:
    with _registry_lock:
        lock = _thread_locks.get(thread_id)
        if lock is None:
            lock = threading.Lock()
            _thread_locks[thread_id] = lock
        return lock


def _clear_thread(thread_id: str) -> None:
    """删除该会话的全部 checkpoint，等价于「清空聊天记录」。

    只删数据，不动账号与业务单据：清屏后重新提问就是全新对话。
    """
    conn = globals().get("_ckpt_conn")
    if conn is not None:  # SqliteSaver 落盘模式
        with conn:
            conn.execute("DELETE FROM writes WHERE thread_id = ?", (thread_id,))
            conn.execute("DELETE FROM checkpoints WHERE thread_id = ?", (thread_id,))
        return
    storage = getattr(checkpointer, "storage", None)  # MemorySaver 兜底
    if isinstance(storage, dict):
        storage.pop(thread_id, None)


class ChatRequest(BaseModel):
    userId: int = Field(..., description="当前登录用户 ID（仅用于会话隔离）")
    role: int = Field(ELDERLY_ROLE, description="1=老人，其他角色不允许使用")
    message: str = ""
    community: str = ""
    threadId: str = ""


class ApproveRequest(BaseModel):
    userId: int
    role: int = ELDERLY_ROLE
    approved: bool = True
    note: str = ""
    threadId: str = ""


class ResetRequest(BaseModel):
    userId: int
    role: int = ELDERLY_ROLE
    threadId: str = ""


class VoiceRequest(BaseModel):
    userId: int
    role: int = ELDERLY_ROLE
    audio: str = ""          # base64 音频（小程序 readFile 直接给）
    format: str = "mp3"


# ---------------------------------------------------------------------------
# 语音转文字
#   小程序「按住说话」录一段 mp3 发过来，这里转成文字再走正常的对话流程。
#   识别用 OpenAI 兼容的 /audio/transcriptions 接口，配 ASR_API_KEY 即可启用；
#   没配就直接告诉老人「先用打字」，不会卡住。
# ---------------------------------------------------------------------------

ASR_BASE_URL = os.environ.get("ASR_BASE_URL", "https://api.openai.com/v1").rstrip("/")
ASR_MODEL = os.environ.get("ASR_MODEL", "whisper-1")
ASR_MAX_BYTES = 3 * 1024 * 1024


def _asr_key() -> str:
    return (os.environ.get("ASR_API_KEY") or "").strip()


def _transcribe(raw: bytes, fmt: str) -> str:
    resp = httpx.post(
        f"{ASR_BASE_URL}/audio/transcriptions",
        headers={"Authorization": f"Bearer {_asr_key()}"},
        data={"model": ASR_MODEL, "language": "zh", "response_format": "json"},
        files={"file": (f"voice.{fmt or 'mp3'}", raw, "audio/mpeg")},
        timeout=60,
    )
    if resp.status_code == 401:
        raise RuntimeError("语音识别的密钥无效")
    if resp.status_code >= 400:
        raise RuntimeError(f"语音识别没成功（{resp.status_code}）")
    try:
        return str(resp.json().get("text") or "").strip()
    except ValueError:
        return resp.text.strip()


def _authorization(authorization: str | None) -> str:
    value = (authorization or "").strip()
    if value.lower().startswith("bearer "):
        value = value[7:].strip()
    return value


def _identity(body_user: int, body_role: int, authorization: str | None) -> tuple[int, str]:
    token = _authorization(authorization)
    if not token:
        raise PermissionError("缺少登录凭证")
    if int(body_role) != ELDERLY_ROLE:
        raise PermissionError("智能助手目前只对老人账号开放")
    if not body_user:
        raise PermissionError("缺少用户信息")
    return int(body_user), token


def _thread_id(user_id: int, thread_id: str = "") -> str:
    return (thread_id or "").strip() or f"elder-{user_id}"


def _config(thread_id: str) -> dict:
    return {"configurable": {"thread_id": thread_id}, "recursion_limit": 40}


def _fresh_messages(messages: list[Any], before: int) -> list[Any]:
    """切出「本轮」的消息（= 本次调用新增的那些）。

    正常情况本轮新增以用户消息开头（`before` 之前都是历史）。切歪了就退回
    「最后一条用户消息之后」的兜底口径 —— 宁可只少取，也不能把历史当本轮。
    """
    fresh = list(messages or [])[max(0, int(before or 0)):]
    if not fresh or not isinstance(fresh[0], HumanMessage):
        return care_agent.round_messages(messages)
    return fresh


def _run(payload: Any, thread_id: str) -> tuple[list[Any], list[Any], dict | None]:
    """跑一次图，返回 (全量消息, 本轮新增消息, 待确认草稿)。

    为什么要把「本轮新增」单独切出来：图在 interrupt 处挂起时（等用户点确认下单），
    本轮根本没有汇总消息。若拿全量消息去倒着找答复，就会捞到**上一轮**的那句话，
    页面上表现为新回答上面又粘了一遍旧回答。按调用前的条数切片，本轮为空就是空，
    调用方好据此用固定话术兜底；表格兜底同理，不能把上一轮的表当成本轮的。
    """
    config = _config(thread_id)
    try:
        before = len(((graph.get_state(config).values or {}).get("messages")) or [])
    except Exception:  # noqa: BLE001  取不到快照就退回「按最后一条用户消息切」
        before = 0
    snapshot: dict = {}
    for state in graph.stream(payload, config, stream_mode="values"):
        snapshot = state
    messages = snapshot.get("messages") or []
    waits = care_agent.pending_interrupts(graph, config)
    draft = waits[0].value if waits else None
    return messages, _fresh_messages(messages, before), draft


# 「问服务清单」的识别：既要命中疑问词，又得落在服务/预约语境里，
# 避免把「我有哪些订单」「现在几点」也当成找服务
_ASK_WORDS = re.compile(
    r"(有哪些|有什么|都有什么|哪些|列表|清单|列出|列一下|列出来"
    r"|能约什么|可以约什么|能预约什么|能做什么|有什么可约"
    r"|看服务|看看服务|查服务|查一下服务)"
)
# 「所有/全部」这种全量限定词也算 —— 「查看所有服务」里没有任何疑问词，
# 老人口语里更常说这一类，不认就会漏掉排查（线上就这样整张表都没出现）
_FULL_WORDS = re.compile(r"(所有|全部|全量|都)")
# 取消/投诉类句子里出现「所有服务」并不是要清单，别硬塞表格
_NEG_WORDS = re.compile(r"(取消|退订|删除|投诉|退款)")


def _asks_service_list(text: str) -> bool:
    value = str(text or "")
    if "服务" not in value:
        return False
    if _ASK_WORDS.search(value):
        return True
    # 没有疑问词：先排掉「取消所有服务订单」这类，再看全量限定词
    if _NEG_WORDS.search(value):
        return False
    return bool(_FULL_WORDS.search(value))


def _fill_service_table(reply: str, question: str, messages: list[Any], thread_id: str) -> str:
    """模型完全没查服务就直接答（凭印象说「有助餐、助浴」）时，用工具补一张真实全量表。

    和 care_agent.ensure_service_table 的分工：
      · 那个负责「查过了但表格被删行/改写」；
      · 这个负责「压根没查」，直接调工具拿全量。
    """
    if not _asks_service_list(question):
        return reply
    if care_agent.latest_service_table(messages):
        return reply          # 已经查过：交给 ensure_service_table 保证行数完整
    try:
        table = str(care_agent.list_services.invoke({"keyword": ""}, _config(thread_id)) or "").strip()
    except Exception:  # noqa: BLE001  查询失败就按模型原话返回，不额外报错给老人
        return reply
    if "|" not in table or table.startswith("ERROR"):
        return reply
    # 用 attach_table 而不是直接拼到末尾：模型说的是「上面就是这 4 项服务」，
    # 表必须放它前面，否则「上面」指向的是一片空白
    return care_agent.attach_table(reply, table)


@app.get("/agent/health")
def health() -> dict:
    return {"code": 200, "data": {"status": "ok"}}


@app.post("/agent/chat")
def chat(body: ChatRequest, authorization: str | None = Header(default=None)):
    try:
        user_id, token = _identity(body.userId, body.role, authorization)
    except PermissionError as exc:
        return _fail(str(exc), 403)
    text = (body.message or "").strip()
    if not text:
        return _fail("请输入你想咨询或办理的事情", 400)

    thread_id = _thread_id(user_id, body.threadId)
    care_agent.bind_identity(thread_id, token, user_id, body.community)
    lock = _lock_for(thread_id)
    if not lock.acquire(blocking=False):
        return _fail("我还在处理上一条消息，稍等一下再说", 409)

    try:
        messages, fresh, draft = _run({"messages": [("user", text)]}, thread_id)
    except Exception as exc:  # noqa: BLE001
        traceback.print_exc()
        return _fail(_friendly(exc), 500)
    finally:
        lock.release()

    # 一律在本轮新增的消息里找答复与表格：既防止把上一轮的回答/表格当本轮结果，
    # 也保证 interrupt（等确认下单）时 final_text 返回空、走下面的固定话术
    reply = care_agent.ensure_service_table(care_agent.final_text(fresh), fresh)
    reply = _fill_service_table(reply, text, fresh, thread_id)
    if draft:
        action = "预约" if draft.get("action") == "create" else "取消"
        if not reply:
            reply = f"我整理好了{action}信息，请确认："
        elif "确认" not in reply:
            reply = f"{reply}\n\n---\n\n下面是{action}单，核对没问题就点「确认下单」。"
    return _ok({"reply": reply, "draft": draft, "threadId": thread_id})


@app.post("/agent/approve")
def approve(body: ApproveRequest, authorization: str | None = Header(default=None)):
    try:
        user_id, token = _identity(body.userId, body.role, authorization)
    except PermissionError as exc:
        return _fail(str(exc), 403)

    thread_id = _thread_id(user_id, body.threadId)
    care_agent.bind_identity(thread_id, token, user_id)
    lock = _lock_for(thread_id)
    if not lock.acquire(blocking=False):
        return _fail("正在处理，请稍候", 409)

    try:
        messages, fresh, draft = _run(care_agent.resume_payload(body.approved, body.note), thread_id)
    except Exception as exc:  # noqa: BLE001
        traceback.print_exc()
        return _fail(_friendly(exc), 500)
    finally:
        lock.release()

    reply = care_agent.final_text(fresh) or ("已取消该操作" if not body.approved else "已完成")
    return _ok({"reply": reply, "draft": draft, "threadId": thread_id})


@app.post("/agent/reset")
def reset(body: ResetRequest, authorization: str | None = Header(default=None)):
    """清屏 / 新建会话：删除指定会话的聊天记录（不动任何业务数据）。"""
    try:
        user_id, _token = _identity(body.userId, body.role, authorization)
    except PermissionError as exc:
        return _fail(str(exc), 403)

    thread_id = _thread_id(user_id, body.threadId)
    lock = _lock_for(thread_id)
    if not lock.acquire(blocking=False):
        return _fail("我还在处理上一条消息，稍等一下再清", 409)
    try:
        _clear_thread(thread_id)
    except Exception as exc:  # noqa: BLE001
        traceback.print_exc()
        return _fail(_friendly(exc), 500)
    finally:
        lock.release()

    return _ok({"threadId": thread_id, "cleared": True})


@app.post("/agent/voice")
def voice(body: VoiceRequest, authorization: str | None = Header(default=None)):
    """按住说话：把录音转成文字（识别服务通过 ASR_API_KEY 配置）。"""
    try:
        _identity(body.userId, body.role, authorization)
    except PermissionError as exc:
        return _fail(str(exc), 403)

    data = (body.audio or "").strip()
    if not data:
        return _fail("没有收到录音", 400)
    if len(data) > ASR_MAX_BYTES * 4 // 3:
        return _fail("这段话太长了，说短一点再试", 413)
    try:
        raw = base64.b64decode(data)
    except Exception:  # noqa: BLE001
        return _fail("录音格式不对，请再说一次", 400)

    if not _asr_key():
        return _fail("语音识别还没开通，先用打字告诉我吧", 501)
    try:
        text = _transcribe(raw, body.format)
    except Exception as exc:  # noqa: BLE001
        traceback.print_exc()
        return _fail(str(exc)[:60] or "语音没听清，请再说一次", 502)
    if not text:
        return _fail("没听清您说什么，请再说一次", 422)
    return _ok({"text": text})


@app.get("/agent/history")
def history(userId: int, role: int = ELDERLY_ROLE, threadId: str = "",
            authorization: str | None = Header(default=None)):
    try:
        user_id, _token = _identity(userId, role, authorization)
    except PermissionError as exc:
        return _fail(str(exc), 403)
    thread_id = _thread_id(user_id, threadId)
    config = _config(thread_id)
    try:
        messages = care_agent.history_messages(graph, config)
        waits = care_agent.pending_interrupts(graph, config)
    except Exception as exc:  # noqa: BLE001
        traceback.print_exc()
        return _fail(f"历史加载失败：{exc}", 500)
    return _ok({
        "threadId": thread_id,
        "messages": messages,
        "draft": waits[0].value if waits else None,
    })


if __name__ == "__main__":
    port = int(os.environ.get("AGENT_PORT", "9010"))
    print(f"[agent] http://127.0.0.1:{port}")
    uvicorn.run("agent_service:app", host="127.0.0.1", port=port, reload=False)
