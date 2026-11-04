"""「本轮答复」回归脚本（不需要模型、不需要后端）。

背景（线上现象，2026-11-05）：
    先问「现在几点」，助手答「现在是 2026年11月5日（星期四）凌晨 00:42。夜深了……」
    再问「帮我下单明天三点的外出陪同」，弹出待确认预约卡片时，卡片上方**又出现了
    上一轮那句「凌晨 00:42」**，中间还多了一道「---」。

根因：
    final_text 原来在**全量**历史里倒着找「最后一条无 tool_calls 的 AI 消息」。
    下单要用户点确认，图在 interrupt 处挂起，supervisor 还没写汇总 —— 本轮一条
    能当答复的 AI 消息都没有，于是它退回了上一轮那句，再被 chat() 拼上
    「---　下面是预约单」，就成了截图里的样子（两处时间都是 00:42，而当时已 00:43，
    证明是复用旧文本，不是重新生成）。

修法：
    1. care_agent.final_text 只看本轮（最后一条用户消息之后），本轮没有就返回空串；
    2. agent_service._run 额外返回「本轮新增消息」（按调用前条数切片，切歪了退回
       最后一条用户消息之后），chat/approve 的答复与表格兜底一律用这份；
    3. 本轮为空时 chat() 用固定话术「我整理好了预约信息，请确认：」兜底，
       不再拼「---　下面是预约单」。

覆盖：
  1. 复现截图场景：第二轮（interrupt）不能带出第一轮的回答；
  2. 本轮确实有汇总时，取本轮的，不取历史的；
  3. 本轮没有服务表时，不能把上一轮的表当本轮结果；
  4. _fresh_messages 切片：正常、before 为 0、切歪（首条不是用户消息）；
  5. chat() 的兜底话术分支。

运行： cd elder_agent && python harness_final_text.py
"""

from langchain_core.messages import AIMessage, HumanMessage, ToolMessage

import agent_service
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


# 第一轮：问时间 → supervisor 汇总了一句（就是截图里被带出来的那句）
TIME_REPLY = "现在是 2026年11月5日（星期四）凌晨 00:42。夜深了，早点休息，有事明天再办也来得及。"
SERVICE_TABLE = (
    "| 编号 | 服务名称 | 价格 | 服务商 |\n"
    "| --- | --- | --- | --- |\n"
    "| 15 | 外出陪同出行 | ¥15.00/小时 | 乐享养老服务有限公司 |\n"
    "| 14 | 医院陪诊 | ¥59.90/次 | 乐享养老服务有限公司 |"
)

ROUND1 = [
    HumanMessage(content="现在几点"),
    AIMessage(content=TIME_REPLY),
]

# 第二轮：下单 → order_agent 调了工具（带 tool_calls 的 AI 消息）+ 工具返回，随后 interrupt。
# supervisor 还没写汇总，所以本轮没有「无 tool_calls 的 AI 消息」。
ROUND2 = ROUND1 + [
    HumanMessage(content="帮我下单明天三点的外出陪同"),
    AIMessage(content="", tool_calls=[
        {"name": "create_service_order", "args": {"service_id": "外出陪同出行"}, "id": "call_1"},
    ]),
    ToolMessage(content='{"type": "order_draft"}', name="create_service_order", tool_call_id="call_1"),
]
ROUND2_NEW = ROUND2[2:]


print("\n[1] 复现截图场景：第二轮不能再把第一轮的回答带出来")
second_text = care_agent.final_text(ROUND2)
ok("第二轮 final_text 为空（交给固定话术兜底）", second_text == "", second_text)
ok("绝不等于上一轮那句「凌晨 00:42」", second_text != TIME_REPLY, second_text)
ok("本轮里确实没有可当答复的 AI 消息",
   not any(isinstance(m, AIMessage) and not getattr(m, "tool_calls", None) for m in ROUND2_NEW))


print("\n[2] 本轮有汇总时取本轮的，不取历史的")
with_summary = ROUND2 + [AIMessage(content="已经帮您把预约信息整理好了，请确认。")]
ok("取本轮汇总", care_agent.final_text(with_summary) == "已经帮您把预约信息整理好了，请确认。",
   care_agent.final_text(with_summary))
ok("不会退回到第一轮那句", TIME_REPLY not in care_agent.final_text(with_summary))
ok("只有一轮时照常返回该轮答复", care_agent.final_text(ROUND1) == TIME_REPLY,
   care_agent.final_text(ROUND1))


print("\n[3] 表格兜底也不能跨轮")
round1_with_table = [
    HumanMessage(content="有哪些服务"),
    AIMessage(content="当前可预约服务（共 2 项）：\n" + SERVICE_TABLE),
]
ok("第一轮能取到表", care_agent.best_service_table(round1_with_table) != "")
round2_no_table = round1_with_table + [
    HumanMessage(content="现在几点"),
    AIMessage(content=TIME_REPLY),
]
ok("第二轮没查服务时 best_service_table 为空（不跨轮取表）",
   care_agent.best_service_table(round2_no_table) == "",
   care_agent.best_service_table(round2_no_table)[:40])
ok("第二轮答复里不会被塞进上一轮的表",
   SERVICE_TABLE.split("\n")[0] not in care_agent.ensure_service_table(
       care_agent.final_text(round2_no_table), round2_no_table))


print("\n[4] _fresh_messages 切片")
ok("按条数切：只留本轮新增",
   agent_service._fresh_messages(ROUND2, len(ROUND1)) == ROUND2_NEW,
   len(agent_service._fresh_messages(ROUND2, len(ROUND1))))
ok("before=0：等于全量（首条就是用户消息）",
   agent_service._fresh_messages(ROUND2, 0) == ROUND2)
ok("before 超出长度：退回最后一条用户消息之后",
   agent_service._fresh_messages(ROUND2, 99) == ROUND2_NEW,
   len(agent_service._fresh_messages(ROUND2, 99)))
skewed = agent_service._fresh_messages(ROUND2, 1)
ok("切点落在 AI 消息上时退回兜底口径（首条必须是用户消息）",
   isinstance(skewed[0], HumanMessage) and skewed[0].content == "帮我下单明天三点的外出陪同",
   type(skewed[0]).__name__)
ok("负数 before 不会越界", agent_service._fresh_messages(ROUND2, -5) == ROUND2)
ok("空消息列表不崩", agent_service._fresh_messages([], 0) == [])


print("\n[5] chat() 的兜底话术：本轮没汇总时只留一句「请确认」")


def compose(reply, draft, action="预约"):
    """与 agent_service.chat() 里 draft 分支等价的拼接逻辑。"""
    if draft:
        if not reply:
            reply = "我整理好了" + action + "信息，请确认："
        elif "确认" not in reply:
            reply = reply + "\n\n---\n\n下面是" + action + "单，核对没问题就点「确认下单」。"
    return reply


DRAFT = {"type": "order_draft", "action": "create"}
fresh_text = care_agent.final_text(agent_service._fresh_messages(ROUND2, len(ROUND1)))
composed = compose(fresh_text, DRAFT)
ok("兜底文案是「我整理好了预约信息，请确认：」", composed == "我整理好了预约信息，请确认：", composed)
ok("兜底时不再插「---」分隔线", "---" not in composed, composed)
ok("兜底时不重复上一轮回答", TIME_REPLY not in composed)

with_summary2 = ROUND2 + [AIMessage(content="已经帮您预约好了明天的外出陪同。")]
composed2 = compose(care_agent.final_text(with_summary2), DRAFT)
ok("有汇总时保留汇总并追加引导",
   composed2.startswith("已经帮您预约好了明天的外出陪同。") and "下面是预约单" in composed2, composed2)


print("\n结果：" + str(PASS) + " 通过 / " + str(FAIL) + " 失败\n")
raise SystemExit(1 if FAIL else 0)
