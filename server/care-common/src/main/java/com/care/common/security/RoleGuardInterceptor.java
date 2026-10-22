package com.care.common.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;

import java.nio.charset.StandardCharsets;

/**
 * 角色守卫拦截器：只校验标注了 {@link RequireRole} 的方法。
 *
 * <p>角色来源是网关 AuthGlobalFilter 注入的 X-User-Role 请求头——
 * 服务在容器网络内只接收网关转发的流量，该头不可被外部伪造（网关会覆盖同名头）。</p>
 */
@Component
public class RoleGuardInterceptor implements HandlerInterceptor {

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler)
            throws Exception {
        if (!(handler instanceof HandlerMethod)) {
            return true;
        }
        RequireRole anno = ((HandlerMethod) handler).getMethodAnnotation(RequireRole.class);
        if (anno == null) {
            return true; // 未声明角色的接口不做限制
        }
        String roleHeader = request.getHeader("X-User-Role");
        int role;
        try {
            role = Integer.parseInt(roleHeader == null ? "" : roleHeader.trim());
        } catch (NumberFormatException e) {
            role = -1;
        }
        for (int allowed : anno.value()) {
            if (role == allowed) {
                return true;
            }
        }
        // 与项目 R 返回体约定一致：HTTP 200 + code 403，前端统一按 code 分支提示
        response.setStatus(HttpServletResponse.SC_OK);
        response.setContentType("application/json;charset=UTF-8");
        response.getOutputStream().write(
                "{\"code\":403,\"message\":\"无权执行该操作\",\"data\":null}".getBytes(StandardCharsets.UTF_8));
        return false;
    }
}
