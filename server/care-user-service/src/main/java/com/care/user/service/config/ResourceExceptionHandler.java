package com.care.user.service.config;

import com.care.common.R;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * 静态资源未找到（图片 404）单独处理
 *
 * <p>不处理的话会落进 common 的 Exception 兜底：每次访问不存在的图片都打一整条
 * ERROR 堆栈（日志被刷屏），且前端拿到的是 500"系统繁忙"而非明确的 404。</p>
 */
@Slf4j
@RestControllerAdvice
public class ResourceExceptionHandler {

    @ExceptionHandler(NoResourceFoundException.class)
    public R<String> handleNoResourceFound(NoResourceFoundException e) {
        log.warn("静态资源不存在：{}", e.getResourcePath());
        return R.error(404, "资源不存在");
    }
}
