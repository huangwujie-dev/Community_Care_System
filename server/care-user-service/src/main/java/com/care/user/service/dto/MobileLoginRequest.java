package com.care.user.service.dto;

import lombok.Data;

/**
 * 移动端登录请求参数（手机号 + 验证码）
 */
@Data
public class MobileLoginRequest {

    /** 手机号 */
    private String phone;

    /** 短信验证码 */
    private String code;
}
