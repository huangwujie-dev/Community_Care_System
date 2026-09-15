package com.care.user.service.dto;

import lombok.Data;

/**
 * 登录响应数据
 */
@Data
public class LoginResponse {

    /** 用户ID */
    private Long id;

    /** 手机号 */
    private String phone;

    /** 真实姓名 */
    private String realName;

    /** 头像URL */
    private String avatar;

    /** 角色：3服务商管理员 9平台管理员 */
    private Integer role;

    /** 角色名称 */
    private String roleName;

    /** 机构名称（服务商才有） */
    private String orgName;

    /** 登录令牌（存入 Redis，后续请求携带） */
    private String token;
}
