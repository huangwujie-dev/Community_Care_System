package com.care.user.service.controller;

import com.care.common.BusinessException;
import com.care.common.R;
import com.care.common.security.RequireRole;
import com.care.common.security.Roles;
import com.care.user.service.dto.LoginRequest;
import com.care.user.service.dto.LoginResponse;
import com.care.user.service.dto.MobileLoginRequest;
import com.care.user.service.dto.RegisterRequest;
import com.care.user.service.dto.SetPasswordRequest;
import com.care.user.service.entity.User;
import com.care.user.service.service.AuthService;
import com.care.user.service.service.SmsCodeService;
import com.care.user.service.service.UserService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 用户表 控制器
 *
 * <p>业务校验失败一律抛 {@link BusinessException}，由 GlobalExceptionHandler
 * 统一转成 code=400，不再每个方法手写 try/catch。</p>
 */
@RestController
@RequestMapping("/user")
public class UserController {

    @Autowired
    private UserService userService;

    @Autowired
    private AuthService authService;

    @Autowired
    private SmsCodeService smsCodeService;

    /**
     * 登录（PC 管理后台：平台运营 / 服务商）
     */
    @PostMapping("/login")
    public R<LoginResponse> login(@RequestBody LoginRequest request) {
        return R.ok(authService.login(request));
    }

    /**
     * 退出登录
     */
    @PostMapping("/logout")
    public R<Void> logout(@RequestHeader(value = "Authorization", required = false) String authorization) {
        authService.logout(authorization);
        return R.ok();
    }

    // ==================== 小程序端接口 ====================

    /**
     * 发送短信验证码。
     * 验证码不通过响应返回（演示环境输出在服务端控制台，见 MockSmsSender）。
     */
    @PostMapping("/send-code")
    public R<String> sendCode(@RequestParam("phone") String phone) {
        smsCodeService.sendCode(phone);
        return R.ok("验证码已发送");
    }

    /**
     * 注册
     */
    @PostMapping("/register")
    public R<User> register(@RequestBody RegisterRequest request) {
        return R.ok(authService.register(request));
    }

    /**
     * 小程序端登录（手机号 + 验证码）
     */
    @PostMapping("/mobile-login")
    public R<LoginResponse> mobileLogin(@RequestBody MobileLoginRequest request) {
        return R.ok(authService.mobileLogin(request));
    }

    /**
     * 小程序端登录（手机号 + 密码），老人与家属均可用
     */
    @PostMapping("/app-login")
    public R<LoginResponse> appLogin(@RequestBody LoginRequest request) {
        return R.ok(authService.appLogin(request));
    }

    /**
     * 小程序端设置/重置密码（手机号 + 验证码 + 新密码）
     */
    @PostMapping("/set-password")
    public R<Void> setPassword(@RequestBody SetPasswordRequest request) {
        authService.setPassword(request);
        return R.ok();
    }

    /**
     * 查询列表（仅平台运营）
     *
     * <p>不传分页参数返回数组（最多 500 条，兼容旧前端）；传 pageNum/pageSize 返回分页对象。
     * role 可选：1 老人 / 2 家属 / 3 服务商 / 9 平台，不传即全部。</p>
     */
    @RequireRole({Roles.ADMIN})
    @GetMapping("/list")
    public R<?> list(@RequestParam(required = false) Long pageNum,
                     @RequestParam(required = false) Integer pageSize,
                     @RequestParam(required = false) Integer role) {
        return R.ok(userService.listPage(pageNum, pageSize, role));
    }

    /**
     * 根据 ID 查询详情（本人 / 亲属绑定对端 / 平台运营）
     */
    @GetMapping("/{id}")
    public R<User> detail(@PathVariable Long id,
                           @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                           @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(userService.getProfile(id, currentUser, currentRole));
    }

    /**
     * 新增（仅平台管理员）
     */
    @RequireRole({Roles.ADMIN})
    @PostMapping("/save")
    public R<Boolean> save(@RequestBody User record) {
        return R.ok(userService.saveOrUpdateRecord(record));
    }

    /**
     * 更新。
     * 小程序「我的-编辑资料」(老人/家属) 与 PC 管理端共用此接口：
     * 非平台管理员调用时强制忽略角色/状态/密码/归属服务商等特权字段，
     * 防止普通用户把自己提权为管理员。
     */
    @PutMapping("/update")
    public R<Boolean> update(@RequestBody User record,
                             @RequestHeader(value = "X-User-Role", required = false) Integer role,
                             @RequestHeader(value = "X-User-Id", required = false) Long currentUserId) {
        // 非管理员：身份一律以网关注入的 X-User-Id 为准，只能改自己的资料
        if (role == null || role != Roles.ADMIN) {
            if (currentUserId == null) {
                throw new BusinessException("未登录或登录已过期");
            }
            record.setRole(null);          // MyBatis-Plus 默认策略下 null 字段不参与更新
            record.setStatus(null);
            record.setPasswordHash(null);
            record.setProviderId(null);
            record.setId(currentUserId);   // 非管理员只能修改自己的资料
        } else if (record.getId() == null) {
            // 管理员也必须带 id：否则 saveOrUpdate 会退化成 INSERT，凭空多出一条用户记录
            throw new BusinessException("缺少用户ID");
        }
        // 更新 0 行（用户不存在）必须显式报错：返回 data=false 会被前端当成成功，
        // 表现就是「页面提示昵称已更新，数据库却没变化」
        if (!userService.updateRecord(record)) {
            throw new BusinessException("用户不存在，资料未更新");
        }
        return R.ok(true);
    }

    /**
     * 根据 ID 删除（仅平台管理员）
     */
    @RequireRole({Roles.ADMIN})
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Long id) {
        return R.ok(userService.removeRecordById(id));
    }

    /**
     * 更新用户所属社区（本人 / 平台运营）
     */
    @PutMapping("/updateCommunity")
    public R<Boolean> updateCommunity(@RequestParam Long userId,
                                       @RequestParam Integer communityId,
                                       @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                                       @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(userService.updateCommunity(userId, communityId, currentUser, currentRole));
    }

    /**
     * 保存「详细地址」（楼栋单元门牌）
     *
     * <p>小程序「我的地址」页保存；预约服务时默认带出并写入工单 address。
     * 请求体：{@code {"address": "3栋2单元501", "userId": 5}}，userId 省略即改自己；
     * 家属可传已绑定老人的 id（家人地址）。</p>
     *
     * <p>用 JSON body 而不是 query 参数：地址带中文，query 传参依赖 URL 编码，
     * 一旦漏编码就会 400。</p>
     */
    @PutMapping("/address")
    public R<Boolean> updateAddress(@RequestBody(required = false) java.util.Map<String, Object> body,
                                    @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                                    @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        String address = body == null || body.get("address") == null
                ? null : String.valueOf(body.get("address"));
        Long userId = null;
        Object rawId = body == null ? null : body.get("userId");
        if (rawId != null && !"".equals(String.valueOf(rawId))) {
            try {
                userId = Long.valueOf(String.valueOf(rawId));
            } catch (NumberFormatException e) {
                throw new BusinessException("用户ID格式不正确");
            }
        }
        return R.ok(userService.updateAddress(address, userId, currentUser, currentRole));
    }
}
