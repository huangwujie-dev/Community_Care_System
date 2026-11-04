"""服务清单兜底的回归脚本（不需要模型、不需要后端）。

覆盖三类真实故障：
  1. 用户问「查看所有服务」但识别不出意图 → 没补表格（线上截图就是这样：只有一句话，没有表）；
  2. supervisor 把表格留在子 Agent 的消息里，页面只显示汇总那条 → 表格丢了；
  3. 模型自己写了表但删了几行 / 数量抄错。

运行： cd elder_agent && python harness_service_table.py
"""

import care_agent
import agent_service
from langchain_core.messages import AIMessage, HumanMessage, ToolMessage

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


def rows(n):
    """造 n 行服务表（和 tools 返回同一套格式）。"""
    body = ["| 编号 | 服务名称 | 价格 | 服务商 |", "| --- | --- | --- | --- |"]
    for i in range(1, n + 1):
        body.append("| %d | 服务%d | ¥10.00/次 | 服务商%d |" % (i, i, i))
    return "\n".join(body)


def tool_msg(table_text):
    return ToolMessage(
        content="当前可预约服务（共 %d 项）：\n" % care_agent._table_data_rows(table_text) + table_text,
        tool_call_id="call-1",
        name="list_services",
    )


print("\n[1] 意图识别：哪些问法算「要看服务清单」")
yes = ["查看所有服务", "有哪些服务", "都有什么服务", "服务列表", "列出全部服务",
       "能约什么服务", "看看服务"]
no = ["我要预约助餐服务", "取消所有服务订单", "服务怎么收费", "我的订单有哪些",
      "投诉这次服务", "明天早上陪我去医院"]
for text in yes:
    ok("认得出：" + text, agent_service._asks_service_list(text) is True)
for text in no:
    ok("不误判：" + text, agent_service._asks_service_list(text) is False, text)

print("\n[2] 表格来源：工具返回优先，其次本轮 AI 消息里的表")
full = rows(4)
msgs = [HumanMessage(content="查看所有服务"),
        AIMessage(content="当前可预约服务：\n" + full),
        AIMessage(content="上面就是社区现在能约的 4 项服务。您想约哪一项？")]
ok("没有工具消息时，取本轮 AI 消息里的表",
   care_agent.best_service_table(msgs) == full)
ok("有工具消息时，以工具返回为准",
   care_agent.best_service_table(
       [HumanMessage(content="查看所有服务"), tool_msg(full),
        AIMessage(content="上面就是这 4 项")]) == full)
msgs = [HumanMessage(content="有哪些服务"), AIMessage(content=full),
        HumanMessage(content="我要预约第 2 项"), AIMessage(content="好的，帮您预约")]
ok("上一轮的表不算（避免把历史表格塞进本轮答复）",
   care_agent.best_service_table(msgs) == "", care_agent.best_service_table(msgs))

print("\n[3] 汇总丢了表格：模型说「上面就是…」但没表")
reply = "上面就是社区现在能约的 4 项服务。您想约哪一项？告诉我编号，或者直接说想办的事。"
out = care_agent.ensure_service_table(
    reply, [HumanMessage(content="查看所有服务"), tool_msg(full)])
ok("表格补回来了（4 行全在）", care_agent._table_data_rows(out) == 4, out)
ok("表格在文字之前（「上面」才指向得到）", out.index("服务名称") < out.index("上面就是"), out)
ok("自然语言部分原样保留", "您想约哪一项" in out)

out2 = care_agent.ensure_service_table(
    reply, [HumanMessage(content="查看所有服务"),
            AIMessage(content="当前可预约服务：\n" + full),
            AIMessage(content=reply)])
ok("表格只在子 Agent 消息里也能补回", care_agent._table_data_rows(out2) == 4, out2)

print("\n[4] 表格被删行 / 位置保持 / 数量纠正")
partial = "\n".join(full.split("\n")[:4])          # 表头 + 分隔 + 2 行
reply = "下面这些都能约：\n\n" + partial + "\n\n您想约哪一项？"
out = care_agent.ensure_service_table(
    reply, [HumanMessage(content="有哪些服务"), tool_msg(full)])
ok("2 行补成 4 行", care_agent._table_data_rows(out) == 4, out)
ok("表格仍在「下面这些都能约」之后（原地替换）", out.index("下面这些") < out.index("服务名称"), out)
ok("只保留一个表格块", out.count("| 编号 |") == 1, out)

full_reply = "当前可预约服务：\n" + full + "\n\n想约哪一项？"
ok("表格本来就全 → 一个字都不动",
   care_agent.ensure_service_table(full_reply,
                                   [HumanMessage(content="有哪些服务"), tool_msg(full)]) == full_reply)

out = care_agent.ensure_service_table(
    "上面共 6 项服务，您看要哪一个？", [HumanMessage(content="有哪些服务"), tool_msg(full)])
ok("「6 项」按真实行数纠成 4 项", "共 4 项服务" in out, out)
ok("纠数字后表格仍然 4 行", care_agent._table_data_rows(out) == 4, out)

out = care_agent.ensure_service_table(
    "好的，第 2 项助餐已经帮您记下，下面是能约的：",
    [HumanMessage(content="有哪些服务"), tool_msg(full)])
ok("「第 2 项」这种指代具体服务的话不能被改数字",
   "第 2 项" in out, out)

out = care_agent.ensure_service_table(
    "我能帮您预约服务。", [HumanMessage(content="你好"), tool_msg(full)])
ok("没说「上面」→ 表格补在末尾", out.startswith("我能帮您预约服务。") and out.index("编号") > 0, out)

print("\n[5] 模型压根没查：用工具现查一份全量表")
full5 = rows(5)
original = care_agent.list_services


class Stub:
    def __init__(self, table=None, boom=False):
        self.table = table
        self.boom = boom

    def invoke(self, args, config=None):
        if self.boom:
            raise RuntimeError("backend down")
        return self.table


reply = "上面就是社区现在能约的 4 项服务。您想约哪一项？"
care_agent.list_services = Stub(full5)
try:
    out = agent_service._fill_service_table(
        reply, "查看所有服务", [HumanMessage(content="查看所有服务")], "t1")
    ok("「查看所有服务」会补上全量 5 行", care_agent._table_data_rows(out) == 5, out)
    ok("表格放在「上面…」之前", out.index("编号") < out.index("上面就是"), out)

    out = agent_service._fill_service_table(
        reply, "我要预约助餐", [HumanMessage(content="我要预约助餐")], "t1")
    ok("不是问清单 → 不塞表格", out == reply, out)

    care_agent.list_services = Stub(None, boom=True)
    out = agent_service._fill_service_table(
        reply, "查看所有服务", [HumanMessage(content="查看所有服务")], "t1")
    ok("后端挂了 → 原样返回，不报错给老人", out == reply, out)

    care_agent.list_services = Stub(full5)
    out = agent_service._fill_service_table(
        reply, "查看所有服务",
        [HumanMessage(content="查看所有服务"), tool_msg(full5)], "t1")
    ok("本轮工具已查过 → 交给 ensure_service_table，不重复查", out == reply, out)
finally:
    care_agent.list_services = original

print("\n结果：%d 通过 / %d 失败\n" % (PASS, FAIL))
raise SystemExit(1 if FAIL else 0)
