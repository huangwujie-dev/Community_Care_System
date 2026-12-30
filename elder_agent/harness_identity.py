"""智能助手身份校验回归脚本。

背景：/agent/* 只由网关注入 X-User-Id / X-User-Role（网关已剥离入站伪造头）。
以前 _identity() 直接信任请求体/查询串里的 userId、role，拿自己的 token
传别人的 userId 调 /agent/history 就能读到别人的会话记录。本脚本锁住修复：

  1. 身份只认网关注入的 X-User-Id / X-User-Role；缺头/非法 → 403；
  2. 请求体/查询串里的 userId、role 只做交叉校验，不一致 → 403；
  3. threadId 必须归属当前登录用户（elder-<uid> / elder-<uid>-* / agent_thread_<uid>）；
  4. chat / approve / reset / voice / history 五个端点统一收口，被拒不触发任何副作用；
  5. 不传 body userId/role 时仍按注入身份正常工作。

运行： cd elder_agent && python harness_identity.py
"""

import sys

import agent_service as svc
from fastapi.testclient import TestClient

PASS = 0
FAIL = 0


def ok(name, cond, extra=""):
    global PASS, FAIL
    if cond:
        PASS += 1
        print("  OK   " + name)
    else:
        FAIL += 1
        print("  FAIL " + name + (("  -> " + str(extra)) if extra else ""))


client = TestClient(svc.app, raise_server_exceptions=False)

TOKEN = "elder-5-token"
H5 = {
    "Authorization": f"Bearer {TOKEN}",
    "X-User-Id": "5",
    "X-User-Role": "1",
}

# ---- 打桩：不碰真实模型、不删真实 checkpoint ----
seen = {"history": [], "cleared": [], "ran": [], "bound": []}
svc.care_agent.history_messages = lambda graph, config: (
    seen["history"].append(config["configurable"]["thread_id"]) or []
)
svc.care_agent.pending_interrupts = lambda graph, config: []
svc._clear_thread = lambda tid: seen["cleared"].append(tid)
svc._run = lambda payload, tid: (seen["ran"].append(tid) or ([], [], None))


def reset_seen():
    for v in seen.values():
        v.clear()


def post(path, body=None, headers=None):
    return client.post(path, json=body or {}, headers=H5 if headers is None else headers)


def get(path, params=None, headers=None):
    return client.get(path, params=params or {}, headers=H5 if headers is None else headers)


print("\n[1] /agent/history：身份只认 X-User-*，body/query 身份只做交叉校验")

reset_seen()
r = get("/agent/history", {"userId": 5, "role": 1})
ok("身份一致（token=5，query userId=5）→ 200", r.status_code == 200, r.text)
ok("会话落点用网关注入的 uid（elder-5）", seen["history"] == ["elder-5"], seen["history"])

reset_seen()
r = get("/agent/history", {"userId": 2, "role": 1})
ok("越权：token=5 但 query userId=2 → 403", r.status_code == 403, r.text)
ok("被拒时不读取任何会话", seen["history"] == [], seen["history"])
ok("报错为身份不一致", "不一致" in (r.json().get("message") or ""), r.text)

reset_seen()
r = get("/agent/history", {"userId": 5, "role": 2})
ok("query role 与注入角色不一致 → 403", r.status_code == 403, r.text)
ok("被拒时无副作用", seen["history"] == [], seen["history"])

r = get("/agent/history", {})
ok("不传 query userId/role 时仍按注入身份返回 200", r.status_code == 200, r.text)
ok("默认会话 ID 为 elder-5", (r.json().get("data") or {}).get("threadId") == "elder-5", r.text)

print("\n[2] 缺少 / 伪造的网关注入头一律拒绝")

r = get("/agent/history", {"userId": 5, "role": 1}, headers={"Authorization": f"Bearer {TOKEN}"})
ok("只有 token、没有 X-User-*（直连 9010 伪造场景）→ 403", r.status_code == 403, r.text)

r = get("/agent/history", {"userId": 5, "role": 1},
        headers={"Authorization": f"Bearer {TOKEN}", "X-User-Id": "", "X-User-Role": "1"})
ok("X-User-Id 为空 → 403", r.status_code == 403, r.text)

r = get("/agent/history", {"userId": 5, "role": 1},
        headers={"Authorization": f"Bearer {TOKEN}", "X-User-Id": "abc", "X-User-Role": "1"})
ok("X-User-Id 非数字 → 403", r.status_code == 403, r.text)

r = get("/agent/history", {"userId": 5, "role": 1},
        headers={"X-User-Id": "5", "X-User-Role": "1"})
ok("有身份头但没有 Authorization → 403", r.status_code == 403, r.text)

r = get("/agent/history", {"userId": 5, "role": 1},
        headers={"Authorization": f"Bearer {TOKEN}", "X-User-Id": "5", "X-User-Role": "2"})
ok("家属角色（X-User-Role=2）即便 body role=1 → 403 只对老人开放", r.status_code == 403, r.text)
ok("角色拒绝文案正确", "只对老人账号开放" in (r.json().get("message") or ""), r.text)

print("\n[3] 五个端点统一收口：被拒不触发副作用")

BAD_BODY = {"userId": 2, "role": 1}

reset_seen()
r = post("/agent/chat", {**BAD_BODY, "message": "帮我查一下订单"})
ok("chat 传别人 userId → 403", r.status_code == 403, r.text)
ok("chat 未进入图执行", seen["ran"] == [], seen["ran"])

reset_seen()
r = post("/agent/approve", {**BAD_BODY, "approved": True})
ok("approve 传别人 userId → 403", r.status_code == 403, r.text)
ok("approve 未进入图执行", seen["ran"] == [], seen["ran"])

reset_seen()
r = post("/agent/reset", {**BAD_BODY, "threadId": ""})
ok("reset 传别人 userId → 403", r.status_code == 403, r.text)
ok("reset 未清空任何会话", seen["cleared"] == [], seen["cleared"])

r = post("/agent/voice", {**BAD_BODY, "audio": "AAAA", "format": "mp3"})
ok("voice 传别人 userId → 403", r.status_code == 403, r.text)

r = post("/agent/chat", {"message": "你好"})
ok("chat 不传 userId/role（只靠注入头）→ 200", r.status_code == 200, r.text)
ok("chat 会话落点 elder-5", seen["ran"] == ["elder-5"], seen["ran"])

r = post("/agent/voice", {"audio": ""})
ok("voice 不传身份字段通过身份校验，因无录音返回 400", r.status_code == 400, r.text)

print("\n[4] threadId 归属校验：不能靠猜别人的会话 ID 越权")

for tid, expected in [
    ("elder-5", 200),
    ("elder-5-1735000000000", 200),
    ("agent_thread_5", 200),
    ("elder-2", 403),
    ("elder-2-1735000000000", 403),
    ("agent_thread_2", 403),
    ("elder-50-1735000000000", 403),
    ("harness-order", 403),
]:
    reset_seen()
    r = get("/agent/history", {"threadId": tid})
    ok(f"history threadId={tid} → {expected}", r.status_code == expected, r.text)
    if expected == 403:
        ok(f"history threadId={tid} 被拒时不读会话", seen["history"] == [], seen["history"])

reset_seen()
r = post("/agent/reset", {"threadId": "elder-2"})
ok("reset 指向别人的会话 ID → 403", r.status_code == 403, r.text)
ok("reset 指向别人的会话 ID 时不删除数据", seen["cleared"] == [], seen["cleared"])

reset_seen()
r = post("/agent/chat", {"message": "你好", "threadId": "elder-2"})
ok("chat 指向别人的会话 ID → 403", r.status_code == 403, r.text)
ok("chat 指向别人的会话 ID 时不进入图执行", seen["ran"] == [], seen["ran"])

r = post("/agent/reset", {"threadId": "agent_thread_5"})
ok("reset 自己的会话 ID → 200", r.status_code == 200, r.text)
ok("reset 删除的是自己的会话", seen["cleared"] == ["agent_thread_5"], seen["cleared"])

# 清理打桩过程中写入的进程内身份缓存（只影响本测试进程）
for tid in ("elder-5", "agent_thread_5"):
    svc.care_agent.drop_identity(tid)

print("\n结果：" + str(PASS) + " 通过 / " + str(FAIL) + " 失败\n")
sys.exit(1 if FAIL else 0)
