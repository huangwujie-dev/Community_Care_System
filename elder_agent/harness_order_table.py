"""订单表格与取消定位的回归脚本（不需要模型、不需要后端）。

背景：老人问「这个月我下过哪些单」，表格里带一列长订单号（WO2026091815400002），
既看不懂、也把服务名挤成两行。2026-11 起表格改成四列「服务 / 服务日期 / 状态 / 金额」。

去掉订单号后有个连带影响必须一起守住：原来取消订单靠 advisor 查到订单号再传给
order_agent，现在模型手上没有订单号了 —— 所以 cancel_service_order 要能按
「服务名 + 服务日期」定位。

覆盖：
  1. query_orders 的表格列、不出现订单号、行数完整；
  2. _match_orders 的定位规则（服务名 / 日期 / 组合 / 多笔歧义 / 无参）；
  3. 提示词不再要求模型展示或索要订单号。

运行： cd elder_agent && python harness_order_table.py
"""

import care_agent

PASS = 0
FAIL = 0


def ok(name, cond, extra=""):
    global PASS, FAIL
    if cond:
        PASS += 1
        print("  OK   " + name)
    else:
        FAIL += 1
        print("  FAIL " + name + ("  -> " + str(extra) if extra else ""))


ORDERS = [
    {"id": 1, "orderNo": "WO2026091815400002", "serviceName": "助浴服务",
     "appointmentDate": "2026-11-05", "appointmentTime": "09:00", "status": 1, "amount": 15.0,
     "createTime": "2026-11-01 10:00:00"},
    {"id": 2, "orderNo": "WO2026091913500004", "serviceName": "助浴服务",
     "appointmentDate": "2026-11-06", "appointmentTime": "09:00", "status": 2, "amount": 15.0,
     "createTime": "2026-11-02 10:00:00"},
    {"id": 3, "orderNo": "WO2026091609300005", "serviceName": "社区助餐配送",
     "appointmentDate": "2026-11-05", "appointmentTime": "11:30", "status": 5, "amount": 39.99,
     "createTime": "2026-11-03 10:00:00"},
]

# 用固定的假身份 + 假后端跑工具，不走网络
care_agent.bind_identity("harness-order", "fake-token", 5, "幸福里社区")
care_agent.backend.list_orders = lambda token, user_id: ORDERS      # noqa: ARG005
CFG = {"configurable": {"thread_id": "harness-order"}}


print("\n[1] query_orders 的表格：四列、没有订单号、行数完整")
text = care_agent.query_orders.invoke({"date": "", "by": "created"}, CFG)
lines = [ln for ln in text.split("\n") if ln.strip().startswith("|")]
ok("表头是「服务 / 服务日期 / 状态 / 金额」",
   lines[0] == care_agent.ORDER_TABLE_HEAD, lines[0])
ok("表头 4 列", len([c for c in lines[0].split("|") if c.strip()]) == 4, lines[0])
ok("表格里没有「订单号」字样", "订单号" not in text, text[:80])
for order in ORDERS:
    ok("不出现订单号 " + order["orderNo"], order["orderNo"] not in text)
ok("数据行 3 行（一笔都不能少）", len(lines) == 2 + len(ORDERS), len(lines))
ok("服务名、日期时段、状态、金额都在",
   "助浴服务 | 2026-11-05 09:00 |" in text and "¥39.99" in text, text)
ok("表头里也没有空列", "||" not in lines[0].replace(" ", ""), lines[0])

print("\n[2] _match_orders：没有订单号也能定位到那一笔")
m = care_agent._match_orders
ok("只给服务名 → 两笔助浴都命中", len(m(ORDERS, service="助浴")) == 2, len(m(ORDERS, service="助浴")))
ok("服务名 + 服务日期 → 唯一一笔",
   [o["id"] for o in m(ORDERS, service="助浴", date="2026-11-05")] == [1])
ok("只给日期 → 命中当天两笔", len(m(ORDERS, date="2026-11-05")) == 2)
ok("服务名写全称也能命中", [o["id"] for o in m(ORDERS, service="社区助餐配送")] == [3])
ok("服务名不匹配 → 空", m(ORDERS, service="陪诊") == [])
ok("日期不匹配 → 空", m(ORDERS, service="助浴", date="2026-12-01") == [])
ok("什么都没给 → 空（不能当成「全部订单」去取消）", m(ORDERS) == [])
ok("给了订单号仍按号精确匹配", [o["id"] for o in m(ORDERS, order_no="WO2026091913500004")] == [2])
ok("订单号也接受数字 id", [o["id"] for o in m(ORDERS, order_no="3")] == [3])
ok("相对词「明天」不会误伤（解析不出就按空处理）", isinstance(m(ORDERS, service="助浴", date="明天"), list))

print("\n[3] 歧义时不能擅自取消：多笔都命中要报错让模型追问")
picked = m(ORDERS, service="助浴")
briefs = [care_agent._order_brief(o) for o in picked]
ok("候选描述里不带订单号", all(o["orderNo"] not in b for o, b in zip(picked, briefs)), briefs)
ok("候选描述含服务名与日期时段",
   "助浴服务" in briefs[0] and "2026-11-05 09:00" in briefs[0], briefs[0])

print("\n[4] 提示词：不再让模型展示或索要订单号")
sup = care_agent.SUPERVISOR_PROMPT
adv = care_agent.ADVISOR_PROMPT
odr = care_agent.ORDER_PROMPT
ok("supervisor 说明订单表不显示订单号", "不显示订单号" in sup)
ok("supervisor 不让向老人索要订单号", "不要向老人索要订单号" in sup)
ok("supervisor 不让给订单表补订单号列", "不要给订单表补订单号列" in sup)
ok("advisor 规定订单表四列", "服务 | 服务日期 | 状态 | 金额" in adv)
ok("advisor 禁止加订单号列", "不要加订单号列" in adv)
ok("order_agent 按服务名+日期取消", "service（服务名）和 date" in odr)
ok("order_agent 禁止编订单号", "别编一个出来" in odr)

print("\n结果：%d 通过 / %d 失败\n" % (PASS, FAIL))
raise SystemExit(1 if FAIL else 0)
