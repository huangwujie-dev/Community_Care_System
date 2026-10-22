package com.care.common.security;

/**
 * 用户角色常量（care_user.role 字段的取值）
 */
public final class Roles {

    /** 老人 */
    public static final int ELDERLY = 1;
    /** 家属 */
    public static final int FAMILY = 2;
    /** 服务商管理员 */
    public static final int PROVIDER = 3;
    /** 平台管理员 */
    public static final int ADMIN = 9;

    private Roles() {
    }
}
