package com.care.user.service.dto;

import lombok.Data;

/**
 * 注册请求参数（小程序端）
 */
@Data
public class RegisterRequest {

    /** 真实姓名 */
    private String realName;

    /** 身份证号 */
    private String idCard;

    /** 角色：1老人 2家属 */
    private Integer role;

    /** 手机号 */
    private String phone;

    /** 短信验证码 */
    private String code;
}
