package com.care.common.security;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * 声明接口允许访问的角色（网关注入的 X-User-Role 头）。
 *
 * <p>用法：{@code @RequireRole({Roles.ADMIN})} 或 {@code @RequireRole({Roles.PROVIDER, Roles.ADMIN})}。
 * 未标注的接口不做角色限制（仍需通过网关 token 认证）。</p>
 */
@Target({ElementType.METHOD})
@Retention(RetentionPolicy.RUNTIME)
public @interface RequireRole {

    /** 允许访问的角色列表 */
    int[] value();
}
