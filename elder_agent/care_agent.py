"""社区养老智能助手：基于 LangGraph Supervisor 的「真实数据」Agent。

身份传递：
- 网关校验 token 后注入 X-User-Id / X-User-Role，Agent 只是原样转发用户 token；
- 每个 thread 的 token 存在 _IDENTITIES 里，工具通过 RunnableConfig 的 thread_id 取回。
"""

from __future__ import annotations

import os
import re
import threading
from datetime import datetime, timedelta
from typing import Any

from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, ToolMessage
from langchain_core.runnables import RunnableConfig
from langchain_core.tools import tool
from langgraph.prebuilt import create_react_agent
from langgraph.types import Command, interrupt
from langgraph_supervisor import create_supervisor

import backend

MODEL_NAME = os.getenv("OPENAI_MODEL", "deepseek-chat")

# ---------------------------------------------------------------------------
# 1. 会话身份（thread_id -> 本次登录用户）
# ---------------------------------------------------------------------------

_IDENTITIES: dict[str, dict[str, Any]] = {}
_SERVICE_CACHE: dict[str, list[dict]] = {}
_IDENTITY_LOCK = threading.Lock()

STATUS_LABELS = {
    0: "待分配",
    1: "待接单",
    2: "已接单",
    3: "服务中",
    4: "待评价",
    5: "已完成",
    6: "已取消",
}

OPEN_STATUS = (0, 1, 2, 3, 4)


def bind_identity(thread_id: str, token: str, user_id: int, community: str = "") -> None:
    with _IDENTITY_LOCK:
        _IDENTITIES[thread_id] = {
            "token": token,
            "user_id": int(user_id),
            "community": (community or "").strip(),
        }


def drop_identity(thread_id: str) -> None:
    with _IDENTITY_LOCK:
        _IDENTITIES.pop(thread_id, None)
        _SERVICE_CACHE.pop(thread_id, None)


def _context(config: RunnableConfig | None) -> dict[str, Any]:
    thread_id = ((config or {}).get("configurable") or {}).get("thread_id", "")
    ident = _IDENTITIES.get(thread_id)
    if not ident:
        raise backend.BackendError("会话已失效，请重新进入智能助手")
    return {**ident, "thread_id": thread_id}


# ---------------------------------------------------------------------------
# 2. 工具函数
# ---------------------------------------------------------------------------


def _money(value: Any) -> str:
    try:
        return f"¥{float(value):.2f}"
    except (TypeError, ValueError):
        return "—"


# 服务表格的固定表头：tools 返回、兜底补齐、小程序渲染三处共用同一份，改列名只改这里
SERVICE_TABLE_HEAD = "| 编号 | 服务名称 | 价格 | 服务商 |"
SERVICE_TABLE_DIVIDER = "| --- | --- | --- | --- |"


# 订单表格同一份，同样抽成常量；**故意不含订单号**（见 query_orders 里的说明）
ORDER_TABLE_HEAD = "| 服务 | 服务日期 | 状态 | 金额 |"
ORDER_TABLE_DIVIDER = "| --- | --- | --- | --- |"


def _order_when(order: dict) -> str:
    """订单的「服务日期」：日期 + 时段，缺的用破折号补，避免单元格空着"""
    when = f"{order.get('appointmentDate') or '—'} {order.get('appointmentTime') or ''}".strip()
    return when or "—"


def service_table(rows: list[dict]) -> str:
    """把上架服务渲染成 Markdown 表格。

    单独抽出来是为了让 agent_service 在「模型把表格漏掉/删行」时能用同一份格式
    重新生成，不必让模型再抄一遍。
    """
    lines = [SERVICE_TABLE_HEAD, SERVICE_TABLE_DIVIDER]
    for row in rows or []:
        name = row.get("name") or "未命名服务"
        price = f"{_money(row.get('price'))}/{row.get('unit') or '次'}"
        lines.append(f"| {row.get('id')} | {name} | {price} | {row.get('providerName') or '—'} |")
    return "\n".join(lines)


def _service_rows(ident: dict) -> list[dict]:
    thread_id = str(ident.get("thread_id") or "")
    if thread_id and thread_id in _SERVICE_CACHE:
        return _SERVICE_CACHE[thread_id]
    rows = backend.list_services(ident["token"], ident.get("community", ""))
    if thread_id:
        _SERVICE_CACHE[thread_id] = rows
    return rows


def _refresh_services(ident: dict) -> list[dict]:
    rows = backend.list_services(ident["token"], ident.get("community", ""))
    thread_id = str(ident.get("thread_id") or "")
    if thread_id:
        _SERVICE_CACHE[thread_id] = rows
    return rows


def _match_service(rows: list[dict], token_text: str) -> dict | None:
    """按「定价ID / 服务名 / 关键词」定位一个服务。

    LLM 经常把服务名直接塞进 service_id，所以这里做三级匹配。
    """
    text = str(token_text or "").strip()
    if not text:
        return None
    for row in rows:
        if str(row.get("id")) == text:
            return row
    lowered = text.lower()
    for row in rows:
        if str(row.get("name") or "").lower() == lowered:
            return row
    # 关键词包含：优先取名字最短的（更精确，避免「助浴」命中「上门助浴+按摩」）
    hits = [
        row for row in rows
        if lowered and (
            lowered in str(row.get("name") or "").lower()
            or str(row.get("name") or "").lower() in lowered
        )
    ]
    if hits:
        return min(hits, key=lambda r: len(str(r.get("name") or "")))
    # 去掉「服务 / 预约 / 帮我」等噪声词再试一次。
    # 时间词也要剥：模型有时把用户的整句话当 service_id 塞进来
    # （「明天早上帮我预约外出陪同服务」），留着「明天早上」就永远匹配不上。
    cleaned = re.sub(
        r"(帮我|帮忙|预约|预定|下单|一个|一下|服务|的|了|吧|呢|"
        r"今天|明天|后天|早上|早晨|上午|中午|下午|傍晚|晚上|凌晨)",
        "", text,
    )
    if cleaned and cleaned != text:
        return _match_service(rows, cleaned)
    return None


def _resolve_date(value: str, allow_month: bool = False) -> tuple[str, str]:
    """'今天/明天/后天/YYYY-MM-DD' → (ISO 日期, 人类可读标签)，失败返回 ('','')。

    allow_month=True 时额外认「这个月/上个月/下个月」，此时返回的是月份前缀
    'YYYY-MM'（标签为「2026年11月」）—— 调用方用 startswith 匹配，
    对 "2026-11-05 09:00:00" 这种 datetime 字符串一样成立。
    下单按钮那种需要精确日期的场景不要开这个开关，否则会拿到半个日期。
    """
    text = str(value or "").strip()
    today = datetime.now().date()
    offset = None
    if re.search(r"今天|今日|today", text, re.I):
        offset = 0
    elif re.search(r"明天|明日|tomorrow", text, re.I):
        offset = 1
    elif "后天" in text:
        offset = 2
    if offset is not None:
        target = today + timedelta(days=offset)
        return target.isoformat(), target.isoformat()
    if allow_month:
        # 「这个月 / 本月 / 当月」不带方向，「上个月 / 下个月」带方向，分开判断
        month = re.search(r"(这个月|这月|本月|当月|上个月|上月|上一个月|下个月|下月|下一个月)", text)
        if month:
            first = today.replace(day=1)
            word = month.group(1)
            if word.startswith("上"):
                first = (first - timedelta(days=1)).replace(day=1)
            elif word.startswith("下"):
                first = (first + timedelta(days=32)).replace(day=1)
            return f"{first:%Y-%m}", f"{first.year}年{first.month}月"
    found = re.search(r"\d{4}-\d{1,2}-\d{1,2}", text)
    if not found:
        return "", ""
    try:
        target = datetime.strptime(found.group(0), "%Y-%m-%d").date()
    except ValueError:
        return "", ""
    if target < today:
        return "", ""
    return target.isoformat(), target.isoformat()


PERIOD_DEFAULT = {
    "凌晨": "05:00",
    "早上": "09:00",
    "早晨": "09:00",
    "上午": "09:00",
    "中午": "12:00",
    "下午": "14:00",
    "傍晚": "17:00",
    "晚上": "18:00",
}


def _resolve_time(value: str) -> tuple[str, bool]:
    """→ (HH:MM, 是否按时段推断)。识别不了返回 ('', False)。"""
    text = str(value or "").strip()
    if not text:
        return "", False
    match = re.search(r"(上午|下午|晚上|中午|早上|凌晨|傍晚|早晨)?\s*(\d{1,2})\s*[点:：时]\s*(\d{1,2})?", text)
    if match:
        period, hour, minute = match.group(1), int(match.group(2)), int(match.group(3) or 0)
        if period in ("下午", "晚上", "中午", "傍晚") and hour < 12:
            hour += 12
        if hour > 23 or minute > 59:
            return "", False
        return f"{hour:02d}:{minute:02d}", False
    for word, default in PERIOD_DEFAULT.items():
        if word in text:
            return default, True
    return "", False


def _status_text(status: Any) -> str:
    try:
        return STATUS_LABELS.get(int(status), str(status))
    except (TypeError, ValueError):
        return str(status)


@tool
def list_services(keyword: str = "", config: RunnableConfig = None) -> str:
    """查看社区当前可预约的养老服务、价格与服务商。可按“助行 / 助餐 / 助浴 / 保洁 / 康复 / 陪诊”等关键词筛选。只读操作。"""
    try:
        ident = _context(config)
        rows = _refresh_services(ident)
    except backend.BackendError as exc:
        return f"ERROR: {exc}"
    tokens = [k.strip() for k in re.split(r"[,，、/和及\s]+", keyword or "") if k.strip()]
    if tokens:
        rows = [
            row for row in rows
            if any(tok in str(row.get("name") or "") + str(row.get("description") or "") for tok in tokens)
        ]
    if not rows:
        return f"当前没有与“{keyword}”匹配的可预约服务。"
    return f"当前可预约服务（共 {len(rows)} 项）：\n" + service_table(rows)


@tool
def query_orders(status: str = "", date: str = "", by: str = "created", config: RunnableConfig = None) -> str:
    """查询当前老人的养老服务订单。只读操作。

    date 支持 today / yesterday / tomorrow / YYYY-MM-DD / 这个月(本月) / 上个月 / 下个月，留空表示不限日期。
    by=created 按下单日期（默认），by=service 按服务日期。
    用户提到“今天/明天/这个月/最近”时把相对词原样放进 date，由工具按服务器时间换算，
    不要自己换算成具体日期（模型算日期经常错）。
    """
    try:
        ident = _context(config)
        orders = backend.list_orders(ident["token"], ident["user_id"])
    except backend.BackendError as exc:
        return f"ERROR: {exc}"

    target, label = ("", "")
    if str(date or "").strip():
        target, label = _resolve_date(date, allow_month=True)
        if not target:
            return f"ERROR: 无法识别日期“{date}”，请用 today / yesterday / tomorrow / YYYY-MM-DD / 这个月 / 上个月。"

    by_service = str(by or "").strip().lower() in ("service", "appointment", "服务")
    field = "appointmentDate" if by_service else "createTime"
    rows = []
    for order in orders:
        if status:
            wanted = str(status).strip()
            if wanted != str(order.get("status")) and wanted not in _status_text(order.get("status")):
                continue
        if target:
            value = str(order.get(field) or "")
            if not value.startswith(target):
                continue
        rows.append(order)

    field_name = "服务日期" if by_service else "下单日期"
    prefix = f"查询口径：{field_name}" + (f"，{label}" if label else "") + "\n"
    if not rows:
        cond = "、".join([x for x in [label, status] if x])
        return prefix + f"没有查询到{cond or '当前'}的订单。"
    rows.sort(key=lambda o: str(o.get("createTime") or ""), reverse=True)
    # 表格里**不放订单号**：老人看不懂也没法用，还会把服务名挤成两行。
    # 指认某笔订单改用「服务 + 服务日期」，cancel_service_order 同样按这两个字段定位。
    lines = [
        ORDER_TABLE_HEAD,
        ORDER_TABLE_DIVIDER,
    ]
    for order in rows:
        lines.append(
            f"| {order.get('serviceName') or '—'} | {_order_when(order)} | "
            f"{_status_text(order.get('status'))} | {_money(order.get('amount'))} |"
        )
    return prefix + f"共 {len(rows)} 条订单：\n" + "\n".join(lines)


@tool
def get_profile(config: RunnableConfig = None) -> str:
    """查看当前老人的个人信息、所在社区与常用服务地址。只读操作。"""
    try:
        ident = _context(config)
        user = backend.get_profile(ident["token"], ident["user_id"])
    except backend.BackendError as exc:
        return f"ERROR: {exc}"
    name = user.get("realName") or "老人"
    phone = user.get("phone") or ""
    if phone and len(phone) == 11:
        phone = phone[:3] + "****" + phone[-4:]
    community = ident.get("community") or ""
    address = user.get("address") or ""
    full = " ".join(x for x in [community, address] if x) or "未填写"
    return (
        f"老人信息：{name}\n"
        f"联系电话：{phone or '未填写'}\n"
        f"所在社区：{community or '未选择'}\n"
        f"服务地址：{full}"
    )


@tool
def get_current_time() -> str:
    """查询服务器当前的日期、时间与星期，用于回答“现在几点/今天几号/星期几”。只读操作。"""
    now = datetime.now()
    weekdays = "一二三四五六日"
    return f"当前时间：{now:%Y-%m-%d %H:%M:%S}（星期{weekdays[now.weekday()]}）"


@tool
def create_service_order(service_id: str, service_date: str, service_time: str = "",
                         note: str = "", config: RunnableConfig = None) -> str:
    """为当前老人预约一项养老服务。敏感写操作：会先生成待确认的预约草稿，
    用户在小程序里点“确认下单”后才会真正提交。

    service_id 可以是服务编号（表格里的“编号”），也可以直接传服务名称。
    service_date 支持 YYYY-MM-DD 或“今天/明天/后天”。
    service_time 支持“09:00 / 9点 / 明天早上”；只说了时段时按该时段默认时间填充。
    """
    try:
        ident = _context(config)
        rows = _service_rows(ident)
        service = _match_service(rows, service_id)
        if service is None:
            names = "、".join(str(r.get("name")) for r in rows[:8])
            return f"ERROR: 没有找到“{service_id}”对应的服务。当前可预约：{names}"
        date_iso, _ = _resolve_date(service_date)
        if not date_iso:
            return f"ERROR: 无法识别预约日期“{service_date}”，请说明是今天、明天还是具体日期。"
        time_text, guessed = _resolve_time(service_time)
        if not time_text:
            time_text = "09:00"
            guessed = True
    except backend.BackendError as exc:
        return f"ERROR: {exc}"

    address = ""
    try:
        user = backend.get_profile(ident["token"], ident["user_id"])
        address = " ".join(x for x in [ident.get("community", ""), str(user.get("address") or "")] if x)
    except backend.BackendError:
        address = ident.get("community", "")

    draft = {
        "type": "order_draft",
        "action": "create",
        "serviceId": service.get("id"),
        "providerId": service.get("providerId"),
        "itemId": service.get("itemId"),
        "serviceName": service.get("name"),
        "providerName": service.get("providerName") or "",
        "price": service.get("price"),
        "unit": service.get("unit") or "次",
        "serviceDate": date_iso,
        "serviceTime": time_text,
        "timeGuessed": guessed,
        "address": address,
        "note": note or "",
    }

    # 关键：暂停等用户确认。恢复时本节点会从头重跑，所以上面只做只读查询。
    decision = interrupt(draft)
    approved = bool(decision.get("approved")) if isinstance(decision, dict) else bool(decision)
    if not approved:
        return "REJECTED: 用户取消了本次预约，没有生成订单。"

    payload = {
        "providerId": draft["providerId"],
        "itemId": draft["itemId"],
        "elderlyUserId": ident["user_id"],
        "appointmentDate": draft["serviceDate"],
        "appointmentTime": draft["serviceTime"],
        "address": draft["address"],
        "remark": draft["note"],
    }
    try:
        order = backend.create_order(ident["token"], payload)
    except backend.BackendError as exc:
        return f"ERROR: 下单失败：{exc}"
    return (
        "ORDER_CREATED: 已下单成功\n"
        f"订单号：{order.get('orderNo') or order.get('id')}\n"
        f"服务：{draft['serviceName']}（{draft['providerName'] or '平台派单'}）\n"
        f"时间：{draft['serviceDate']} {draft['serviceTime']}\n"
        f"地址：{draft['address'] or '以档案地址为准'}\n"
        f"金额：{_money(order.get('amount') or draft['price'])}"
    )


def _match_orders(orders: list[dict], order_no: str = "", service: str = "", date: str = "") -> list[dict]:
    """按「订单号」或「服务名 + 服务日期」挑订单。

    订单表格从 2026-11 起不再显示订单号（老人看不懂，也把服务名挤成两行），
    所以主路径是按服务和日期指认；order_no 只在用户真的报了单号时才用。
    """
    no = str(order_no or "").strip()
    if no:
        return [o for o in orders
                if str(o.get("orderNo") or "") == no or str(o.get("id") or "") == no]

    name = str(service or "").strip()
    day = ""
    if str(date or "").strip():
        day, _ = _resolve_date(date)
        if not day:
            day = str(date).strip()
    if not name and not day:
        return []

    picked = []
    for order in orders:
        if name and name not in str(order.get("serviceName") or ""):
            continue
        if day and not str(order.get("appointmentDate") or "").startswith(day):
            continue
        picked.append(order)
    return picked


def _order_brief(order: dict) -> str:
    """订单的一句话描述（**不含订单号**）：让老人和模型都能对上号"""
    return f"{order.get('serviceName') or '服务'}（{_order_when(order)}，{_status_text(order.get('status'))}）"


@tool
def cancel_service_order(order_no: str = "", service: str = "", date: str = "",
                         reason: str = "", config: RunnableConfig = None) -> str:
    """取消当前老人一笔尚未开始的订单。敏感写操作：需要用户确认。

    定位方式：优先用 order_no；用户只说了「取消明天的助浴」这种，就传 service（服务名）
    和 date（服务日期，支持 今天/明天/YYYY-MM-DD），不要凭猜编造订单号。
    """
    try:
        ident = _context(config)
        orders = backend.list_orders(ident["token"], ident["user_id"])
    except backend.BackendError as exc:
        return f"ERROR: {exc}"

    picked = _match_orders(orders, order_no, service, date)
    if not picked:
        cond = "、".join([x for x in [service, date, order_no] if str(x or "").strip()])
        return f"ERROR: 没有找到{('“' + cond + '”的') if cond else ''}订单。"
    if len(picked) > 1:
        # 多笔都能对上：列出候选（无订单号）让模型追问，绝不擅自挑一笔取消
        options = "；".join(_order_brief(o) for o in picked[:5])
        return f"ERROR: 有 {len(picked)} 笔订单都符合，请确认是哪一笔：{options}"
    target = picked[0]
    if int(target.get("status") or 0) not in (0, 1, 2):
        return f"ERROR: 订单 {target.get('orderNo')} 当前状态为{_status_text(target.get('status'))}，无法取消。"

    draft = {
        "type": "order_draft",
        "action": "cancel",
        "orderId": target.get("id"),
        "orderNo": target.get("orderNo"),
        "serviceName": target.get("serviceName"),
        "serviceDate": str(target.get("appointmentDate") or ""),
        "serviceTime": target.get("appointmentTime") or "",
        "address": target.get("address") or "",
        "amount": target.get("amount"),
        "note": reason or "",
    }
    decision = interrupt(draft)
    approved = bool(decision.get("approved")) if isinstance(decision, dict) else bool(decision)
    if not approved:
        return "REJECTED: 用户放弃了取消操作。"
    try:
        backend.cancel_order(ident["token"], target.get("id"))
    except backend.BackendError as exc:
        return f"ERROR: 取消失败：{exc}"
    return f"ORDER_CANCELLED: 订单 {target.get('orderNo')} 已取消。"


# ---------------------------------------------------------------------------
# 3. Agent 提示词
# ---------------------------------------------------------------------------

SUPERVISOR_PROMPT = """【角色：SUPERVISOR】你是社区养老服务平台的智能调度中心，服务对象是老人本人。
你不直接调用业务工具，只负责理解诉求、拆解任务并转交专职 Agent。

可用 Agent：
- service_advisor：只读查询（可预约服务与价格、历史订单、个人信息、当前时间）
- order_agent：写操作（预约下单、取消订单）

路由规则：
1. 查服务、价格、服务商 -> service_advisor
2. 查订单、查个人信息 -> service_advisor
3. 问“现在几点/今天几号/星期几” -> service_advisor 调 get_current_time，禁止凭记忆回答
4. 表达“帮我约/订/预约”的下单诉求 -> **直接交给 order_agent**，它自己会查服务核对名称，
   不要先转 service_advisor 查一遍再回来（那样要多跑一轮）；
   取消订单（含“退订/不要了/帮我取消”等说法） -> **也直接交给 order_agent**，
   不要先转 service_advisor 查一遍；它自己会按「服务名 + 服务日期」定位订单并生成取消确认卡，
   查不到会如实说没有；
   订单表格**不显示订单号**，所以不要向老人索要订单号；老人说“取消明天那次助浴”就够了；
   不能跳过核实直接下单，也不能只回复“请自行去预约”
5. 闲聊、追问、汇总 -> 直接回答
6. 不要编造服务、订单、价格；执行结果以工具返回为准
7. 最终答复必须**原样保留**子 Agent 给出的 Markdown 表格：
   - 表格有几行就抄几行，一行都不能删、不能合并、不能"举例说明"；
   - 不能把表格改写成段落或一串服务名（「有 A、B、C 三项」这种不算表格，不允许）；
   - 服务表保留「编号 / 价格 / 服务商」三列；订单表保留「服务 / 服务日期 / 状态 / 金额」四列，
     **不要给订单表补订单号列**（老人在小程序里看到的就是这四列）；
   - 可以在表格前面加一句总数（如「社区现在能约的有 4 项」），表格后面加一句提示，
     但表格本身必须完整出现在答复里
8. 用户问「有哪些服务 / 能约什么」时，必须转 service_advisor 用工具查，
   禁止凭记忆或凭上一轮的回答直接说
9. 下单如果缺日期就问日期；如果只说了“明天早上/下午”这种时段，可以直接用，
   order_agent 会按时段默认时间生成草稿，用户还能在卡片里改
10. 面向老人的措辞要简短、口语化、不用专业术语
"""

ADVISOR_PROMPT = """【角色：SERVICE_ADVISOR】你是社区养老服务顾问，只做查询与核实，绝不创建或修改订单。

可用工具：
- list_services 查可预约服务（可按“助行/助餐/助浴/保洁/康复/陪诊”筛选）
- query_orders 查订单（date 支持 今天/明天/昨天/这个月/上个月 或 YYYY-MM-DD；by=created 按下单日期，by=service 按服务日期）
- get_profile 查老人个人信息与服务地址
- get_current_time 查当前日期时间

硬性要求：
1. 服务列表、订单列表必须用 Markdown 表格输出，不能改成一句话概括；
   订单表格固定四列「服务 | 服务日期 | 状态 | 金额」，**不要加订单号列**（老人看不懂、也不是给他的凭据）；
2. 用户问「有哪些服务 / 能约什么 / 都有什么」这类不限类别的问法时：
   - 调 list_services 时 keyword 必须留空，拿社区**全部**上架服务；
   - 返回几项就列几项，**一行都不能省略、不能按推荐度挑着说**；
   - 表格前后可以各加一句口语化说明（如「现在能约的有 4 项」/「想约哪项告诉我」），
     但表格本身要完整，编号、价格、服务商三列都要保留（编号下单要用）；
3. 服务编号必须原样保留（下单要用），价格原样保留；
4. 涉及“今天/明天”必须把相对词传给 query_orders 的 date 参数，不要自己算日期；
5. 用户要下单或取消时，你只负责核实服务/订单，然后把结论交回调度中心；
6. 查不到就如实说没有，不要编造。
"""

ORDER_PROMPT = """【角色：ORDER_AGENT】你负责预约下单和取消订单，下单前可查服务核对。

下单前先用 list_services 核对服务是否存在、编号和单价（用户说的“助行”之类若没有对应项，
就列出可约的服务让老人挑，不要硬编）。核对完再调用 create_service_order。

下单：调用 create_service_order，service_id 用服务编号（也接受服务名称），
service_date 传“明天”或 YYYY-MM-DD，service_time 传“早上/下午/09:00”。
工具会先生成预约草稿并暂停等用户确认，返回值可能是：
- ORDER_CREATED: 已下单成功（附订单号）-> 如实告诉老人订单号和上门时间
- REJECTED: 用户取消了 -> 说明没有下单
- ERROR: 失败原因 -> 原样转述，不要编造成成功
取消：调用 cancel_service_order，传 service（服务名）和 date（服务日期，可传“明天”）。
只有用户自己报了订单号时才传 order_no —— 订单表格不显示订单号，别编一个出来。

严禁在没有工具结果时说“已下单/已取消”。执行完把结果如实汇报，控制权会自动回到调度中心。
"""


# ---------------------------------------------------------------------------
# 4. 组装图
# ---------------------------------------------------------------------------


def build_model():
    from langchain_openai import ChatOpenAI

    if not os.getenv("OPENAI_API_KEY"):
        raise RuntimeError(
            "智能助手服务器下线,请稍后尝试！")
    disable_thinking = os.getenv("OPENAI_DISABLE_THINKING", "1") != "0"

    class ReasoningChatOpenAI(ChatOpenAI):
        """DeepSeek 思考模式兼容：保留并回传 reasoning_content。"""

        def _create_chat_result(self, response: Any, generation_info: Any = None):
            result = super()._create_chat_result(response, generation_info)
            if disable_thinking:
                return result
            try:
                raw = response if isinstance(response, dict) else response.model_dump()
                for generation, choice in zip(result.generations, raw.get("choices") or []):
                    reasoning = (choice.get("message") or {}).get("reasoning_content")
                    if reasoning and isinstance(generation.message, AIMessage):
                        generation.message.additional_kwargs["reasoning_content"] = reasoning
            except Exception:  # noqa: BLE001
                pass
            return result

        def _get_request_payload(self, input_: Any, *, stop: list[str] | None = None, **kwargs: Any) -> dict:
            payload = super()._get_request_payload(input_, stop=stop, **kwargs)
            if disable_thinking:
                return payload
            messages = self._convert_input(input_).to_messages()
            for source, target in zip(messages, payload.get("messages") or []):
                if not isinstance(target, dict) or target.get("role") != "assistant":
                    continue
                reasoning = (source.additional_kwargs or {}).get("reasoning_content") if isinstance(source, AIMessage) else None
                if reasoning:
                    target["reasoning_content"] = reasoning
                elif target.get("tool_calls"):
                    target["reasoning_content"] = "（系统自动转交）"
            return payload

    extra_body = {"thinking": {"type": "disabled"}} if disable_thinking else None
    print(f"[model] 使用 {MODEL_NAME}（思考模式：{'关闭' if disable_thinking else '开启'}）")
    return ReasoningChatOpenAI(
        model=MODEL_NAME,
        temperature=0,
        base_url=os.getenv("OPENAI_BASE_URL") or None,
        extra_body=extra_body,
    )

##agent流程
def build_app(checkpointer: Any) -> Any:
    model = build_model()
    now = datetime.now()
    weekdays = "一二三四五六日"
    time_note = (
        f"\n\n【系统时间】{now:%Y-%m-%d %H:%M:%S}（星期{weekdays[now.weekday()]}）。"
        f"涉及“今天/明天/现在”以此为准。"
    )

    advisor = create_react_agent(
        model,
        tools=[list_services, query_orders, get_profile, get_current_time],
        name="service_advisor",
        prompt=ADVISOR_PROMPT + time_note,
    )
    order_agent = create_react_agent(
        model,
        tools=[list_services, create_service_order, cancel_service_order, query_orders],
        name="order_agent",
        prompt=ORDER_PROMPT + time_note,
    )
    workflow = create_supervisor(
        [advisor, order_agent],
        model=model,
        prompt=SUPERVISOR_PROMPT + time_note,
        output_mode="full_history",
        parallel_tool_calls=False,
        add_handoff_messages=True,
        add_handoff_back_messages=True,
    )
    return workflow.compile(checkpointer=checkpointer)


# ---------------------------------------------------------------------------
# 5. 运行辅助
# ---------------------------------------------------------------------------

#获取当前挂起的中断（等待用户确认的草稿）
def pending_interrupts(app: Any, config: dict) -> list[Any]:
    snapshot = app.get_state(config)
    return [item for task in snapshot.tasks for item in (task.interrupts or ())]

#提取本轮最后一条 AI 回复的正文
def final_text(messages: list[BaseMessage]) -> str:
    """取**本轮**最后一条有正文的 AI 消息作为答复。

    必须限定在本轮（最后一条用户消息之后）：下单要用户点确认时，图在 interrupt 处
    挂起，supervisor 还没来得及写汇总，本轮一条「无 tool_calls 的 AI 消息」都没有。
    早先在这里直接倒着找全量消息，就会退回到**上一轮**的答复 ——
    表现为下单卡片上方又出现一遍上一条回答（连里面的时间都还是上一条的）。
    本轮没汇总就返回空串，交给调用方用「我整理好了预约信息，请确认」这种固定话术兜底。
    """
    for message in reversed(_round_messages(messages)):
        if isinstance(message, AIMessage) and not getattr(message, "tool_calls", None):
            content = message.content
            if isinstance(content, list):
                content = "".join(
                    part.get("text", "") if isinstance(part, dict) else str(part) for part in content
                )
            if str(content).strip():
                return str(content).strip()
    return ""

# 意图路由结果（评测脚本与 /agent/chat 响应共用）：Supervisor 本轮把任务交给了谁
ROUTE_ADVISOR = "service_advisor"
ROUTE_ORDER = "order_agent"
ROUTE_DIRECT = "direct"


def route_of(messages: list[Any]) -> str:
    """从本轮消息识别实际意图路由（以真实 handoff 工具调用为准，不是模型自报）。

    Supervisor 通过 transfer_to_<agent> 工具交接：
      · 出现 transfer_to_order_agent → order_agent（下单/取消；取消即使先经 advisor 核实也算）
      · 只有 transfer_to_service_advisor → service_advisor（查服务 / 订单 / 档案 / 时间）
      · 两者都没有 → direct（闲聊、问候，Supervisor 直接回答）
    """
    advisors = False
    for message in messages or []:
        for call in (getattr(message, "tool_calls", None) or []):
            name = str((call or {}).get("name") or "")
            if name == "transfer_to_order_agent":
                return ROUTE_ORDER
            if name == "transfer_to_service_advisor":
                advisors = True
        name = str(getattr(message, "name", "") or "")
        if name == ROUTE_ORDER:
            return ROUTE_ORDER
        if name == ROUTE_ADVISOR:
            advisors = True
    return ROUTE_ADVISOR if advisors else ROUTE_DIRECT


#从消息中提取纯文本内容
def _message_text(message: Any) -> str:
    """消息正文（兼容 content 为分段列表的多模态格式）。"""
    content = getattr(message, "content", "")
    if isinstance(content, list):
        return "".join(
            part.get("text", "") if isinstance(part, dict) else str(part) for part in content
        )
    return str(content or "")

#判断是否为表格行

def _is_table_line(line: str) -> bool:
    text = str(line or "").strip()
    return len(text) > 2 and text.startswith("|") and text.endswith("|")

#判断是否为分隔行

def _is_divider(line: str) -> bool:
    cells = [cell.strip() for cell in str(line or "").strip().strip("|").split("|")]
    return bool(cells) and all(re.fullmatch(r":?-{1,}:?", cell or "") for cell in cells)

#计算表格数据行数

def _table_data_rows(text: str) -> int:
    """第一个连续表格块的数据行数（表头与分隔行不算）。"""
    started = False
    total = 0
    for line in str(text or "").split("\n"):
        if _is_table_line(line):
            # 记住「已经进到表格里」，否则后面的 break 和 -1 都不生效
            started = True
            # 如果是分隔行则跳过
            if not _is_divider(line):
                total += 1
            continue
        if started:
            break
    # total 含表头，减掉
    return max(0, total - 1) if started else 0

#过滤本轮消息，只保留本轮内容

def _round_messages(messages: list[BaseMessage]) -> list[BaseMessage]:
    """只取本轮（最后一条用户消息之后）的消息，避免把历史轮次的表格算进来。"""
    items = list(messages or [])
    for i in range(len(items) - 1, -1, -1):
        if isinstance(items[i], HumanMessage):
            return items[i:]
    return items

#公开别名：agent_service 在「按条数切片失败」时也要用同一套兜底口径

# 公开别名：agent_service 在「按条数切片失败」时也要用同一套兜底口径
round_messages = _round_messages

#从本轮消息中提取最新服务表格

def latest_service_table(messages: list[BaseMessage]) -> str:
    """本轮 list_services 工具的真实返回表格 —— 服务列表最权威的一份。"""
    for message in reversed(_round_messages(messages)):
        if not isinstance(message, ToolMessage):
            continue
        if str(getattr(message, "name", "") or "") != "list_services":
            continue
        text = _message_text(message)
        lines = [line.strip() for line in text.split("\n") if _is_table_line(line)]
        if lines:
            return "\n".join(lines)
    return ""

#从文本中提取表格

def _extract_table(text: str) -> str:
    """取文本里第一个连续的表格块（中间不断行）。"""
    block: list[str] = []
    for line in str(text or "").split("\n"):
        if _is_table_line(line):
            block.append(line.strip())
        elif block:
            break
    return "\n".join(block)

#从本轮消息中提取最佳服务表格

def best_service_table(messages: list[BaseMessage]) -> str:
    """本轮里能找到的最全的一份服务表。

    为什么不能只看 ToolMessage：supervisor 模式下，子 Agent「查完服务」的答复
    和调度中心的汇总会是**两条独立的 AI 消息**，页面只展示最后一条（汇总），
    表格就留在前一条里被丢掉了 —— 于是老人看到「上面就是 4 项服务」却什么表都没有。
    所以这里退一步，把本轮 AI 消息里自带的表格也当作候选，取数据行最多的那一份。
    """
    tool_table = latest_service_table(messages)
    if tool_table:
        return tool_table
    best = ""
    best_rows = 0
    for message in _round_messages(messages):
        if not isinstance(message, AIMessage):
            continue
        table = _extract_table(_message_text(message))
        rows = _table_data_rows(table)
        if rows > best_rows:
            best, best_rows = table, rows
    return best

#同步表格行数中的数字

_COUNT_AFTER = re.compile(r"((?:共|一共|现在有|有|能约|可以约)\s*)(\d+)(\s*项)")
#同步表格行数中的数字
_COUNT_SERVICE = re.compile(r"(\d+)(\s*项服务)")


def _sync_table_count(text: str, want: int) -> str:
    """把「共 4 项」「4 项服务」里的数字改成表格的真实行数。

    模型汇总时常把数量抄错（明明 5 项写成 4 项），表格又插在同一段里，
    数字和行数对不上老人会以为漏了。
    只认「共/有/能约 + N 项」和「N 项服务」两种形态 —— 像「第 2 项」
    这种指代具体某一条的说法绝不能动。
    """
    if want <= 0:
        return text
    value = str(text or "")

    def after(match: re.Match) -> str:
        if match.group(2) == str(want):
            return match.group(0)
        return f"{match.group(1)}{want}{match.group(3)}"

    def before(match: re.Match) -> str:
        if match.group(1) == str(want):
            return match.group(0)
        return f"{want}{match.group(2)}"

    value = _COUNT_AFTER.sub(after, value)
    return _COUNT_SERVICE.sub(before, value)


def attach_table(reply: str, table: str) -> str:
    """把完整表格接到答复里，位置取决于原文的指代方向。

      · 表格已经够全            → 原样返回；
      · 有表但行数不全          → 原地替换（守住「上面/如下」的指代）；
      · 没表且原文说「上面这些」→ 表格放前面，否则补在末尾。
    """
    if not table:
        return reply
    want = _table_data_rows(table)
    if want <= 0:
        return reply
    reply = _sync_table_count(reply, want)
    if _table_data_rows(reply) >= want:
        return reply
    if _table_data_rows(reply) > 0:
        return _replace_first_table(reply, table)

    kept = drop_table_lines(reply)
    if not kept:
        return table
    # 没有表格却写「上面这些」：把表放前面，指代才成立
    if re.search(r"(上面|以上|前面|刚才)", kept) and not re.search(r"(下面|如下|以下)", kept):
        return f"{table}\n\n{kept}"
    return f"{kept}\n\n{table}"


def _replace_first_table(text: str, table: str) -> str:
    """把第一个表格块整体换成 table，保持它在原文里的位置。

    模型常在表格前后写「上面这些」「如下」，如果把旧表格删掉再追加到末尾，
    这些指代就错位了，所以有表就原地替换、没有才追加。
    """
    lines = str(text or "").split("\n")
    start = end = None
    for i, line in enumerate(lines):
        if _is_table_line(line):
            if start is None:
                start = i
            end = i
        elif start is not None:
            break
    if start is None:
        return text
    return "\n".join(lines[:start] + table.split("\n") + lines[end + 1:])


def ensure_service_table(reply: str, messages: list[BaseMessage]) -> str:
    """保证「问有哪些服务」的答复里出现**完整**表格。

    supervisor 汇总子 Agent 的答复时，经常把表格改写成一句话、或只留前几行，
    老人就看不到全部服务。这里以工具的原始返回为准兜底（工具没查到就用本轮
    子 Agent 自己写的那张表），再按原文的指代方向把表接回去。
    """
    return attach_table(reply, best_service_table(messages))


def drop_table_lines(text: str) -> str:
    """去掉文本里的 Markdown 表格行，只留自然语言部分。"""
    kept = "\n".join(line for line in str(text or "").split("\n") if not _is_table_line(line))
    return re.sub(r"\n{3,}", "\n\n", kept).strip()


def history_messages(app: Any, config: dict) -> list[dict]:
    snapshot = app.get_state(config)
    result = []
    for message in snapshot.values.get("messages", []) if snapshot.values else []:
        role = getattr(message, "type", "")
        if role not in ("human", "ai"):
            continue
        if role == "ai" and getattr(message, "tool_calls", None):
            continue
        content = message.content
        if isinstance(content, list):
            content = "".join(part.get("text", "") if isinstance(part, dict) else str(part) for part in content)
        if not str(content).strip():
            continue
        item = {"role": "user" if role == "human" else "assistant", "content": str(content).strip()}
        # supervisor 模式下，子 Agent 的答复和调度中心的汇总会是连续两条 AI 消息，
        # 只保留最后一条（调度中心那条才是给老人看的），否则页面会出现重复回复
        if result and item["role"] == "assistant" and result[-1]["role"] == "assistant":
            result[-1] = item
        else:
            result.append(item)
    return result


def resume_payload(approved: bool, note: str = "") -> Command:
    return Command(resume={"approved": bool(approved), "note": note})
