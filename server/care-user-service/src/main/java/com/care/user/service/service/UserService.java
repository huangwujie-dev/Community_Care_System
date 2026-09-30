package com.care.user.service.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.common.TokenUtils;
import com.care.user.service.dto.LoginRequest;
import com.care.user.service.dto.LoginResponse;
import com.care.user.service.dto.MobileLoginRequest;
import com.care.user.service.dto.RegisterRequest;
import com.care.user.service.dto.SetPasswordRequest;
import com.care.user.service.entity.Community;
import com.care.user.service.entity.User;
import com.care.user.service.mapper.UserMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.util.Random;
import java.util.concurrent.TimeUnit;

/**
 * 用户表 业务服务层
 */
@Slf4j
@Service
public class UserService extends ServiceImpl<UserMapper, User> {

    @Autowired
    private StringRedisTemplate redisTemplate;

    @Autowired
    private com.care.user.service.service.CommunityService communityService;

    /**
     * 根据 ID 查询详情
     */
    public User getDetailById(Long id) {
        return this.getById(id);
    }

    /**
     * 新增或更新记录
     */
    public boolean saveOrUpdateRecord(User record) {
        return this.saveOrUpdate(record);
    }

    /**
     * 根据 ID 删除记录
     */
    public boolean removeRecordById(Long id) {
        return this.removeById(id);
    }

    /**
     * 登录验证
     *
     * @param request 登录请求（phone + password）
     * @return 登录响应数据，含角色信息和 token
     */
    public LoginResponse login(LoginRequest request) {
        // 1. 根据手机号查询用户
        LambdaQueryWrapper<User> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(User::getPhone, request.getPhone());
        User user = this.getOne(wrapper);

        if (user == null) {
            throw new RuntimeException("账号不存在");
        }

        // 2. 校验状态
        if (user.getStatus() != null && user.getStatus() == 0) {
            throw new RuntimeException("账号已被禁用");
        }

        // 3. 校验密码（明文比对，生产环境应使用 BCrypt）
        if (!request.getPassword().equals(user.getPasswordHash())) {
            throw new RuntimeException("密码错误");
        }

        // 4. 校验角色：仅允许平台管理员(9)和服务商管理员(3)登录 PC 端
        Integer role = user.getRole();
        if (role == null || (role != 9 && role != 3)) {
            throw new RuntimeException("无权访问管理后台");
        }

        // 5. 生成 token 并存入 Redis
        String token = TokenUtils.generateToken(redisTemplate, user.getId(), role, user.getRealName());

        // 6. 构建响应
        LoginResponse resp = new LoginResponse();
        resp.setId(user.getId());
        resp.setPhone(user.getPhone());
        resp.setRealName(user.getRealName());
        resp.setAvatar(user.getAvatar());
        resp.setRole(role);
        resp.setRoleName(role == 9 ? "平台管理员" : "服务商管理员");
        resp.setOrgName(role == 3 ? user.getRealName() : null);
        resp.setProviderId(user.getProviderId());
        resp.setToken(token);

        return resp;
    }

    /**
     * 退出登录：从 Redis 删除 token
     *
     * @param token 登录令牌
     */
    public void logout(String token) {
        TokenUtils.removeToken(redisTemplate, token);
    }

    // ==================== 小程序端接口 ====================

    /** 验证码 Redis key 前缀 */
    private static final String SMS_CODE_PREFIX = "sms:code:";

    /** 验证码有效期：5 分钟 */
    private static final long SMS_CODE_EXPIRE_MINUTES = 5;

    /**
     * 发送短信验证码（模拟，实际应调用短信服务商）
     *
     * @param phone 手机号
     * @return 生成的验证码（仅开发环境返回，生产环境不应返回）
     */
    public String sendCode(String phone) {
        // 生成 6 位随机验证码
        String code = String.format("%06d", new Random().nextInt(1000000));
        String key = SMS_CODE_PREFIX + phone;
        redisTemplate.opsForValue().set(key, code, SMS_CODE_EXPIRE_MINUTES, TimeUnit.MINUTES);
        log.info("向手机号 {} 发送验证码: {}", phone, code);
        return code;
    }

    /**
     * 小程序端注册
     *
     * @param request 注册请求
     * @return 注册后的用户信息
     */
    public User register(RegisterRequest request) {
        // 1. 校验验证码
        validateCode(request.getPhone(), request.getCode());

        // 2. 校验角色
        Integer role = request.getRole();
        if (role == null || (role != 1 && role != 2)) {
            throw new RuntimeException("身份只能为老人或家属");
        }

        // 3. 校验手机号是否已注册
        LambdaQueryWrapper<User> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(User::getPhone, request.getPhone());
        if (this.count(wrapper) > 0) {
            throw new RuntimeException("该手机号已注册");
        }

        // 4. 创建用户
        User user = new User();
        user.setPhone(request.getPhone());
        user.setRealName(request.getRealName());
        user.setIdCard(request.getIdCard());
        user.setRole(role);
        user.setStatus(1); // 正常
        // 密码可选：设置后即可用「密码登录」，未设置则只能用验证码登录
        if (request.getPassword() != null && !request.getPassword().isEmpty()) {
            validatePassword(request.getPassword());
            user.setPasswordHash(request.getPassword());
        } else {
            user.setPasswordHash("");
        }
        this.save(user);

        // 5. 注册成功后删除验证码
        redisTemplate.delete(SMS_CODE_PREFIX + request.getPhone());

        return user;
    }

    /**
     * 小程序端手机号 + 密码登录（老人/家属）
     *
     * @param request 登录请求
     * @return 登录响应
     */
    public LoginResponse appLogin(LoginRequest request) {
        if (request.getPhone() == null || request.getPhone().isEmpty()) {
            throw new RuntimeException("手机号不能为空");
        }
        if (request.getPassword() == null || request.getPassword().isEmpty()) {
            throw new RuntimeException("密码不能为空");
        }

        LambdaQueryWrapper<User> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(User::getPhone, request.getPhone());
        User user = this.getOne(wrapper);

        if (user == null) {
            throw new RuntimeException("账号不存在，请先注册");
        }
        if (user.getStatus() != null && user.getStatus() == 0) {
            throw new RuntimeException("账号已被禁用");
        }

        // 从未设置过密码的账号（仅用验证码注册）给出明确引导
        String saved = user.getPasswordHash();
        if (saved == null || saved.isEmpty()) {
            throw new RuntimeException("该账号未设置密码，请使用验证码登录或重置密码");
        }
        if (!request.getPassword().equals(saved)) {
            throw new RuntimeException("密码错误");
        }

        Integer role = user.getRole();
        if (role == null || (role != 1 && role != 2)) {
            throw new RuntimeException("该账号无权登录小程序端");
        }

        return buildAppLoginResponse(user, role);
    }

    /**
     * 小程序端设置/重置密码（凭手机号验证码校验身份）
     *
     * @param request 设置密码请求
     */
    public void setPassword(SetPasswordRequest request) {
        // 1. 校验验证码（证明手机号归属）
        validateCode(request.getPhone(), request.getCode());

        // 2. 校验新密码格式
        validatePassword(request.getPassword());

        // 3. 查询用户并校验角色
        LambdaQueryWrapper<User> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(User::getPhone, request.getPhone());
        User user = this.getOne(wrapper);

        if (user == null) {
            throw new RuntimeException("账号不存在，请先注册");
        }
        Integer role = user.getRole();
        if (role == null || (role != 1 && role != 2)) {
            throw new RuntimeException("该账号无权登录小程序端");
        }

        // 4. 更新密码并作废本次验证码
        user.setPasswordHash(request.getPassword());
        this.updateById(user);
        redisTemplate.delete(SMS_CODE_PREFIX + request.getPhone());
    }

    /**
     * 密码格式校验：6-20 位
     */
    private void validatePassword(String password) {
        if (password == null || password.length() < 6 || password.length() > 20) {
            throw new RuntimeException("密码长度需为 6-20 位");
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
        resp.setRoleName(role == 1 ? "老人" : "家属");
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

    /**
     * 小程序端手机号 + 验证码登录
     *
     * @param request 登录请求
     * @return 登录响应
     */
    public LoginResponse mobileLogin(MobileLoginRequest request) {
        // 1. 校验验证码
        validateCode(request.getPhone(), request.getCode());

        // 2. 查询用户
        LambdaQueryWrapper<User> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(User::getPhone, request.getPhone());
        User user = this.getOne(wrapper);

        if (user == null) {
            throw new RuntimeException("账号不存在，请先注册");
        }

        // 3. 校验状态
        if (user.getStatus() != null && user.getStatus() == 0) {
            throw new RuntimeException("账号已被禁用");
        }

        // 4. 校验角色：仅允许老人(1)和家属(2)
        Integer role = user.getRole();
        if (role == null || (role != 1 && role != 2)) {
            throw new RuntimeException("无权登录小程序端");
        }

        // 5. 登录成功后删除验证码
        redisTemplate.delete(SMS_CODE_PREFIX + request.getPhone());

        // 6. 生成 token 并构建响应
        return buildAppLoginResponse(user, role);
    }

    /**
     * 校验短信验证码
     */
    public void validateCode(String phone, String code) {
        if (phone == null || phone.isEmpty()) {
            throw new RuntimeException("手机号不能为空");
        }
        if (code == null || code.isEmpty()) {
            throw new RuntimeException("验证码不能为空");
        }
        String key = SMS_CODE_PREFIX + phone;
        String savedCode = redisTemplate.opsForValue().get(key);
        if (savedCode == null) {
            throw new RuntimeException("验证码已过期，请重新获取");
        }
        if (!savedCode.equals(code)) {
            throw new RuntimeException("验证码错误");
        }
    }
}
