package com.care.user.service.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.common.BusinessException;
import com.care.common.PasswordCodec;
import com.care.common.TokenUtils;
import com.care.common.sms.SmsSender;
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

import java.security.SecureRandom;
import java.util.concurrent.TimeUnit;
import jakarta.servlet.http.HttpServletRequest;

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

    /** 短信通道（演示环境为 MockSmsSender，验证码打到服务端日志；上线替换实现即可） */
    @Autowired
    private SmsSender smsSender;

    /** 用于取调用方 IP（限流用）；网关已把真实 IP 放在 X-Forwarded-For */
    @Autowired(required = false)
    private HttpServletRequest request;

    /**
     * 根据 ID 查询详情
     */
    public User getDetailById(Long id) {
        return this.getById(id);
    }

    /**
     * 新增或更新记录（仅用于新增类入口 /user/save）
     */
    public boolean saveOrUpdateRecord(User record) {
        return this.saveOrUpdate(record);
    }

    /**
     * 只更新、绝不新增。
     *
     * <p>saveOrUpdate 会先按 id 查库，查不到就退化成 INSERT：
     * 更新接口传了不存在的 id 时，会凭空插一条缺 phone 的用户并抛
     * "Field 'phone' doesn't have a default value"（HTTP 500）。
     * 更新必须走 updateById，更新 0 行直接返回 false 交给上层报错。</p>
     */
    public boolean updateRecord(User record) {
        return this.updateById(record);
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
        if (request.getPassword() == null || request.getPassword().isEmpty()) {
            throw new BusinessException("请输入密码");
        }

        // 1. 根据手机号查询用户
        LambdaQueryWrapper<User> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(User::getPhone, request.getPhone());
        User user = this.getOne(wrapper);

        // 2. 校验状态 + 密码（账号不存在与密码错误统一提示，防手机号枚举）
        if (user == null) {
            throw new BusinessException("手机号或密码错误");
        }
        // 2. 校验角色：仅允许平台管理员(9)和服务商管理员(3)登录 PC 端
        //    （放在密码校验与哈希升级之前，避免越权尝试产生无意义的写库）
        Integer role = user.getRole();
        if (role == null || (role != 9 && role != 3)) {
            throw new BusinessException("无权访问管理后台");
        }
        if (user.getStatus() != null && user.getStatus() == 0) {
            throw new BusinessException("账号已被禁用");
        }
        if (!PasswordCodec.matches(request.getPassword(), user.getPasswordHash())) {
            throw new BusinessException("手机号或密码错误");
        }
        upgradePasswordIfNeeded(user, request.getPassword());

        // 4. 生成 token 并存入 Redis
        String token = TokenUtils.generateToken(redisTemplate, user.getId(), role, user.getRealName());

        // 5. 构建响应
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

    /** 发送频控 key：60 秒内同号只发一条 / 1 小时内最多 5 条 */
    private static final String SMS_LIMIT_MIN_PREFIX = "sms:limit:min:";
    private static final String SMS_LIMIT_HOUR_PREFIX = "sms:limit:hour:";

    /** 发送频控 key：同一来源 IP 1 小时内最多 20 条（防换号轰炸） */
    private static final String SMS_IP_PREFIX = "sms:ip:";

    /** 验证码错误计数 key：连续错 5 次作废验证码（防 6 位码暴力枚举） */
    private static final String SMS_FAIL_PREFIX = "sms:fail:";

    /** 密码学安全随机（验证码生成） */
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    /**
     * 发送短信验证码。
     *
     * <p>安全约束：验证码只写入 Redis 并交给 {@link SmsSender} 通道，
     * <b>不通过接口响应返回</b>——演示环境从服务端控制台日志读取（MockSmsSender）。</p>
     *
     * @param phone 手机号
     */
    public void sendCode(String phone) {
        if (phone == null || !phone.matches("^1\\d{10}$")) {
            throw new BusinessException("手机号格式不正确");
        }
        // IP 维度限流：防止换号批量轰炸（接真实短信后这是直接的成本风险）
        String ip = clientIp();
        Long ipCount = redisTemplate.opsForValue().increment(SMS_IP_PREFIX + ip);
        if (ipCount != null && ipCount == 1L) {
            redisTemplate.expire(SMS_IP_PREFIX + ip, 1, TimeUnit.HOURS);
        }
        if (ipCount != null && ipCount > 20) {
            throw new BusinessException("操作过于频繁，请稍后再试");
        }
        // 60 秒内同号只允许发一条
        Boolean first = redisTemplate.opsForValue()
                .setIfAbsent(SMS_LIMIT_MIN_PREFIX + phone, "1", 60, TimeUnit.SECONDS);
        if (Boolean.FALSE.equals(first)) {
            throw new BusinessException("发送太频繁，请 1 分钟后再试");
        }
        // 每小时最多 5 条
        Long hourly = redisTemplate.opsForValue().increment(SMS_LIMIT_HOUR_PREFIX + phone);
        if (hourly != null && hourly == 1L) {
            redisTemplate.expire(SMS_LIMIT_HOUR_PREFIX + phone, 1, TimeUnit.HOURS);
        }
        if (hourly != null && hourly > 5) {
            throw new BusinessException("发送次数过多，请 1 小时后再试");
        }

        String code = String.format("%06d", SECURE_RANDOM.nextInt(1000000));
        redisTemplate.opsForValue().set(SMS_CODE_PREFIX + phone, code, SMS_CODE_EXPIRE_MINUTES, TimeUnit.MINUTES);
        // 新验证码下发后，重置该号的错误计数
        redisTemplate.delete(SMS_FAIL_PREFIX + phone);

        smsSender.send(phone, code);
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
            throw new BusinessException("身份只能为老人或家属");
        }

        // 3. 校验手机号是否已注册
        LambdaQueryWrapper<User> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(User::getPhone, request.getPhone());
        if (this.count(wrapper) > 0) {
            throw new BusinessException("该手机号已注册");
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
            user.setPasswordHash(PasswordCodec.encode(request.getPassword()));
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
            throw new BusinessException("手机号不能为空");
        }
        if (request.getPassword() == null || request.getPassword().isEmpty()) {
            throw new BusinessException("密码不能为空");
        }

        LambdaQueryWrapper<User> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(User::getPhone, request.getPhone());
        User user = this.getOne(wrapper);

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
        if (role == null || (role != 1 && role != 2)) {
            throw new BusinessException("该账号无权登录小程序端");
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
            throw new BusinessException("账号不存在，请先注册");
        }
        Integer role = user.getRole();
        if (role == null || (role != 1 && role != 2)) {
            throw new BusinessException("该账号无权登录小程序端");
        }

        // 4. 更新密码（BCrypt）并作废本次验证码
        user.setPasswordHash(PasswordCodec.encode(request.getPassword()));
        this.updateById(user);
        redisTemplate.delete(SMS_CODE_PREFIX + request.getPhone());
    }

    /**
     * 密码格式校验：6-20 位
     */
    private void validatePassword(String password) {
        if (password == null || password.length() < 6 || password.length() > 20) {
            throw new BusinessException("密码长度需为 6-20 位");
        }
    }

    /**
     * 取调用方 IP：优先取网关透传的 X-Forwarded-For 首段
     */
    private String clientIp() {
        if (request == null) {
            return "unknown";
        }
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isEmpty()) {
            return xff.split(",")[0].trim();
        }
        String remote = request.getRemoteAddr();
        return remote == null ? "unknown" : remote;
    }

    /**
     * 历史明文密码透明升级：登录成功且存量值仍是明文时，重新哈希落库
     */
    private void upgradePasswordIfNeeded(User user, String rawPassword) {
        if (!PasswordCodec.isHashed(user.getPasswordHash())) {
            user.setPasswordHash(PasswordCodec.encode(rawPassword));
            this.updateById(user);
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
            throw new BusinessException("账号不存在，请先注册");
        }

        // 3. 校验状态
        if (user.getStatus() != null && user.getStatus() == 0) {
            throw new BusinessException("账号已被禁用");
        }

        // 4. 校验角色：仅允许老人(1)和家属(2)
        Integer role = user.getRole();
        if (role == null || (role != 1 && role != 2)) {
            throw new BusinessException("无权登录小程序端");
        }

        // 5. 登录成功后删除验证码
        redisTemplate.delete(SMS_CODE_PREFIX + request.getPhone());

        // 6. 生成 token 并构建响应
        return buildAppLoginResponse(user, role);
    }

    /**
     * 校验短信验证码（带防暴力枚举：连续错 5 次作废当前验证码）
     */
    public void validateCode(String phone, String code) {
        if (phone == null || phone.isEmpty()) {
            throw new BusinessException("手机号不能为空");
        }
        if (code == null || code.isEmpty()) {
            throw new BusinessException("验证码不能为空");
        }
        String key = SMS_CODE_PREFIX + phone;
        String savedCode = redisTemplate.opsForValue().get(key);
        if (savedCode == null) {
            throw new BusinessException("验证码已过期，请重新获取");
        }
        if (!savedCode.equals(code)) {
            Long fails = redisTemplate.opsForValue().increment(SMS_FAIL_PREFIX + phone);
            if (fails != null && fails == 1L) {
                redisTemplate.expire(SMS_FAIL_PREFIX + phone, 10, TimeUnit.MINUTES);
            }
            if (fails != null && fails >= 5) {
                redisTemplate.delete(key);
                throw new BusinessException("错误次数过多，验证码已作废，请重新获取");
            }
            throw new BusinessException("验证码错误");
        }
        redisTemplate.delete(SMS_FAIL_PREFIX + phone);
    }
}
