package com.care.common;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 密码编解码单元测试。
 *
 * <p>覆盖三条关键行为：BCrypt 哈希可校验、历史明文仍可登录（透明迁移的前提）、
 * 空值与错误密码一律拒绝。</p>
 */
class PasswordCodecTest {

    @Test
    @DisplayName("BCrypt 哈希后可正确校验")
    void encodeThenMatch() {
        String hash = PasswordCodec.encode("123456");
        assertTrue(PasswordCodec.isHashed(hash), "encode 结果应被识别为哈希");
        assertTrue(PasswordCodec.matches("123456", hash));
        assertFalse(PasswordCodec.matches("1234567", hash));
    }

    @Test
    @DisplayName("同一密码两次哈希结果不同（带随机盐）")
    void saltMakesHashUnique() {
        assertNotEquals(PasswordCodec.encode("123456"), PasswordCodec.encode("123456"));
    }

    @Test
    @DisplayName("历史明文密码仍可校验（为透明升级保留）")
    void plaintextStillWorks() {
        assertFalse(PasswordCodec.isHashed("123456"));
        assertTrue(PasswordCodec.matches("123456", "123456"));
        assertFalse(PasswordCodec.matches("654321", "123456"));
    }

    @Test
    @DisplayName("空值与空串一律拒绝")
    void nullAndEmptyRejected() {
        assertFalse(PasswordCodec.matches(null, "123456"));
        assertFalse(PasswordCodec.matches("123456", null));
        assertFalse(PasswordCodec.matches("123456", ""));
        // 未设置密码的账号存的是空串，任何输入都不应通过
        assertFalse(PasswordCodec.matches("", ""));
    }
}
