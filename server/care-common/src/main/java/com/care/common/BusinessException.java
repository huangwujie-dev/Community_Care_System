package com.care.common;

/**
 * 业务异常：用于表达可预期的业务校验失败（如"账号已被禁用"），
 * 消息可以直接展示给前端；GlobalExceptionHandler 统一转为 code=400。
 * <p>与 RuntimeException 的区别：非业务异常（NPE、SQL 错误等）不再向前端透出细节。</p>
 */
public class BusinessException extends RuntimeException {

    public BusinessException(String message) {
        super(message);
    }
}
