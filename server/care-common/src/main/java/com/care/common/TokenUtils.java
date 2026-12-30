package com.care.common;

import org.springframework.data.redis.core.StringRedisTemplate;

import java.util.UUID;
import java.util.concurrent.TimeUnit;

/**
 * Token 工具类：生成 token、存取 Redis
 */
public class TokenUtils {

    /** token 前缀 */
    private static final String TOKEN_PREFIX = "auth:token:";

    /** token 有效期：168 小时 */
    private static final long TOKEN_EXPIRE_HOURS = 168;

    /**
     * 生成 token 并存入 Redis
     *
     * @param redisTemplate StringRedisTemplate
     * @param userId        用户ID
     * @param role          角色
     * @param realName      真实姓名
     * @return 生成的 token
     */
    public static String generateToken(StringRedisTemplate redisTemplate, Long userId, Integer role, String realName) {
        String token = UUID.randomUUID().toString().replace("-", "");
        String key = TOKEN_PREFIX + token;

        // 存储 token -> userId:role:realName
        String value = userId + ":" + role + ":" + realName;
        redisTemplate.opsForValue().set(key, value, TOKEN_EXPIRE_HOURS, TimeUnit.HOURS);

        return token;
    }

    /**
     * 从 Redis 验证 token 是否有效
     *
     * @param redisTemplate StringRedisTemplate
     * @param token         待验证的 token
     * @return token 对应的值（userId:role:realName），无效返回 null
     */
    public static String validateToken(StringRedisTemplate redisTemplate, String token) {
        if (token == null || token.isEmpty()) {
            return null;
        }
        String key = TOKEN_PREFIX + token;
        return redisTemplate.opsForValue().get(key);
    }

    /**
     * 从 Redis 删除 token（退出登录）
     *
     * @param redisTemplate StringRedisTemplate
     * @param token         待删除的 token
     */
    public static void removeToken(StringRedisTemplate redisTemplate, String token) {
        if (token != null && !token.isEmpty()) {
            String key = TOKEN_PREFIX + token;
            redisTemplate.delete(key);
        }
    }
}
