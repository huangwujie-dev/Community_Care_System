package com.care.user.service.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.care.common.BusinessException;
import com.care.common.PasswordCodec;
import com.care.common.TokenUtils;
import com.care.common.security.Roles;
import com.care.user.service.dto.LoginRequest;
import com.care.user.service.dto.LoginResponse;
import com.care.user.service.dto.MobileLoginRequest;
import com.care.user.service.dto.RegisterRequest;
import com.care.user.service.dto.SetPasswordRequest;
import com.care.user.service.entity.Community;
import com.care.user.service.entity.User;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

/**
 * 认证服务：PC 登录 / 小程序登录 / 注册 / 重置密码 / 注销。
 *
 * <p>从原 {@code UserService}（452 行的 God class）里独立出来的第二块职责。
 * 用户资料 CRUD 留在 {@link UserService}，验证码相关留在 {@link SmsCodeService}。</p>
 */
@Slf4j
@Service
public class AuthService {

    @Autowired
    private UserService userService;

    @Autowired
    private SmsCodeService smsCodeService;

    @Autowired
    private CommunityService communityService;

    @Autowired
    private StringRedisTemplate redisTemplate;

    /**
     * PC 端登录验证（仅平台管理员 9 / 服务商管理员 3）
     */
    public LoginResponse login(LoginRequest request) {
        if (request.getPassword() == null || request.getPassword().isEmpty()) {
            throw new BusinessException("请输入密码");
        }
        User user = findByPhone(request.getPhone());
        // 账号不存在与密码错误统一提示，防手机号枚举
        if (user == null) {
            throw new BusinessException("手机号或密码错误");
        }
        Integer role = user.getRole();
        if (role == null || (role != Roles.ADMIN && role != Roles.PROVIDER)) {
            throw new BusinessException("无权访问管理后台");
        }
        if (user.getStatus() != null && user.getStatus() == 0) {
            throw new BusinessException("账号已被禁用");
        }
        if (!PasswordCodec.matches(request.getPassword(), user.getPasswordHash())) {
            throw new BusinessException("手机号或密码错误");
        }
        upgradePasswordIfNeeded(user, request.getPassword());

        String token = TokenUtils.generateToken(redisTemplate, user.getId(), role, user.getRealName());

        LoginResponse resp = new LoginResponse();
        resp.setId(user.getId());
        resp.setPhone(user.getPhone());
        resp.setRealName(user.getRealName());
        resp.setAvatar(user.getAvatar());
        resp.setRole(role);
        resp.setRoleName(role == Roles.ADMIN ? "平台管理员" : "服务商管理员");
        resp.setOrgName(role == Roles.PROVIDER ? user.getRealName() : null);
        resp.setProviderId(user.getProviderId());
        resp.setToken(token);
        return resp;
    }

    /**
     * 退出登录：从 Redis 删除 token
     *
     * @param authorizationHeader 完整的 Authorization 头（形如 "Bearer xxx"）
     */
    public void logout(String authorizationHeader) {
        if (authorizationHeader == null || authorizationHeader.isEmpty()) {
            return;
        }
        String token = authorizationHeader.startsWith("Bearer ")
                ? authorizationHeader.substring(7)
                : authorizationHeader;
        TokenUtils.removeToken(redisTemplate, token);
    }

    /**
     * 小程序端注册（老人/家属）
     */
    public User register(RegisterRequest request) {
        smsCodeService.validateCode(request.getPhone(), request.getCode());

        Integer role = request.getRole();
        if (role == null || (role != Roles.ELDERLY && role != Roles.FAMILY)) {
            throw new BusinessException("身份只能为老人或家属");
        }
        if (findByPhone(request.getPhone()) != null) {
            throw new BusinessException("该手机号已注册");
        }

        User user = new User();
        user.setPhone(request.getPhone());
        user.setRealName(request.getRealName());
        user.setIdCard(request.getIdCard());
        user.setRole(role);
        user.setStatus(1); // 正常
        // 密码可选：设置后即可用「密码登录」，未设置则只能用验证码登录
        if (request.getPassword() != null && !request.getPassword().isEmpty()) {
            validatePassword(request.getPassword());
            user.setPasswordHash(PasswordCodec.encode(request.getPassword()));
        } else {
            user.setPasswordHash("");
        }
        userService.save(user);

        // 注册成功后作废验证码（一次性使用）
        smsCodeService.consumeCode(request.getPhone());
        return user;
    }

    /**
     * 小程序端手机号 + 密码登录（老人/家属）
     */
    public LoginResponse appLogin(LoginRequest request) {
        if (request.getPhone() == null || request.getPhone().isEmpty()) {
            throw new BusinessException("手机号不能为空");
        }
        if (request.getPassword() == null || request.getPassword().isEmpty()) {
            throw new BusinessException("密码不能为空");
        }
        User user = findByPhone(request.getPhone());
        if (user == null) {
            throw new BusinessException("手机号或密码错误");
        }
        if (user.getStatus() != null && user.getStatus() == 0) {
            throw new BusinessException("账号已被禁用");
        }
        // 从未设置过密码的账号（仅用验证码注册）给出明确引导
        String saved = user.getPasswordHash();
        if (saved == null || saved.isEmpty()) {
            throw new BusinessException("该账号未设置密码，请使用验证码登录或重置密码");
        }
        if (!PasswordCodec.matches(request.getPassword(), saved)) {
            throw new BusinessException("手机号或密码错误");
        }
        upgradePasswordIfNeeded(user, request.getPassword());

        Integer role = user.getRole();
        if (role == null || (role != Roles.ELDERLY && role != Roles.FAMILY)) {
            throw new BusinessException("该账号无权登录小程序端");
        }
        return buildAppLoginResponse(user, role);
    }

    /**
     * 小程序端手机号 + 验证码登录
     */
    public LoginResponse mobileLogin(MobileLoginRequest request) {
        smsCodeService.validateCode(request.getPhone(), request.getCode());

        User user = findByPhone(request.getPhone());
        if (user == null) {
            throw new BusinessException("账号不存在，请先注册");
        }
        if (user.getStatus() != null && user.getStatus() == 0) {
            throw new BusinessException("账号已被禁用");
        }
        Integer role = user.getRole();
        if (role == null || (role != Roles.ELDERLY && role != Roles.FAMILY)) {
            throw new BusinessException("无权登录小程序端");
        }
        smsCodeService.consumeCode(request.getPhone());
        return buildAppLoginResponse(user, role);
    }

    /**
     * 小程序端设置/重置密码（凭手机号验证码校验身份）
     */
    public void setPassword(SetPasswordRequest request) {
        smsCodeService.validateCode(request.getPhone(), request.getCode());
        validatePassword(request.getPassword());

        User user = findByPhone(request.getPhone());
        if (user == null) {
            throw new BusinessException("账号不存在，请先注册");
        }
        Integer role = user.getRole();
        if (role == null || (role != Roles.ELDERLY && role != Roles.FAMILY)) {
            throw new BusinessException("该账号无权登录小程序端");
        }
        user.setPasswordHash(PasswordCodec.encode(request.getPassword()));
        userService.updateById(user);
        smsCodeService.consumeCode(request.getPhone());
    }

    /**
     * 密码格式校验：6-20 位
     */
    private void validatePassword(String password) {
        if (password == null || password.length() < 6 || password.length() > 20) {
            throw new BusinessException("密码长度需为 6-20 位");
        }
    }

    private User findByPhone(String phone) {
        LambdaQueryWrapper<User> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(User::getPhone, phone);
        return userService.getOne(wrapper);
    }

    /**
     * 历史明文密码透明升级：登录成功且存量值仍是明文时，重新哈希落库
     */
    private void upgradePasswordIfNeeded(User user, String rawPassword) {
        if (!PasswordCodec.isHashed(user.getPasswordHash())) {
            user.setPasswordHash(PasswordCodec.encode(rawPassword));
            userService.updateById(user);
        }
    }

    /**
     * 构建小程序端登录响应（老人/家属）
     */
    private LoginResponse buildAppLoginResponse(User user, Integer role) {
        String token = TokenUtils.generateToken(redisTemplate, user.getId(), role, user.getRealName());

        LoginResponse resp = new LoginResponse();
        resp.setId(user.getId());
        resp.setPhone(user.getPhone());
        resp.setRealName(user.getRealName());
        resp.setAvatar(user.getAvatar());
        resp.setRole(role);
        resp.setRoleName(role == Roles.ELDERLY ? "老人" : "家属");
        resp.setProviderId(user.getProviderId());
        resp.setToken(token);

        // 我的地址（所属小区）：登录即带回，小程序端无需重新选择
        if (user.getCommunityId() != null) {
            resp.setCommunityId(user.getCommunityId());
            Community community = communityService.getById(user.getCommunityId());
            if (community != null) {
                resp.setCommunityName(community.getName());
            }
        }
        return resp;
    }
}
