package com.care.user.service.controller;

import com.care.common.R;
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
     * 发送短信验证码
     */
    @PostMapping("/send-code")
    public R<String> sendCode(@RequestParam("phone") String phone) {
        try {
            String code = userService.sendCode(phone);
            return R.ok(code);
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
     * 查询列表
     */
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
     * 新增
     */
    @PostMapping("/save")
    public R<Boolean> save(@RequestBody User record) {
        return R.ok(userService.saveOrUpdateRecord(record));
    }

    /**
     * 更新
     */
    @PutMapping("/update")
    public R<Boolean> update(@RequestBody User record) {
        return R.ok(userService.saveOrUpdateRecord(record));
    }

    /**
     * 根据 ID 删除
     */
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
