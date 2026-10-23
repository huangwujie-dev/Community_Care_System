package com.care.common.security;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * 声明接口允许访问的角色（网关注入的 X-User-Role 头）。
 *
 * <p>用法：{@code @RequireRole({Roles.ADMIN})} 或 {@code @RequireRole({Roles.PROVIDER, Roles.ADMIN})}。</p>
 *
 * <p>授权模型是<b>默认拒绝</b>：没标注本注解的接口必须登记在 {@link ApiSecurityPolicy}
 * 策略表里，两边都没有的接口一律 403（见 {@link RoleGuardInterceptor}）。
 * 方法上的注解优先级高于策略表，用于表达「比策略表更严格/更特殊」的个案。</p>
 */
@Target({ElementType.METHOD, ElementType.TYPE})
@Retention(RetentionPolicy.RUNTIME)
public @interface RequireRole {

    /** 允许访问的角色列表 */
    int[] value();
}
