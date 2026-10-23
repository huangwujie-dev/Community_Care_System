package com.care.common.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;

import java.nio.charset.StandardCharsets;

/**
 * 角色守卫拦截器：<b>默认拒绝</b>。
 *
 * <p>判定顺序：</p>
 * <ol>
 *   <li>方法（或其所在类）上标注了 {@link RequireRole} → 以注解为准；</li>
 *   <li>否则查 {@link ApiSecurityPolicy} 策略表；</li>
 *   <li>策略表也没登记 → <b>拒绝</b>（并打 warn，提醒开发者补登记）。</li>
 * </ol>
 *
 * <p>角色来源是网关 AuthGlobalFilter 注入的 X-User-Role 请求头——
 * 服务在容器网络内只接收网关转发的流量，该头不可被外部伪造（网关会覆盖同名头）。</p>
 */
@Slf4j
@Component
public class RoleGuardInterceptor implements HandlerInterceptor {

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler)
            throws Exception {
        // 静态资源（图片等）不是 HandlerMethod，直接放行
        if (!(handler instanceof HandlerMethod)) {
            return true;
        }
        HandlerMethod handlerMethod = (HandlerMethod) handler;

        int[] allowed = resolveAllowed(handlerMethod, request);
        if (allowed == null) {
            // 默认拒绝：接口没有在策略表登记，属于「漏标」——宁可 403，也不默默放行
            log.warn("接口未登记访问策略，已拒绝：{} {}（请在 ApiSecurityPolicy 中补充）",
                    request.getMethod(), request.getRequestURI());
            return reject(response);
        }
        if (allowed.length == 0) {
            return true; // 公开接口
        }

        int role = currentRole(request);
        for (int candidate : allowed) {
            if (role == candidate) {
                return true;
            }
        }
        return reject(response);
    }

    /**
     * 取该接口允许的角色：注解优先，其次策略表。
     *
     * @return null 表示未声明（应拒绝）
     */
    private int[] resolveAllowed(HandlerMethod handlerMethod, HttpServletRequest request) {
        RequireRole anno = handlerMethod.getMethodAnnotation(RequireRole.class);
        if (anno == null) {
            anno = handlerMethod.getBeanType().getAnnotation(RequireRole.class);
        }
        if (anno != null) {
            return anno.value();
        }
        return ApiSecurityPolicy.resolve(request.getMethod(), request.getRequestURI());
    }

    private int currentRole(HttpServletRequest request) {
        String roleHeader = request.getHeader("X-User-Role");
        try {
            return Integer.parseInt(roleHeader == null ? "" : roleHeader.trim());
        } catch (NumberFormatException e) {
            return -1;
        }
    }

    /**
     * 与项目 R 返回体约定一致：HTTP 200 + code 403，前端统一按 code 分支提示
     */
    private boolean reject(HttpServletResponse response) throws Exception {
        response.setStatus(HttpServletResponse.SC_OK);
        response.setContentType("application/json;charset=UTF-8");
        response.getOutputStream().write(
                "{\"code\":403,\"message\":\"无权执行该操作\",\"data\":null}".getBytes(StandardCharsets.UTF_8));
        return false;
    }
}
