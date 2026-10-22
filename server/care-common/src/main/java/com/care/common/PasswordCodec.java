package com.care.common;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

/**
 * 密码编解码工具：BCrypt 哈希 + 历史明文透明迁移。
 *
 * <p>历史数据存的是明文，登录时 {@link #matches} 对明文走 equals 比对，
 * 命中后调用方应调用 {@link #isHashed} 判断并重新 {@link #encode} 落库完成升级。</p>
 */
public final class PasswordCodec {

    private static final BCryptPasswordEncoder ENCODER = new BCryptPasswordEncoder();

    private PasswordCodec() {
    }

    /** 明文 -> BCrypt 哈希（每次结果不同，属正常） */
    public static String encode(String rawPassword) {
        return ENCODER.encode(rawPassword);
    }

    /**
     * 校验密码：兼容 BCrypt 哈希与历史明文两种存量格式
     */
    public static boolean matches(String rawPassword, String stored) {
        if (rawPassword == null || stored == null || stored.isEmpty()) {
            return false;
        }
        if (isHashed(stored)) {
            return ENCODER.matches(rawPassword, stored);
        }
        // 历史明文分支：用恒定时间比较，避免时序侧信道
        return java.security.MessageDigest.isEqual(
                rawPassword.getBytes(java.nio.charset.StandardCharsets.UTF_8),
                stored.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    /** 存量值是否已经是 BCrypt 哈希（$2a$/$2b$/$2y$ 前缀） */
    public static boolean isHashed(String stored) {
        return stored != null && (stored.startsWith("$2a$") || stored.startsWith("$2b$") || stored.startsWith("$2y$"));
    }
}
