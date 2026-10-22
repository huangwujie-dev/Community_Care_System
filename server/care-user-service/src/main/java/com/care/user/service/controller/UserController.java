package com.care.user.service.controller;

import com.care.common.R;
import com.care.common.security.RequireRole;
import com.care.common.security.Roles;
import com.care.user.service.dto.LoginRequest;
import com.care.user.service.dto.LoginResponse;
import com.care.user.service.dto.MobileLoginRequest;
import com.care.user.service.dto.RegisterRequest;
import com.care.user.service.dto.SetPasswordRequest;
import com.care.user.service.entity.User;
import com.care.user.service.service.UserService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 用户表 控制器
 */
@RestController
@RequestMapping("/user")
public class UserController {

    @Autowired
    private UserService userService;

    /**
     * 登录
     */
    @PostMapping("/login")
    public R<LoginResponse> login(@RequestBody LoginRequest request) {
        try {
            LoginResponse resp = userService.login(request);
            return R.ok(resp);
        } catch (RuntimeException e) {
            return R.error(401, e.getMessage());
        }
    }

    /**
     * 退出登录
     */
    @PostMapping("/logout")
    public R<Void> logout(@RequestHeader(value = "Authorization", required = false) String token) {
        userService.logout(token);
        return R.ok();
    }

    // ==================== 小程序端接口 ====================

    /**
     * 发送短信验证码。
     * 验证码不通过响应返回（演示环境输出在服务端控制台，见 MockSmsSender）。
     */
    @PostMapping("/send-code")
    public R<String> sendCode(@RequestParam("phone") String phone) {
        try {
            userService.sendCode(phone);
            return R.ok("验证码已发送");
        } catch (RuntimeException e) {
            return R.error(400, e.getMessage());
        }
    }

    /**
     * 注册
     */
    @PostMapping("/register")
    public R<User> register(@RequestBody RegisterRequest request) {
        try {
            User user = userService.register(request);
            return R.ok(user);
        } catch (RuntimeException e) {
            return R.error(400, e.getMessage());
        }
    }

    /**
     * 小程序端登录（手机号 + 验证码）
     */
    @PostMapping("/mobile-login")
    public R<LoginResponse> mobileLogin(@RequestBody MobileLoginRequest request) {
        try {
            LoginResponse resp = userService.mobileLogin(request);
            return R.ok(resp);
        } catch (RuntimeException e) {
            return R.error(401, e.getMessage());
        }
    }

    /**
     * 小程序端登录（手机号 + 密码），老人与家属均可用
     */
    @PostMapping("/app-login")
    public R<LoginResponse> appLogin(@RequestBody LoginRequest request) {
        try {
            LoginResponse resp = userService.appLogin(request);
            return R.ok(resp);
        } catch (RuntimeException e) {
            return R.error(401, e.getMessage());
        }
    }

    /**
     * 小程序端设置/重置密码（手机号 + 验证码 + 新密码）
     */
    @PostMapping("/set-password")
    public R<Void> setPassword(@RequestBody SetPasswordRequest request) {
        try {
            userService.setPassword(request);
            return R.ok();
        } catch (RuntimeException e) {
            return R.error(400, e.getMessage());
        }
    }

    /**
     * 查询列表（管理端：平台 9 / 服务商 3）
     */
    @RequireRole({Roles.ADMIN, Roles.PROVIDER})
    @GetMapping("/list")
    public R<List<User>> list() {
        return R.ok(userService.list());
    }

    /**
     * 根据 ID 查询详情
     */
    @GetMapping("/{id}")
    public R<User> detail(@PathVariable Long id) {
        return R.ok(userService.getDetailById(id));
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
                return R.error(401, "未登录或登录已过期");
            }
            record.setRole(null);          // MyBatis-Plus 默认策略下 null 字段不参与更新
            record.setStatus(null);
            record.setPasswordHash(null);
            record.setProviderId(null);
            record.setId(currentUserId);   // 非管理员只能修改自己的资料
        } else if (record.getId() == null) {
            // 管理员也必须带 id：否则 saveOrUpdate 会退化成 INSERT，凭空多出一条用户记录
            return R.error(400, "缺少用户ID");
        }
        // 更新 0 行（用户不存在）必须显式报错：返回 data=false 会被前端当成成功，
        // 表现就是「页面提示昵称已更新，数据库却没变化」
        if (!userService.updateRecord(record)) {
            return R.error(400, "用户不存在，资料未更新");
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
     * 更新用户社区
     */
    @PutMapping("/updateCommunity")
    public R<Boolean> updateCommunity(@RequestParam Long userId, @RequestParam Integer communityId) {
        User user = userService.getById(userId);
        if (user == null) return R.error("用户不存在");
        user.setCommunityId(communityId);
        return R.ok(userService.updateById(user));
    }
}
