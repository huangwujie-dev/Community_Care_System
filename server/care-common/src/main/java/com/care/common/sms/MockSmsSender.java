package com.care.common.sms;

import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * 演示用短信通道（方案三）：不接真实运营商，验证码打到服务端控制台日志。
 *
 * <p>演示/答辩时从后端控制台读取验证码输入；生产环境替换为真实实现
 * （如阿里云短信认证 SendSmsVerifyCode），且任何实现都不得把验证码回传给调用方。</p>
 *
 * <p>环境护栏：prod 环境不注册该 Bean——忘记替换实现时应用会启动失败（找不到 SmsSender），
 * 避免上线后验证码被写进日志。</p>
 */
@Slf4j
@Profile("!prod")
@Component
public class MockSmsSender implements SmsSender {

    @Override
    public void send(String phone, String code) {
        log.info("\n==================== 短信验证码（演示通道） ====================\n" +
                "  手机号: {}\n  验证码: {}   （5 分钟内有效）\n" +
                "================================================================",
                phone, code);
    }
}
