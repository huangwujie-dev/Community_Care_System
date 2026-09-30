package com.care.gateway.filter;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;

/**
 * 全局鉴权过滤器：校验 Authorization Bearer token（与 care-common 的 TokenUtils 约定的 Redis key 一致）
 */
@Component
public class AuthGlobalFilter implements GlobalFilter, Ordered {

    @Autowired
    private StringRedisTemplate redisTemplate;

    /** Redis token 前缀，与 TokenUtils.TOKEN_PREFIX 保持一致 */
    private static final String TOKEN_PREFIX = "auth:token:";

    /** 白名单路径前缀（无需 token） */
    private static final List<String> WHITELIST = Arrays.asList(
            "/api/user/login",
            "/api/user/send-code",
            "/api/user/mobile-login",
            "/api/user/app-login",
            "/api/user/set-password",
            "/api/user/register",
            "/api/provider/register",
            // 上传的静态图片（头像/服务照片等）无需 token 直接访问；上传接口本身仍需 token
            "/api/upload/"
    );

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        String path = exchange.getRequest().getURI().getPath();

        // 跨域预检放行
        if (HttpMethod.OPTIONS.equals(exchange.getRequest().getMethod())) {
            return chain.filter(exchange);
        }

        // 白名单放行
        for (String white : WHITELIST) {
            if (path.startsWith(white)) {
                return chain.filter(exchange);
            }
        }

        // 校验 token
        String auth = exchange.getRequest().getHeaders().getFirst("Authorization");
        if (auth == null || !auth.startsWith("Bearer ")) {
            return unauthorized(exchange);
        }
        String token = auth.substring(7);
        String value = redisTemplate.opsForValue().get(TOKEN_PREFIX + token);
        if (value == null) {
            return unauthorized(exchange);
        }

        // value 格式 userId:role:realName，注入下游请求头
        String[] parts = value.split(":", 3);
        String userId = parts.length > 0 ? parts[0] : "";
        String role = parts.length > 1 ? parts[1] : "";
        String realName = parts.length > 2 ? parts[2] : "";

        // HTTP 头默认按 ISO-8859-1 解码，中文会乱码：先 URL 编码，下游服务用 URLDecoder.decode 还原
        String encodedName = java.net.URLEncoder.encode(realName, StandardCharsets.UTF_8);
        ServerHttpRequest mutated = exchange.getRequest().mutate()
                .header("X-User-Id", userId)
                .header("X-User-Role", role)
                .header("X-User-Name", encodedName)
                .build();
        return chain.filter(exchange.mutate().request(mutated).build());
    }

    private Mono<Void> unauthorized(ServerWebExchange exchange) {
        ServerHttpResponse response = exchange.getResponse();
        response.setStatusCode(HttpStatus.UNAUTHORIZED);
        String body = "{\"code\":401,\"message\":\"未登录或登录已过期\",\"data\":null}";
        DataBuffer buffer = response.bufferFactory().wrap(body.getBytes(StandardCharsets.UTF_8));
        return response.writeWith(Mono.just(buffer));
    }

    @Override
    public int getOrder() {
        return -100;
    }
}
