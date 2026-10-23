package com.care.user.service.service;

import com.care.common.BusinessException;
import com.care.common.sms.SmsSender;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import jakarta.servlet.http.HttpServletRequest;
import java.security.SecureRandom;
import java.util.concurrent.TimeUnit;

/**
 * 短信验证码服务：下发 + 校验 + 四重频控。
 *
 * <p>从原 {@code UserService}（452 行的 God class）里独立出来的第一块职责：
 * 验证码只负责「证明手机号归属」，与用户资料 CRUD、登录流程无关。</p>
 *
 * <p>频控维度：同号 60 秒 1 条、同号 1 小时 5 条、同 IP 1 小时 20 条、
 * 连续错 5 次作废当前验证码（防 6 位码暴力枚举）。</p>
 */
@Slf4j
@Service
public class SmsCodeService {

    /** 验证码 Redis key 前缀 */
    private static final String SMS_CODE_PREFIX = "sms:code:";

    /** 验证码有效期：5 分钟 */
    private static final long SMS_CODE_EXPIRE_MINUTES = 5;

    /** 发送频控 key：60 秒内同号只发一条 / 1 小时内最多 5 条 */
    private static final String SMS_LIMIT_MIN_PREFIX = "sms:limit:min:";
    private static final String SMS_LIMIT_HOUR_PREFIX = "sms:limit:hour:";

    /** 发送频控 key：同一来源 IP 1 小时内最多 20 条（防换号轰炸） */
    private static final String SMS_IP_PREFIX = "sms:ip:";

    /** 验证码错误计数 key：连续错 5 次作废验证码（防 6 位码暴力枚举） */
    private static final String SMS_FAIL_PREFIX = "sms:fail:";

    /** 密码学安全随机（验证码生成） */
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    @Autowired
    private StringRedisTemplate redisTemplate;

    /** 短信通道（演示环境为 MockSmsSender，验证码打到服务端日志；上线替换实现即可） */
    @Autowired
    private SmsSender smsSender;

    /** 用于取调用方 IP（限流用）；网关已把真实 IP 放在 X-Forwarded-For */
    @Autowired(required = false)
    private HttpServletRequest request;

    /**
     * 发送短信验证码。
     *
     * <p>验证码只写入 Redis 并交给 {@link SmsSender} 通道，<b>不通过接口响应返回</b>——
     * 演示环境从服务端控制台日志读取（MockSmsSender）。</p>
     */
    public void sendCode(String phone) {
        if (phone == null || !phone.matches("^1\\d{10}$")) {
            throw new BusinessException("手机号格式不正确");
        }
        // IP 维度限流：防止换号批量轰炸（接真实短信后这是直接的成本风险）
        String ip = clientIp();
        Long ipCount = redisTemplate.opsForValue().increment(SMS_IP_PREFIX + ip);
        if (ipCount != null && ipCount == 1L) {
            redisTemplate.expire(SMS_IP_PREFIX + ip, 1, TimeUnit.HOURS);
        }
        if (ipCount != null && ipCount > 20) {
            throw new BusinessException("操作过于频繁，请稍后再试");
        }
        // 60 秒内同号只允许发一条
        Boolean first = redisTemplate.opsForValue()
                .setIfAbsent(SMS_LIMIT_MIN_PREFIX + phone, "1", 60, TimeUnit.SECONDS);
        if (Boolean.FALSE.equals(first)) {
            throw new BusinessException("发送太频繁，请 1 分钟后再试");
        }
        // 每小时最多 5 条
        Long hourly = redisTemplate.opsForValue().increment(SMS_LIMIT_HOUR_PREFIX + phone);
        if (hourly != null && hourly == 1L) {
            redisTemplate.expire(SMS_LIMIT_HOUR_PREFIX + phone, 1, TimeUnit.HOURS);
        }
        if (hourly != null && hourly > 5) {
            throw new BusinessException("发送次数过多，请 1 小时后再试");
        }

        String code = String.format("%06d", SECURE_RANDOM.nextInt(1000000));
        redisTemplate.opsForValue().set(SMS_CODE_PREFIX + phone, code, SMS_CODE_EXPIRE_MINUTES, TimeUnit.MINUTES);
        // 新验证码下发后，重置该号的错误计数
        redisTemplate.delete(SMS_FAIL_PREFIX + phone);

        smsSender.send(phone, code);
    }

    /**
     * 校验短信验证码（带防暴力枚举：连续错 5 次作废当前验证码）
     */
    public void validateCode(String phone, String code) {
        if (phone == null || phone.isEmpty()) {
            throw new BusinessException("手机号不能为空");
        }
        if (code == null || code.isEmpty()) {
            throw new BusinessException("验证码不能为空");
        }
        String key = SMS_CODE_PREFIX + phone;
        String savedCode = redisTemplate.opsForValue().get(key);
        if (savedCode == null) {
            throw new BusinessException("验证码已过期，请重新获取");
        }
        if (!savedCode.equals(code)) {
            Long fails = redisTemplate.opsForValue().increment(SMS_FAIL_PREFIX + phone);
            if (fails != null && fails == 1L) {
                redisTemplate.expire(SMS_FAIL_PREFIX + phone, 10, TimeUnit.MINUTES);
            }
            if (fails != null && fails >= 5) {
                redisTemplate.delete(key);
                throw new BusinessException("错误次数过多，验证码已作废，请重新获取");
            }
            throw new BusinessException("验证码错误");
        }
        redisTemplate.delete(SMS_FAIL_PREFIX + phone);
    }

    /**
     * 登录成功后作废该手机号当前的验证码（一次性使用）
     */
    public void consumeCode(String phone) {
        if (phone != null) {
            redisTemplate.delete(SMS_CODE_PREFIX + phone);
        }
    }

    /**
     * 取调用方 IP：优先取网关透传的 X-Forwarded-For 首段
     */
    private String clientIp() {
        if (request == null) {
            return "unknown";
        }
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isEmpty()) {
            return xff.split(",")[0].trim();
        }
        String remote = request.getRemoteAddr();
        return remote == null ? "unknown" : remote;
    }
}
