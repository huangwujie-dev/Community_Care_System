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

    /**
     * 网关是 WebFlux：同步 Redis 调用必须切到 boundedElastic 线程池执行，
     * 否则会阻塞 reactor-netty 的 event loop 线程，并发上来吞吐直接塌。
     */
    @Autowired
    private StringRedisTemplate redisTemplate;

    /** Redis token 前缀，与 TokenUtils.TOKEN_PREFIX 保持一致 */
    private static final String TOKEN_PREFIX = "auth:token:";

    /** 身份头：只允许网关注入，入站请求携带的同名头一律剥离（防伪造提权） */
    private static final List<String> IDENTITY_HEADERS = Arrays.asList("X-User-Id", "X-User-Role", "X-User-Name");

    /** 白名单路径前缀（无需 token） */
    private static final List<String> WHITELIST = Arrays.asList(
            "/api/user/login",
            "/api/user/send-code",
            "/api/user/mobile-login",
            "/api/user/app-login",
            "/api/user/set-password",
            "/api/user/register",
            "/api/provider/register",
            // 小区列表：登录前就要用（注册页选小区、社区页展示），无敏感信息
            "/api/user/community/list",
            // 上传的静态图片（头像/服务照片等）无需 token 直接访问；上传接口本身仍需 token
            "/api/upload/"
    );

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        String path = exchange.getRequest().getURI().getPath();
        ServerHttpRequest request = exchange.getRequest();

        // 跨域预检放行（身份头先剥离，防伪造）
        if (HttpMethod.OPTIONS.equals(request.getMethod())) {
            return chain.filter(exchange.mutate().request(stripIdentity(request)).build());
        }

        // 白名单放行（身份头已剥离）
        for (String white : WHITELIST) {
            if (path.startsWith(white)) {
                return chain.filter(exchange.mutate().request(stripIdentity(request)).build());
            }
        }

        // 校验 token
        String auth = request.getHeaders().getFirst("Authorization");
        if (auth == null || !auth.startsWith("Bearer ")) {
            return unauthorized(exchange);
        }
        String token = auth.substring(7);
        return Mono.fromCallable(() -> redisTemplate.opsForValue().get(TOKEN_PREFIX + token))
                .subscribeOn(reactor.core.scheduler.Schedulers.boundedElastic())
                // fromCallable 返回 null 会变成「空 Mono」直接跳过后续，
                // 这里用空串占位，保证非法 token 也走到 401 分支而不是返回 200 空响应
                .map(value -> value == null ? "" : value)
                .flatMap(value -> {
                    if (value.isEmpty()) {
                        return unauthorized(exchange).then(Mono.just(""));
                    }
                    return chain.filter(exchange.mutate().request(applyIdentity(request, value)).build())
                            .then(Mono.just(value));
                })
                .then();
    }

    /**
     * 剥离入站请求伪造的 X-User-* 头（mutate 只做一次）
     */
    private ServerHttpRequest stripIdentity(ServerHttpRequest request) {
        return request.mutate()
                .headers(headers -> IDENTITY_HEADERS.forEach(headers::remove))
                .build();
    }

    /**
     * 剥离入站身份头 + 注入网关身份头，必须在同一次 mutate 内完成：
     * 对同一个请求 mutate 两次会让带 body 的 POST/PUT 请求体失效（500 / 连接中断）。
     */
    private ServerHttpRequest applyIdentity(ServerHttpRequest request, String value) {
        // value 格式 userId:role:realName
        String[] parts = value.split(":", 3);
        final String userId = parts.length > 0 ? parts[0] : "";
        final String role = parts.length > 1 ? parts[1] : "";
        final String realName = parts.length > 2 ? parts[2] : "";

        // HTTP 头默认按 ISO-8859-1 解码，中文会乱码：先 URL 编码，下游服务用 URLDecoder.decode 还原
        final String encodedName = java.net.URLEncoder.encode(realName, StandardCharsets.UTF_8);
        return request.mutate()
                .headers(headers -> {
                    IDENTITY_HEADERS.forEach(headers::remove);
                    headers.set("X-User-Id", userId);
                    headers.set("X-User-Role", role);
                    headers.set("X-User-Name", encodedName);
                })
                .build();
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
