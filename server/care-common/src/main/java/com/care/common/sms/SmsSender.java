package com.care.common.sms;

/**
 * 短信发送通道抽象。
 *
 * <p>当前项目为演示环境，实现见 {@link MockSmsSender}（验证码打到服务端日志）。
 * 上线时新增一个真实实现（如阿里云「短信认证」SendSmsVerifyCode）并在
 * UserService 中替换注入即可，业务代码无需改动——这正是方案三的设计意图。</p>
 */
public interface SmsSender {

    /**
     * 发送验证码短信
     *
     * @param phone 目标手机号
     * @param code  验证码
     */
    void send(String phone, String code);
}
