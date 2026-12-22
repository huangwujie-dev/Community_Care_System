package com.care.common.security;

import org.springframework.util.AntPathMatcher;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 接口访问策略表（授权模型的唯一真源）。
 *
 * <p>背景：早先的 {@link RequireRole} 是「白名单式」的——方法不标注就不校验，
 * 漏标一个接口就等于新增一个越权入口（119 个端点里只有 15 个被标注）。
 * 现在改为「默认拒绝」：每个接口都必须在这里显式登记允许的角色，
 * 未登记的请求一律 403，并在启动时由 {@link ApiSecurityAuditor} 列出来提醒开发者。</p>
 *
 * <p>匹配优先级：方法上的 {@link RequireRole} 注解 &gt; 本表 &gt; 默认拒绝。
 * 规则按声明顺序匹配，<b>具体路径必须写在变量路径之前</b>
 * （如 {@code GET /user/list} 要在 {@code GET /user/{id}} 之前，
 * 否则 list 会被当成 id 解析）。</p>
 */
public final class ApiSecurityPolicy {

    /** 任意已登录角色（老人/家属/服务商/平台运营） */
    private static final int[] ANY = {Roles.ELDERLY, Roles.FAMILY, Roles.PROVIDER, Roles.ADMIN};

    /** 仅平台运营 */
    private static final int[] ADMIN = {Roles.ADMIN};

    /** 平台运营 + 服务商 */
    private static final int[] PROVIDER_ADMIN = {Roles.PROVIDER, Roles.ADMIN};

    /** 老人 + 家属 + 平台运营（不含服务商） */
    private static final int[] RESIDENT_ADMIN = {Roles.ELDERLY, Roles.FAMILY, Roles.ADMIN};

    /** 老人 + 家属（不含服务商、平台） */
    private static final int[] RESIDENT = {Roles.ELDERLY, Roles.FAMILY};

    /** 公开接口：不做角色校验（本身在网关鉴权白名单里，无需 token） */
    private static final int[] PUBLIC = new int[0];

    private static final AntPathMatcher MATCHER = new AntPathMatcher();

    /** method + path 的解析结果缓存，避免每个请求都遍历规则表 */
    private static final Map<String, int[]> CACHE = new ConcurrentHashMap<>();

    private static final List<Rule> RULES = new ArrayList<>();

    static {
        // ==================== 公开接口（网关 WHITELIST 同步维护） ====================
        rule("POST", "/user/login", PUBLIC);
        rule("POST", "/user/logout", PUBLIC); // 幂等注销：无 token 时也应返回成功
        rule("POST", "/user/send-code", PUBLIC);
        rule("POST", "/user/register", PUBLIC);
        rule("POST", "/user/mobile-login", PUBLIC);
        rule("POST", "/user/app-login", PUBLIC);
        rule("POST", "/user/set-password", PUBLIC);
        rule("POST", "/provider/register", PUBLIC);
        // Spring Boot 错误转发端点：拦截它会掩盖真实错误
        rule("*", "/error", PUBLIC);

        // ==================== 用户 / 社区 / 家属绑定 ====================
        rule("POST", "/user/avatar/upload", ANY);          // 内部再按角色校验可代谁设置
        rule("POST", "/user/serviceImage/upload", PROVIDER_ADMIN);
        rule("POST", "/user/noticeImage/upload", PROVIDER_ADMIN);  // 公告封面图：与公告发布权限一致
        rule("GET", "/user/list", ADMIN);                  // 管理端「用户管理 / 社区管理」
        rule("GET", "/user/{id}", ANY);                    // 服务层校验只能看自己
        rule("POST", "/user/save", ADMIN);
        rule("PUT", "/user/update", ANY);                  // 服务层校验只能改自己
        rule("DELETE", "/user/{id}", ADMIN);
        rule("PUT", "/user/updateCommunity", RESIDENT);    // 服务层校验只能改自己
        rule("PUT", "/user/address", RESIDENT_ADMIN);       // 保存详细地址：老人/家属/平台运营（服务层再校验归属）

        rule("GET", "/user/community/list", PUBLIC);   // 小区列表：登录前就要用（注册选小区、社区页）；无敏感信息
        rule("POST", "/user/community/userAdd", RESIDENT); // 用户自助添加小区
        rule("POST", "/user/community/save", ADMIN);
        rule("PUT", "/user/community/update", ADMIN);
        rule("DELETE", "/user/community/{id}", ADMIN);

        rule("POST", "/user/familyBind/bindRegister", RESIDENT); // 老人给自己绑家属
        rule("GET", "/user/familyBind/list", RESIDENT);          // 服务层按归属过滤
        rule("GET", "/user/familyBind/{id}", RESIDENT);
        rule("POST", "/user/familyBind/save", ADMIN);            // 客户端不得直接插入绑定关系
        rule("PUT", "/user/familyBind/update", RESIDENT);
        rule("DELETE", "/user/familyBind/{id}", RESIDENT);

        // ==================== 服务商 / 员工 ====================
        rule("GET", "/provider/list", ANY);
        rule("GET", "/provider/listByStatus/{status}", ADMIN);   // 管理端审核列表
        rule("GET", "/provider/communityContact", RESIDENT);     // 小程序 SOS 呼叫社区
        rule("GET", "/provider/serviceArea", PROVIDER_ADMIN);
        rule("PUT", "/provider/serviceArea", PROVIDER_ADMIN);    // 服务层校验机构归属
        rule("GET", "/provider/{id}", ANY);
        rule("POST", "/provider/save", ADMIN);
        rule("PUT", "/provider/update", PROVIDER_ADMIN);
        rule("DELETE", "/provider/{id}", ADMIN);
        rule("PUT", "/provider/audit/{id}", ADMIN);

        rule("GET", "/provider/providerStaff/list", ADMIN);
        rule("GET", "/provider/providerStaff/listByProvider/{providerId}", PROVIDER_ADMIN);
        rule("GET", "/provider/providerStaff/listByCommunity/{communityId}", ANY);
        rule("GET", "/provider/providerStaff/{id}", PROVIDER_ADMIN);
        rule("POST", "/provider/providerStaff/save", PROVIDER_ADMIN);
        rule("PUT", "/provider/providerStaff/update", PROVIDER_ADMIN);
        rule("DELETE", "/provider/providerStaff/{id}", PROVIDER_ADMIN);

        // ==================== 服务分类 / 服务项 / 服务商定价 ====================
        rule("GET", "/service/serviceCategory/list", ANY);
        rule("GET", "/service/serviceCategory/{id}", ANY);
        rule("POST", "/service/serviceCategory/save", ADMIN);
        rule("PUT", "/service/serviceCategory/update", ADMIN);
        rule("DELETE", "/service/serviceCategory/{id}", ADMIN);

        rule("GET", "/service/serviceItem/list", ANY);
        rule("GET", "/service/serviceItem/{id}", ANY);
        rule("POST", "/service/serviceItem/save", PROVIDER_ADMIN);
        rule("PUT", "/service/serviceItem/update", PROVIDER_ADMIN);
        rule("DELETE", "/service/serviceItem/{id}", PROVIDER_ADMIN);

        rule("GET", "/service/providerService/list", ANY);            // 小程序：已上架服务
        rule("GET", "/service/providerService/listByProvider/{providerId}", PROVIDER_ADMIN);
        rule("GET", "/service/providerService/listByStatus/{status}", ADMIN); // 管理端上架审核
        rule("PUT", "/service/providerService/toggleStatus/{id}", PROVIDER_ADMIN);
        rule("PUT", "/service/providerService/audit/{id}", ADMIN);
        rule("GET", "/service/providerService/{id}", ANY);
        rule("POST", "/service/providerService/save", PROVIDER_ADMIN);
        rule("PUT", "/service/providerService/update", PROVIDER_ADMIN);
        rule("DELETE", "/service/providerService/{id}", PROVIDER_ADMIN);

        // ==================== 健康档案 / 紧急联系人 / 紧急事件 ====================
        rule("GET", "/health/healthRecord/list", RESIDENT_ADMIN); // 服务层再按归属过滤
        rule("GET", "/health/healthRecord/{id}", RESIDENT_ADMIN);
        rule("POST", "/health/healthRecord/save", RESIDENT_ADMIN);
        rule("PUT", "/health/healthRecord/update", RESIDENT_ADMIN);
        rule("DELETE", "/health/healthRecord/{id}", RESIDENT_ADMIN);

        rule("GET", "/health/emergencyContact/list", RESIDENT_ADMIN);
        rule("POST", "/health/emergencyContact/save", RESIDENT_ADMIN);
        rule("PUT", "/health/emergencyContact/update", RESIDENT_ADMIN);
        rule("DELETE", "/health/emergencyContact/{id}", RESIDENT_ADMIN);

        rule("GET", "/health/emergencyEvent/list", ANY);
        rule("GET", "/health/emergencyEvent/{id}", ANY);
        rule("POST", "/health/emergencyEvent/save", RESIDENT_ADMIN); // SOS 一键呼叫
        rule("PUT", "/health/emergencyEvent/update", PROVIDER_ADMIN); // 社区/服务商处置
        rule("DELETE", "/health/emergencyEvent/{id}", ADMIN);

        // ==================== 工单 ====================
        rule("GET", "/order/workOrder/list", ANY);            // 服务层按身份过滤
        rule("GET", "/order/workOrder/listByCommunity/{communityId}", PROVIDER_ADMIN);
        rule("GET", "/order/workOrder/listByProvider/{providerId}", PROVIDER_ADMIN);
        rule("GET", "/order/workOrder/{id}", ANY);
        rule("POST", "/order/workOrder/save", ADMIN);         // 客户端不得直插整行
        rule("PUT", "/order/workOrder/update", ADMIN);
        rule("DELETE", "/order/workOrder/{id}", ADMIN);
        rule("POST", "/order/workOrder/dispatch/{orderId}", PROVIDER_ADMIN);
        rule("POST", "/order/workOrder/assignProvider/{orderId}", ADMIN);
        rule("POST", "/order/workOrder/cancel/{orderId}", RESIDENT_ADMIN);
        rule("POST", "/order/workOrder/createOrder", RESIDENT_ADMIN);
        rule("POST", "/order/workOrder/start/{orderId}", PROVIDER_ADMIN);
        rule("POST", "/order/workOrder/complete/{orderId}", PROVIDER_ADMIN);

        rule("GET", "/order/workOrderLog/list", PROVIDER_ADMIN);
        rule("GET", "/order/workOrderLog/{id}", PROVIDER_ADMIN);
        rule("POST", "/order/workOrderLog/save", ADMIN);
        rule("PUT", "/order/workOrderLog/update", ADMIN);
        rule("DELETE", "/order/workOrderLog/{id}", ADMIN);

        // ==================== 评价 ====================
        rule("GET", "/evaluation/list", ADMIN);              // 管理端评价管理
        rule("GET", "/evaluation/listByOrder", ANY);
        rule("GET", "/evaluation/listByProvider", ANY);
        rule("GET", "/evaluation/mine", PROVIDER_ADMIN);   // 服务商看自己收到的评价（服务层按登录用户反查 providerId）
        rule("GET", "/evaluation/{id}", ANY);
        rule("POST", "/evaluation/save", RESIDENT_ADMIN);    // 服务层校验工单归属
        rule("PUT", "/evaluation/update", RESIDENT_ADMIN);
        rule("DELETE", "/evaluation/{id}", ADMIN);           // 差评不可被服务商/对家删除

        // ==================== 公告 / 通知 / 系统配置 ====================
        rule("GET", "/notice/announcement/list", ADMIN);
        rule("GET", "/notice/announcement/listPublished", ANY);
        rule("GET", "/notice/announcement/listMine", PROVIDER_ADMIN);
        rule("GET", "/notice/announcement/{id}", ANY);
        rule("POST", "/notice/announcement/save", PROVIDER_ADMIN);
        rule("PUT", "/notice/announcement/audit/{id}", ADMIN);
        rule("PUT", "/notice/announcement/update/{id}", ADMIN);  // 编辑已发布公告：仅平台运营（服务层再校验 status=1）
        rule("DELETE", "/notice/announcement/{id}", PROVIDER_ADMIN);

        // 通知表目前是预留功能（前端零调用、0 行数据），统一收口到平台运营
        rule("GET", "/notice/notification/list", ADMIN);
        rule("GET", "/notice/notification/{id}", ADMIN);
        rule("POST", "/notice/notification/save", ADMIN);
        rule("PUT", "/notice/notification/update", ADMIN);
        rule("DELETE", "/notice/notification/{id}", ADMIN);

        rule("GET", "/notice/systemConfig/list", ADMIN);
        rule("GET", "/notice/systemConfig/{id}", ADMIN);
        rule("POST", "/notice/systemConfig/save", ADMIN);
        rule("PUT", "/notice/systemConfig/update", ADMIN);
        rule("DELETE", "/notice/systemConfig/{id}", ADMIN);
    }

    private ApiSecurityPolicy() {
    }

    private static void rule(String method, String pattern, int[] roles) {
        RULES.add(new Rule(method, pattern, roles));
    }

    /**
     * 解析接口允许的角色。
     *
     * @param method HTTP 方法（GET/POST/...）
     * @param path   服务内路径（不含网关 /api 前缀）
     * @return 允许的角色数组；<b>空数组表示公开</b>；<b>null 表示未登记，应拒绝</b>
     */
    public static int[] resolve(String method, String path) {
        if (method == null || path == null) {
            return null;
        }
        String key = method + " " + path;
        int[] cached = CACHE.get(key);
        if (cached != null) {
            return cached;
        }
        int[] resolved = null;
        for (Rule r : RULES) {
            if (r.matches(method, path)) {
                resolved = r.roles;
                break;
            }
        }
        // 只缓存命中结果：未登记的路径不值得缓存（数量有限且开发期会频繁变动）
        if (resolved != null) {
            CACHE.put(key, resolved);
        }
        return resolved;
    }

    /** 是否已在策略表中登记（供启动自检使用） */
    public static boolean isDeclared(String method, String path) {
        for (Rule r : RULES) {
            if (r.matches(method, path)) {
                return true;
            }
        }
        return false;
    }

    /** 规则数量（自检日志用） */
    public static int ruleCount() {
        return RULES.size();
    }

    private static final class Rule {

        private final String method;
        private final String pattern;
        private final int[] roles;

        private Rule(String method, String pattern, int[] roles) {
            this.method = method;
            this.pattern = pattern;
            this.roles = roles;
        }

        private boolean matches(String reqMethod, String path) {
            if (!"*".equals(method) && !method.equalsIgnoreCase(reqMethod)) {
                return false;
            }
            return MATCHER.match(pattern, path);
        }
    }
}
