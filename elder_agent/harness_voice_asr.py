"""语音识别（阿里云一句话识别）回归脚本。

不需要真实网络、不需要模型、不需要后端：把 _http_post 换成一个按 URL 返回
固定 JSON 的假对象，验证签名、Token 缓存、重试与错误翻译这些「接线」逻辑。

覆盖：
  1. 配置注入：asr 段写进 ALIYUN_* 环境变量；
  2. _nls_ready / _asr_ready 的三种组合（只配阿里云、只配 ASR_API_KEY、都没配）；
  3. RPC 签名确定性 + 参数变动会改变签名；
  4. Token 缓存命中不重复请求、离过期 5 分钟内会重取；
  5. CreateToken 返回 40020503（RAM 权限不足）时给出可操作的提示；
  6. 一句话识别成功解析 result；Token 过期(40000003)自动重取并重试一次；
  7. 没检测到语音(40000004)返回空串，交给上层说「没听清」；
  8. _transcribe 优先选阿里云，未配置时退回 OpenAI 兼容接口；
  9. 句尾标点统一去掉（两条通道都收口在 _transcribe），句中与小数点不动。

运行： cd elder_agent && python harness_voice_asr.py
"""

import json
import os

import agent_service as svc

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


class FakeResp:
    def __init__(self, payload, status_code=200):
        self._payload = payload
        self.status_code = status_code
        self.text = json.dumps(payload, ensure_ascii=False)

    def json(self):
        if isinstance(self._payload, Exception):
            raise self._payload
        return self._payload


def patch_post(handler):
    """把 svc._http_post（复用连接的外呼入口）换成 handler(url, kwargs)，返回调用记录列表。"""
    calls = []

    def fake_post(url, **kwargs):
        calls.append({"url": url, **kwargs})
        return handler(url, kwargs)

    svc._http_post = fake_post
    return calls


def set_env(appkey="test-appkey", ak="ak-test", sk="sk-test"):
    for name in svc.ASR_ENV_KEYS:
        os.environ.pop(name, None)
    if appkey:
        os.environ["ALIYUN_NLS_APPKEY"] = appkey
    if ak:
        os.environ["ALIYUN_ACCESS_KEY_ID"] = ak
    if sk:
        os.environ["ALIYUN_ACCESS_KEY_SECRET"] = sk


def reset_cache():
    svc._nls_cache["token"] = ""
    svc._nls_cache["expire_at"] = 0.0


def token_ok(url, kwargs):
    return FakeResp({"Token": {"Id": "tok-1", "ExpireTime": 4102444800}})


def main():
    real_post = svc._http_post

    print("[1] 配置注入 .model_config.json 的 asr 段")
    raw = json.loads(svc.MODEL_CONFIG_FILE.read_text(encoding="utf-8"))
    svc._apply_asr_config(raw.get("asr") or {})
    ok("appkey 注入成功", bool(os.environ.get("ALIYUN_NLS_APPKEY")))
    ok("access_key_id 注入成功", bool(os.environ.get("ALIYUN_ACCESS_KEY_ID")))
    ok("access_key_secret 注入成功", bool(os.environ.get("ALIYUN_ACCESS_KEY_SECRET")))
    ok("region 默认 cn-shanghai", os.environ.get("ALIYUN_NLS_REGION") == "cn-shanghai",
       os.environ.get("ALIYUN_NLS_REGION"))
    ok("密钥没有写进代码（源码里搜不到明文 secret）",
       "access_key_secret" in svc.MODEL_CONFIG_FILE.read_text(encoding="utf-8")
       and "i4TetyJD" not in open(svc.__file__, encoding="utf-8").read())

    print("[2] 就绪判断")
    set_env()
    ok("三项齐全 → _nls_ready", svc._nls_ready())
    ok("三项齐全 → _asr_ready", svc._asr_ready())
    set_env(appkey="")
    ok("少 appkey → 未就绪", not svc._nls_ready())
    os.environ["ASR_API_KEY"] = "sk-xxx"
    ok("只有 ASR_API_KEY 也算就绪", svc._asr_ready())
    os.environ.pop("ASR_API_KEY", None)
    ok("都没有 → 未就绪", not svc._asr_ready())

    print("[3] RPC 签名")
    params = {"Action": "CreateToken", "AccessKeyId": "ak", "Version": "2019-02-28"}
    sig1 = svc._nls_sign(params, "secret")
    sig2 = svc._nls_sign(dict(params), "secret")
    ok("同输入签名稳定", sig1 == sig2)
    ok("签名是 base64 的 28 字符（SHA1）", len(sig1) == 28, len(sig1))
    changed = dict(params, Action="Other")
    ok("参数变了签名就变", svc._nls_sign(changed, "secret") != sig1)
    ok("secret 变了签名就变", svc._nls_sign(params, "secret2") != sig1)

    print("[4] Token 缓存")
    set_env()
    reset_cache()
    calls = patch_post(token_ok)
    t1 = svc._nls_token()
    t2 = svc._nls_token()
    ok("首次取到 token", t1 == "tok-1", t1)
    ok("第二次走缓存，只请求一次", len(calls) == 1, len(calls))
    ok("请求打到 nls-meta 并且带 Signature",
       "nls-meta.cn-shanghai.aliyuncs.com" in calls[0]["url"] and "Signature" in calls[0]["data"],
       calls[0]["url"])
    ok("同样返回 tok-1", t2 == "tok-1")

    svc._nls_cache["expire_at"] = 1  # 已过期
    calls = patch_post(token_ok)
    svc._nls_token()
    ok("过期后会重新取", len(calls) == 1, len(calls))

    svc._nls_cache["expire_at"] = 1000000  # 早于 now+300
    calls = patch_post(token_ok)
    svc._nls_token()
    ok("剩不到 5 分钟也会提前换", len(calls) == 1, len(calls))

    print("[5] 鉴权失败的错误翻译")
    reset_cache()
    set_env()
    patch_post(lambda url, kw: FakeResp(
        {"ErrMsg": "No permission!", "ErrCode": 40020503, "RequestId": "x"}))
    try:
        svc._nls_token()
        ok("40020503 应该抛异常", False)
    except RuntimeError as exc:
        msg = str(exc)
        ok("40020503 提示 RAM 权限不足", "权限" in msg, msg)
        ok("提示里带操作方向（智能语音交互）", "智能语音交互" in msg, msg)

    reset_cache()
    patch_post(lambda url, kw: FakeResp(
        {"ErrMsg": "SignatureDoesNotMatch", "ErrCode": 400}))
    try:
        svc._nls_token()
        ok("签名错应该抛异常", False)
    except RuntimeError as exc:
        ok("签名错提示检查 Secret", "AccessKeySecret" in str(exc), str(exc))

    print("[6] 一句话识别")
    reset_cache()
    set_env()

    def asr_ok(url, kwargs):
        if "nls-meta" in url:
            return token_ok(url, kwargs)
        return FakeResp({"task_id": "t1", "result": "明天早上帮我预约外出陪同。",
                         "status": 20000000, "message": "SUCCESS"})

    calls = patch_post(asr_ok)
    text = svc._transcribe(b"fake-mp3", "mp3")
    ok("解析出 result 并去掉句尾句号", text == "明天早上帮我预约外出陪同", text)
    asr_calls = [c for c in calls if "stream/v1/asr" in c["url"]]
    ok("打到 nls-gateway", len(asr_calls) == 1, len(calls))
    q = asr_calls[0]["params"]
    ok("带 appkey", q.get("appkey") == "test-appkey", q.get("appkey"))
    ok("format=mp3", q.get("format") == "mp3", q.get("format"))
    ok("sample_rate=16000", q.get("sample_rate") == "16000", q.get("sample_rate"))
    ok("开标点预测", q.get("enable_punctuation_prediction") == "true")
    ok("带 X-NLS-Token 头", asr_calls[0]["headers"].get("X-NLS-Token") == "tok-1",
       asr_calls[0]["headers"])
    ok("音频走 content 裸字节", asr_calls[0].get("content") == b"fake-mp3")

    # Token 过期一次 → 自动重取并重试
    reset_cache()
    state = {"asr": 0}

    def asr_expired_once(url, kwargs):
        if "nls-meta" in url:
            return FakeResp({"Token": {"Id": "tok-%d" % (len(state) + 1), "ExpireTime": 4102444800}})
        state["asr"] += 1
        if state["asr"] == 1:
            return FakeResp({"status": 40000003, "message": "ERROR_TOKEN"})
        return FakeResp({"status": 20000000, "result": "重试后的结果", "message": "SUCCESS"})

    calls = patch_post(asr_expired_once)
    text = svc._transcribe(b"x", "mp3")
    ok("Token 过期后自动重试成功", text == "重试后的结果", text)
    ok("一共请求了两次识别", state["asr"] == 2, state["asr"])

    # 没检测到语音
    reset_cache()
    patch_post(lambda url, kw: (
        token_ok(url, kw) if "nls-meta" in url
        else FakeResp({"status": 40000004, "message": "ERROR_NO_SPEECH"})))
    ok("没检测到语音返回空串", svc._transcribe(b"x", "mp3") == "")

    # 其他失败要抛出
    reset_cache()
    patch_post(lambda url, kw: (
        token_ok(url, kw) if "nls-meta" in url
        else FakeResp({"status": 40000002, "message": "ERROR_APPKEY"})))
    try:
        svc._transcribe(b"x", "mp3")
        ok("appkey 无效应该抛异常", False)
    except RuntimeError as exc:
        ok("appkey 无效抛出可读错误", "ERROR_APPKEY" in str(exc), str(exc))

    print("[7] 未配阿里云时退回 OpenAI 兼容接口")
    set_env(appkey="", ak="", sk="")
    os.environ["ASR_API_KEY"] = "sk-test"
    calls = patch_post(lambda url, kw: FakeResp({"text": "托底结果。"}))
    text = svc._transcribe(b"x", "mp3")
    ok("走 /audio/transcriptions", "audio/transcriptions" in calls[0]["url"], calls[0]["url"])
    ok("解析 text 字段，并且同样去掉句尾标点", text == "托底结果", text)
    ok("带 Bearer 头", calls[0]["headers"]["Authorization"] == "Bearer sk-test")
    os.environ.pop("ASR_API_KEY", None)

    print("[8] 体积上限（阿里云 2 MB）")
    ok("ASR_MAX_BYTES 是 2 MB", svc.ASR_MAX_BYTES == 2 * 1024 * 1024, svc.ASR_MAX_BYTES)

    print("[9] 句尾标点")
    strip = svc._strip_tail_punct
    ok("去掉句号", strip("明天早上帮我预约外出陪同。") == "明天早上帮我预约外出陪同",
       strip("明天早上帮我预约外出陪同。"))
    ok("去掉逗号", strip("好的，") == "好的")
    ok("去掉问号", strip("能约什么服务？") == "能约什么服务")
    ok("去掉感叹号", strip("太好了！") == "太好了")
    ok("去掉省略号", strip("我想想……") == "我想想")
    ok("去掉尾部空格", strip("好的。  ") == "好的")
    ok("句中标点保留", strip("明天，早上。") == "明天，早上")
    ok("小数点不误删", strip("价格是 3.5") == "价格是 3.5")
    ok("纯数字不受影响", strip("3.5") == "3.5")
    ok("右括号留着（避免落单的左括号）", strip("（好的）。") == "（好的）")
    ok("全是标点 → 空串（上层说没听清）", strip("。。。") == "")
    ok("没有标点就原样返回", strip("明天早上帮我预约外出陪同") == "明天早上帮我预约外出陪同")
    ok("空串 / None 不炸", strip("") == "" and strip(None) == "")

    svc._http_post = real_post

    print()
    print("通过 %d / 失败 %d" % (PASS, FAIL))
    return 0 if FAIL == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
