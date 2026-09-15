package com.care.user.service.dto;

import lombok.Data;

/**
 * 登录请求参数
 */
@Data
public class LoginRequest {

    /** 手机号 */
    private String phone;

    /** 密码（明文，后端做比对） */
    private String password;
}
