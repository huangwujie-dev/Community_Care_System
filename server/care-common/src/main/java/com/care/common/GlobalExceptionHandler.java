package com.care.common;

import lombok.extern.slf4j.Slf4j;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * 全局异常处理类。
 *
 * <p>约定：Controller 不再手写 try/catch，业务校验直接抛 {@link BusinessException}，
 * 由这里统一转成 {@code code=400} 的响应体；前端只按 {@code code} 分支处理。</p>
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
     * 权限异常：角色或数据归属校验失败（code=403）
     */
    @ExceptionHandler(SecurityException.class)
    public R<String> handleSecurityException(SecurityException e) {
        log.warn("权限异常：{}", e.getMessage());
        return R.error(403, e.getMessage());
    }

    /**
     * 参数异常：业务规则校验失败也常抛这个（code=400）
     */
    @ExceptionHandler(IllegalArgumentException.class)
    public R<String> handleIllegalArgumentException(IllegalArgumentException e) {
        log.warn("参数异常：{}", e.getMessage());
        return R.error(400, e.getMessage());
    }

    /**
     * 参数类型不匹配（如路径变量给了非数字）：属于调用方错误，不是系统故障
     */
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public R<String> handleTypeMismatch(MethodArgumentTypeMismatchException e) {
        log.warn("参数类型不匹配：{} = {}", e.getName(), e.getValue());
        return R.error(400, "参数格式不正确");
    }

    /**
     * 请求方法不支持：返回 405，避免被下面的兜底包装成「系统繁忙」
     */
    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public R<String> handleMethodNotSupported(HttpRequestMethodNotSupportedException e) {
        return R.error(405, "不支持的请求方式");
    }

    /**
     * 静态资源不存在：图片/文件缺失是常态，只记一条简短的 warn，不刷堆栈
     */
    @ExceptionHandler(NoResourceFoundException.class)
    public R<String> handleNoResource(NoResourceFoundException e) {
        log.warn("资源不存在：{}", e.getResourcePath());
        return R.error(404, "资源不存在");
    }

    /**
     * 非业务异常（NPE、SQL 等）：不向前端透出异常细节，只记录日志
     */
    @ExceptionHandler(Exception.class)
    public R<String> handleException(Exception e) {
        log.error("系统异常：", e);
        return R.error(500, "系统繁忙，请稍后重试");
    }
}
