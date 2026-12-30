"""智能助手评测脚本：自建 200 条标注会话集 → 意图路由准确率 + 端到端时延。

用法（cd elder_agent）：
  # 1) 只校验数据集，不联网
  python eval_agent.py --dry-run

  # 2) 通过网关跑完整评测（需 9010 + 网关 + 业务服务 + 模型配置可用）
  python eval_agent.py --phone 15766739862 --password 123456

  # 3) 把语音识别也算进端到端时延：给一段真实老人录音（mp3/wav，≤2MB）
  python eval_agent.py --phone 15766739862 --password 123456 --asr-probe eval/asr_probe.mp3

口径说明：
  · 会话集：eval/sessions.jsonl，200 条人工标注（标注了 intent 细分意图与 route 期望路由），
    路由分三类：service_advisor（查询）/ order_agent（下单、取消）/ direct（闲聊直答）；
  · 每条样本用独立会话线程 elder-<uid>-eval-<批次>-<样本ID>，互不共享上下文；
  · 预测路由取服务端 /agent/chat 响应里的 data.route —— 由 agent_service 按本轮真实的
    handoff 工具调用（transfer_to_service_advisor / transfer_to_order_agent）计算，不是模型自报；
  · 单客户端串行请求，从发出 HTTP 到收到完整响应的墙钟耗时记为时延（经真实网关鉴权与转发）；
  · 传 --asr-probe 时先实测 /agent/voice 多次取中位数，再加到每条会话上得到「含 ASR 与 LLM」
    的端到端时延；若样本自带 "audio" 字段则逐条先测 ASR，用识别文本再走 /agent/chat；
  · 评测完默认逐条调用 /agent/reset 清理临时会话（--keep-threads 可保留）；
  · 结果写到 eval/reports/report-<批次>.json，并在控制台打印准确率、混淆矩阵与 P50/P90/P95/P99。
"""

from __future__ import annotations

import argparse
import base64
import json
import math
import os
import statistics
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Any

import httpx

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_DATASET = BASE_DIR / "eval" / "sessions.jsonl"
DEFAULT_OUT_DIR = BASE_DIR / "eval" / "reports"

ROUTES = ("service_advisor", "order_agent", "direct")
ERROR_ROUTE = "error"


# ---------------------------------------------------------------------------
# 数据集与统计
# ---------------------------------------------------------------------------


def load_dataset(path: Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for lineno, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        line = line.strip()
        if not line:
            continue
        try:
            item = json.loads(line)
        except json.JSONDecodeError as exc:
            raise SystemExit(f"{path}:{lineno} 不是合法 JSON：{exc}") from None
        missing = [k for k in ("id", "text", "route") if not str(item.get(k) or "").strip()]
        if missing:
            raise SystemExit(f"{path}:{lineno} 缺少字段：{', '.join(missing)}")
        if item["route"] not in ROUTES:
            raise SystemExit(f"{path}:{lineno} route={item['route']!r} 不在 {ROUTES} 内")
        rows.append(item)
    ids = [str(r["id"]) for r in rows]
    if len(set(ids)) != len(ids):
        raise SystemExit(f"{path} 存在重复 id")
    return rows


def percentile(values: list[float], q: float) -> float | None:
    """线性插值分位数（与 numpy.percentile 默认口径一致），q ∈ [0, 100]。"""
    data = sorted(float(v) for v in values)
    if not data:
        return None
    if len(data) == 1:
        return data[0]
    k = (len(data) - 1) * (q / 100.0)
    lo, hi = math.floor(k), math.ceil(k)
    if lo == hi:
        return data[int(k)]
    return data[lo] + (data[hi] - data[lo]) * (k - lo)


def latency_stats(values: list[float]) -> dict[str, Any]:
    if not values:
        return {"n": 0}
    return {
        "n": len(values),
        "mean": round(statistics.fmean(values), 1),
        "min": round(min(values), 1),
        "p50": round(percentile(values, 50) or 0.0, 1),
        "p90": round(percentile(values, 90) or 0.0, 1),
        "p95": round(percentile(values, 95) or 0.0, 1),
        "p99": round(percentile(values, 99) or 0.0, 1),
        "max": round(max(values), 1),
    }


def summarize(records: list[dict[str, Any]]) -> dict[str, Any]:
    total = len(records)
    correct = sum(1 for r in records if r["ok"])
    confusion: dict[str, dict[str, int]] = {
        route: {**{p: 0 for p in ROUTES}, ERROR_ROUTE: 0} for route in ROUTES
    }
    by_intent: dict[str, dict[str, int]] = {}
    for r in records:
        predicted = r["predicted"] if r["predicted"] in ROUTES else ERROR_ROUTE
        confusion[r["expected"]][predicted] += 1
        intent = str(r.get("intent") or "")
        bucket = by_intent.setdefault(intent, {"total": 0, "correct": 0})
        bucket["total"] += 1
        if r["ok"]:
            bucket["correct"] += 1
    ok_lat = [r["latency_ms"] for r in records if r.get("latency_ms") is not None]
    return {
        "total": total,
        "correct": correct,
        "failed": sum(1 for r in records if r.get("error")),
        "accuracy": round(correct / total, 4) if total else 0.0,
        "by_intent": {
            k: {**v, "accuracy": round(v["correct"] / v["total"], 4) if v["total"] else 0.0}
            for k, v in by_intent.items()
        },
        "confusion": confusion,
        "latency_ms": {
            "chat": latency_stats(ok_lat),
            "asr": latency_stats([r["asr_ms"] for r in records if r.get("asr_ms") is not None]),
            "e2e": latency_stats([r["e2e_ms"] for r in records if r.get("e2e_ms") is not None]),
        },
    }


# ---------------------------------------------------------------------------
# HTTP 调用
# ---------------------------------------------------------------------------


def _unwrap(resp: httpx.Response) -> dict[str, Any]:
    if resp.status_code >= 400:
        raise RuntimeError(f"HTTP {resp.status_code}: {resp.text[:160]}")
    try:
        payload = resp.json()
    except ValueError:
        raise RuntimeError(f"响应不是 JSON: {resp.text[:160]}") from None
    code = payload.get("code")
    if code not in (0, 200, "0", "200"):
        raise RuntimeError(f"业务失败 code={code}: {payload.get('message')}")
    return payload.get("data") or {}


def login(client: httpx.Client, base_url: str, phone: str, password: str) -> dict[str, Any]:
    resp = client.post(f"{base_url}/user/app-login", json={"phone": phone, "password": password})
    data = _unwrap(resp)
    if not data.get("token") or not data.get("id"):
        raise RuntimeError("登录响应缺少 token 或 id，请确认是老人账号（role=1）")
    return data


def _auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _asr_audio_mime(fmt: str) -> str:
    fmt = (fmt or "mp3").lower().lstrip(".")
    return {"wav": "audio/wav", "m4a": "audio/mp4"}.get(fmt, "audio/mpeg")


def measure_asr(
    client: httpx.Client,
    base_url: str,
    token: str,
    audio_path: Path,
    fmt: str,
    repeats: int,
    timeout: float,
) -> tuple[float, list[float], str]:
    """调用 /agent/voice 测 ASR 时延，返回（中位数 ms, 各次 ms, 识别文本）。"""
    raw = audio_path.read_bytes()
    if len(raw) > 2 * 1024 * 1024:
        raise SystemExit(f"录音 {audio_path} 超过 2MB，/agent/voice 会拒绝")
    b64 = base64.b64encode(raw).decode()
    samples: list[float] = []
    text = ""
    for _ in range(max(1, repeats)):
        started = time.perf_counter()
        resp = client.post(
            f"{base_url}/agent/voice",
            json={"audio": b64, "format": fmt or audio_path.suffix.lstrip(".") or "mp3"},
            headers=_auth_headers(token),
            timeout=timeout,
        )
        elapsed = (time.perf_counter() - started) * 1000
        data = _unwrap(resp)
        text = str(data.get("text") or "").strip()
        if not text:
            raise RuntimeError(f"ASR 返回空文本（{audio_path}）")
        samples.append(elapsed)
    return statistics.median(samples), samples, text


# ---------------------------------------------------------------------------
# 主流程
# ---------------------------------------------------------------------------


def run_eval(args: argparse.Namespace) -> int:
    dataset_path = Path(args.dataset)
    rows = load_dataset(dataset_path)
    if args.limit > 0:
        rows = rows[: args.limit]
    if not rows:
        print("数据集为空")
        return 2

    base_url = str(args.base_url or os.environ.get("CARE_GATEWAY_URL") or "http://127.0.0.1:8080/api").rstrip("/")
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")

    with httpx.Client(timeout=args.timeout, trust_env=False) as client:
        if args.token:
            if not args.user_id:
                raise SystemExit("--token 模式必须同时提供 --user-id（会话线程按 uid 归属）")
            token, user_id = args.token, int(args.user_id)
            community = args.community or ""
            account = "token"
        else:
            if not args.phone or not args.password:
                raise SystemExit("请提供 --phone 与 --password，或直接给 --token + --user-id")
            account_data = login(client, base_url, args.phone, args.password)
            token, user_id = str(account_data["token"]), int(account_data["id"])
            community = args.community or str(account_data.get("communityName") or "")
            account = str(account_data.get("phone") or args.phone)

        # 可选：先测一段真实录音的 ASR 时延（中位数），后面加到每条会话的时延上
        asr_probe_ms: float | None = None
        asr_probe_text = ""
        asr_probe_samples: list[float] = []
        if args.asr_probe:
            probe_path = Path(args.asr_probe)
            if not probe_path.exists():
                raise SystemExit(f"找不到 --asr-probe 文件：{probe_path}")
            fmt = args.asr_format or probe_path.suffix.lstrip(".") or "mp3"
            asr_probe_ms, asr_probe_samples, asr_probe_text = measure_asr(
                client, base_url, token, probe_path, fmt, args.asr_repeat, args.timeout
            )
            print(f"[ASR] 探针 {probe_path.name}: 中位数 {asr_probe_ms:.0f} ms（{len(asr_probe_samples)} 次）")

        total = len(rows)
        print(f"[eval] 样本 {total} 条 | 账号 {account} (uid={user_id}) | 网关 {base_url}")
        print(f"[eval] 批次 {stamp} | 每条独立线程 elder-{user_id}-eval-{stamp}-<id>")

        records: list[dict[str, Any]] = []
        threads: list[str] = []
        route_supported: bool | None = None

        for idx, item in enumerate(rows, 1):
            sid = str(item["id"])
            thread_id = f"elder-{user_id}-eval-{stamp}-{sid}"
            threads.append(thread_id)
            record: dict[str, Any] = {
                "id": sid,
                "intent": item.get("intent") or "",
                "expected": item["route"],
                "predicted": ERROR_ROUTE,
                "ok": False,
                "latency_ms": None,
                "asr_ms": None,
                "e2e_ms": None,
                "error": None,
            }
            try:
                asr_ms: float | None = None
                utterance = str(item["text"])
                audio_rel = item.get("audio")
                if audio_rel:
                    audio_path = (dataset_path.parent / str(audio_rel)).resolve()
                    asr_ms, _, recognized = measure_asr(
                        client, base_url, token, audio_path,
                        args.asr_format or audio_path.suffix.lstrip(".") or "mp3",
                        1, args.timeout,
                    )
                    utterance = recognized

                started = time.perf_counter()
                resp = client.post(
                    f"{base_url}/agent/chat",
                    json={"message": utterance, "threadId": thread_id, "community": community},
                    headers=_auth_headers(token),
                    timeout=args.timeout,
                )
                elapsed = (time.perf_counter() - started) * 1000
                data = _unwrap(resp)

                route = data.get("route")
                if route is None:
                    if route_supported is False:
                        raise RuntimeError("响应缺少 route")
                    route_supported = False
                    raise RuntimeError(
                        "响应缺少 data.route：请重启 9010 运行新版 agent_service（> 2026-12-24 的代码）"
                    )
                route_supported = True
                predicted = str(route)
                record["predicted"] = predicted
                record["ok"] = predicted == item["route"]
                record["latency_ms"] = round(elapsed, 1)
                if asr_ms is not None:
                    record["asr_ms"] = round(asr_ms, 1)
                    record["e2e_ms"] = round(asr_ms + elapsed, 1)
                elif asr_probe_ms is not None:
                    record["asr_ms"] = round(asr_probe_ms, 1)
                    record["e2e_ms"] = round(asr_probe_ms + elapsed, 1)
                else:
                    record["e2e_ms"] = round(elapsed, 1)
            except Exception as exc:  # noqa: BLE001 - 单条失败记录后继续，最后统计
                record["error"] = str(exc)[:300]
                if route_supported is False:
                    print(f"\n[中止] {exc}")
                    return 3
            records.append(record)

            if args.verbose or idx % 10 == 0 or idx == total:
                acc = sum(1 for r in records if r["ok"]) / len(records) * 100
                print(f"[{idx}/{total}] 累计准确率 {acc:.1f}%")
            if record["error"] and not args.quiet:
                print(f"  ! {sid} {item['text']} -> {record['error']}")
            if args.sleep > 0 and idx < total:
                time.sleep(args.sleep)

        # 清理评测用临时会话（不删业务数据），失败不影响评测结论
        if not args.keep_threads:
            cleared = 0
            for tid in threads:
                try:
                    _unwrap(client.post(
                        f"{base_url}/agent/reset",
                        json={"threadId": tid},
                        headers=_auth_headers(token),
                        timeout=args.timeout,
                    ))
                    cleared += 1
                except Exception:  # noqa: BLE001
                    pass
            print(f"[cleanup] 已清理 {cleared}/{len(threads)} 个评测会话")

    summary = summarize(records)
    includes_asr = bool(args.asr_probe or any(r.get("asr_ms") is not None for r in records))
    report = {
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "dataset": str(dataset_path),
        "dataset_size": len(rows),
        "gateway": base_url,
        "account_uid": user_id,
        "includes_asr": includes_asr,
        "asr_probe": {
            "path": args.asr_probe or "",
            "median_ms": round(asr_probe_ms, 1) if asr_probe_ms is not None else None,
            "samples_ms": [round(x, 1) for x in asr_probe_samples],
            "text": asr_probe_text,
        } if args.asr_probe else None,
        "latency_definition": "单客户端串行，HTTP 发出到完整响应的墙钟耗时；e2e 含 ASR（若提供探针/音频）+ LLM",
        "summary": summary,
        "samples": records,
    }

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    report_path = out_dir / f"report-{stamp}.json"
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print("\n=== 评测结果 ===")
    print(f"样本数 {summary['total']} | 正确 {summary['correct']} | 失败 {summary['failed']}")
    print(f"意图路由准确率: {summary['correct']}/{summary['total']} = {summary['accuracy'] * 100:.1f}%")
    print("\n混淆矩阵（行=标注 route，列=预测 route）:")
    corner = "expected \\ predicted"
    cols = (*ROUTES, ERROR_ROUTE)
    header = f"{corner:<22}" + "".join(f"{c:>16}" for c in cols)
    print(header)
    for expected in ROUTES:
        row = f"{expected:<22}" + "".join(f"{summary['confusion'][expected][c]:>16}" for c in cols)
        print(row)
    print("\n细分意图:")
    for intent, stat in sorted(summary["by_intent"].items()):
        print(f"  {intent:<16} {stat['correct']}/{stat['total']} = {stat['accuracy'] * 100:.1f}%")
    print("\n时延（ms）:")
    labels = [("chat", "文本链路(LLM)"), ("e2e", "端到端" + ("(含 ASR+LLM)" if includes_asr else "(未含 ASR)"))]
    if includes_asr:
        labels.insert(1, ("asr", "语音识别(ASR)"))
    for key, label in labels:
        stat = summary["latency_ms"][key]
        if stat.get("n"):
            print(f"  {label:<18} n={stat['n']:<4} P50={stat['p50']:<8} P95={stat['p95']:<8} P99={stat['p99']:<8} mean={stat['mean']}")
    print(f"\n报告已写入: {report_path}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="智能助手评测：意图路由准确率 + 端到端时延")
    parser.add_argument("--dataset", default=str(DEFAULT_DATASET), help="标注会话集 jsonl")
    parser.add_argument("--base-url", default="", help="网关地址（默认 env CARE_GATEWAY_URL 或 http://127.0.0.1:8080/api）")
    parser.add_argument("--phone", default="", help="老人账号手机号（走 /user/app-login 登录）")
    parser.add_argument("--password", default="", help="账号密码")
    parser.add_argument("--token", default="", help="已有 token（需同时给 --user-id）")
    parser.add_argument("--user-id", type=int, default=0, help="老人账号 uid（--token 模式必填）")
    parser.add_argument("--community", default="", help="社区名（默认取登录返回的 communityName）")
    parser.add_argument("--asr-probe", default="", help="真实录音样本路径；传了才把 ASR 时延计入端到端")
    parser.add_argument("--asr-format", default="", help="录音格式 mp3/wav（默认按后缀）")
    parser.add_argument("--asr-repeat", type=int, default=3, help="ASR 探针重复次数，取中位数（默认 3）")
    parser.add_argument("--timeout", type=float, default=90.0, help="单请求超时秒（默认 90）")
    parser.add_argument("--sleep", type=float, default=0.2, help="样本间隔秒（默认 0.2）")
    parser.add_argument("--limit", type=int, default=0, help="只跑前 N 条（0=全部）")
    parser.add_argument("--out-dir", default=str(DEFAULT_OUT_DIR), help="评测报告目录")
    parser.add_argument("--keep-threads", action="store_true", help="评测后不清理临时会话")
    parser.add_argument("--verbose", action="store_true", help="每条样本都打印进度")
    parser.add_argument("--quiet", action="store_true", help="不打印单条失败")
    parser.add_argument("--dry-run", action="store_true", help="只校验数据集并打印分布")
    args = parser.parse_args()

    if args.dry_run:
        rows = load_dataset(Path(args.dataset))
        from collections import Counter

        print(f"数据集 {args.dataset}: {len(rows)} 条")
        print("route 分布:", dict(Counter(r["route"] for r in rows)))
        print("intent 分布:", dict(Counter(r.get("intent") or "" for r in rows)))
        if len(rows) != 200:
            print(f"提示：当前不是 200 条（{len(rows)} 条）")
            return 1
        return 0

    return run_eval(args)


if __name__ == "__main__":
    sys.exit(main())
