package com.care.user.service.dto;

import lombok.Data;

/**
 * 家属绑定注册请求（小程序端：为当前登录老人注册家属账号并建立绑定关系）
 */
@Data
public class FamilyBindRegisterRequest {

    /** 亲属姓名 */
    private String realName;

    /** 身份证号（18 位） */
    private String idCard;

    /** 亲属关系：子女/配偶/孙子女/兄弟姐妹/其他 */
    private String relation;

    /** 亲属手机号（注册为家属账号登录手机号） */
    private String phone;

    /** 短信验证码 */
    private String code;

    /** 账号登录密码（6-20 位，设置后可用手机号+密码登录） */
    private String password;
}
