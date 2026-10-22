package com.care.common;

import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * 全局异常处理类
 */
@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    /**
     * 业务异常：消息为面向用户的提示，直接返回（code=400）
     */
    @ExceptionHandler(BusinessException.class)
    public R<String> handleBusinessException(BusinessException e) {
        log.warn("业务异常：{}", e.getMessage());
        return R.error(400, e.getMessage());
    }

    /**
     * 非业务异常（NPE、SQL 等）：不向前端透出异常细节，只记录日志
     */
    @ExceptionHandler(Exception.class)
    public R<String> handleException(Exception e) {
        log.error("系统异常：", e);
        return R.error(500, "系统繁忙，请稍后重试");
    }

    /**
     * 处理非法参数异常
     */
    @ExceptionHandler(IllegalArgumentException.class)
    public R<String> handleIllegalArgumentException(IllegalArgumentException e) {
        log.warn("参数异常：", e);
        return R.error(400, e.getMessage());
    }
}
