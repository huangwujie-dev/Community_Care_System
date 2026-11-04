"""业务后端客户端：Agent 以「当前登录老人」的身份调用网关的既有接口。

设计原则（很重要）：
1. Agent 不连数据库、不持有任何写权限，所有读写下单都走网关已有的受鉴权接口；
2. 身份只来自用户自己的 token —— 前端把登录 token 一起带过来，本模块原样转发，
   由网关校验后注入 X-User-Id / X-User-Role，业务服务再按注入身份做归属校验；
3. 因此 Agent 能做的事 == 用户在 App 里能做的事，越权在服务端依然会被拦。
"""

from __future__ import annotations

import os
from typing import Any

import httpx

GATEWAY = os.getenv("CARE_GATEWAY_URL", "http://127.0.0.1:8080/api").rstrip("/")
TIMEOUT = float(os.getenv("CARE_API_TIMEOUT", "12"))

_client: httpx.Client | None = None


class BackendError(Exception):
    """业务接口返回失败（message 直接面向用户展示）。"""


def _http() -> httpx.Client:
    global _client
    if _client is None:
        _client = httpx.Client(base_url=GATEWAY, timeout=TIMEOUT)
    return _client


def _unwrap(payload: Any) -> Any:
    if isinstance(payload, dict) and "code" in payload:
        code = payload.get("code")
        ok = code in (0, 200, "0", "200") or payload.get("success") is True
        if not ok:
            raise BackendError(str(payload.get("message") or "业务接口返回失败"))
        return payload.get("data")
    return payload


def call(method: str, path: str, token: str, *, params: dict | None = None,
         body: dict | None = None) -> Any:
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    try:
        resp = _http().request(method, path, params=params, json=body, headers=headers)
    except httpx.HTTPError as exc:  # 网关没起 / 网络不通
        raise BackendError(f"业务服务暂时不可用，请稍后再试（{type(exc).__name__}）") from exc
    if resp.status_code == 401:
        raise BackendError("登录已过期，请重新登录后再试")
    if resp.status_code == 403:
        raise BackendError("当前账号没有该操作权限")
    try:
        payload = resp.json()
    except ValueError as exc:
        # 网关在 token 失效 / 无可用实例时会返回 200 但响应体为空，这里给出可执行的提示
        if not resp.content:
            raise BackendError("登录状态已过期或服务未就绪，请重新登录小程序后再试") from exc
        raise BackendError(f"业务接口返回异常（HTTP {resp.status_code}）") from exc
    return _unwrap(payload)


# ---------------------------------------------------------------------------
# 领域接口
# ---------------------------------------------------------------------------


def get_profile(token: str, user_id: int) -> dict:
    """当前老人档案：姓名、电话、社区、详细地址。"""
    return call("GET", f"/user/{user_id}", token) or {}


def list_services(token: str, community_name: str = "") -> list[dict]:
    """已上架服务（服务商定价 + 服务项信息）。"""
    params = {"communityName": community_name} if community_name else None
    return call("GET", "/service/providerService/list", token, params=params) or []


def get_service(token: str, service_id: str) -> dict | None:
    try:
        return call("GET", f"/service/providerService/{service_id}", token)
    except BackendError:
        return None


def list_orders(token: str, elderly_user_id: int, status: int | None = None) -> list[dict]:
    params: dict[str, Any] = {"elderlyUserId": elderly_user_id}
    if status is not None:
        params["status"] = status
    return call("GET", "/order/workOrder/list", token, params=params) or []


def create_order(token: str, payload: dict) -> dict:
    """真实下单。金额、状态、单号、派单关系全部由订单服务决定。"""
    return call("POST", "/order/workOrder/createOrder", token, body=payload) or {}


def cancel_order(token: str, order_id: int | str) -> bool:
    return bool(call("POST", f"/order/workOrder/cancel/{order_id}", token))
