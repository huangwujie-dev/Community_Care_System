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

    /** 关联服务商ID（服务商角色才有） */
    private Long providerId;

    /** 登录令牌（存入 Redis，后续请求携带） */
    private String token;

    /** 所属社区ID（老人/家属「我的地址」选择的小区） */
    private Integer communityId;

    /** 所属社区名称（老人/家属「我的地址」选择的小区） */
    private String communityName;
}
