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

    /** 登录密码（可选，6-20 位；设置后即可用密码登录，不设则只能用验证码登录） */
    private String password;
}
