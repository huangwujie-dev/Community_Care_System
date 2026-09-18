package com.care.user.service.dto;

import lombok.Data;

/**
 * 小程序端设置/重置密码请求（手机号 + 短信验证码 + 新密码）
 */
@Data
public class SetPasswordRequest {

    /** 手机号 */
    private String phone;

    /** 短信验证码 */
    private String code;

    /** 新密码（6-20 位） */
    private String password;
}
