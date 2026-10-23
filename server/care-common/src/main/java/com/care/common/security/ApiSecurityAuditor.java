package com.care.common.security;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 启动自检：把「没有登记访问策略」的接口全部打出来。
 *
 * <p>授权改成默认拒绝后，新增接口如果忘了登记策略，线上表现是「请求莫名 403」，
 * 排查成本很高。这里在启动完成时扫一遍所有 Handler，把漏登记的接口一次性列在日志里，
 * 相当于把「CI 断言」放到了运行时——开发期一眼就能看到。</p>
 */
@Slf4j
@Component
public class ApiSecurityAuditor {

    @Autowired(required = false)
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping handlerMapping;

    @EventListener(ApplicationReadyEvent.class)
    public void audit() {
        if (handlerMapping == null) {
            return;
        }
        List<String> missing = new ArrayList<>();
        for (Map.Entry<RequestMappingInfo, HandlerMethod> entry : handlerMapping.getHandlerMethods().entrySet()) {
            HandlerMethod handler = entry.getValue();
            // 注解优先：标了 @RequireRole 的接口不受策略表约束
            if (handler.getMethodAnnotation(RequireRole.class) != null
                    || handler.getBeanType().getAnnotation(RequireRole.class) != null) {
                continue;
            }
            RequestMappingInfo info = entry.getKey();
            Set<RequestMethod> methods = info.getMethodsCondition().getMethods();
            for (String pattern : info.getPatternValues()) {
                if (methods.isEmpty()) {
                    // 未限定方法的映射：任一方法已登记即视为已覆盖
                    if (!anyMethodDeclared(pattern)) {
                        missing.add("* " + pattern + "  <- " + handler.getShortLogMessage());
                    }
                    continue;
                }
                for (RequestMethod method : methods) {
                    if (!ApiSecurityPolicy.isDeclared(method.name(), pattern)) {
                        missing.add(method.name() + " " + pattern + "  <- " + handler.getShortLogMessage());
                    }
                }
            }
        }
        if (missing.isEmpty()) {
            log.info("接口访问策略自检通过：{} 条规则已覆盖该服务全部端点", ApiSecurityPolicy.ruleCount());
            return;
        }
        log.error("发现 {} 个接口未登记访问策略，调用将一律返回 403。请在 ApiSecurityPolicy 中补充：", missing.size());
        for (String item : missing) {
            log.error("  · {}", item);
        }
    }

    private boolean anyMethodDeclared(String pattern) {
        for (RequestMethod method : RequestMethod.values()) {
            if (ApiSecurityPolicy.isDeclared(method.name(), pattern)) {
                return true;
            }
        }
        return false;
    }
}
