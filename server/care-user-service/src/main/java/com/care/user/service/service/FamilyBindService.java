package com.care.user.service.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.common.BusinessException;
import com.care.common.security.Roles;
import com.care.user.service.dto.FamilyBindRegisterRequest;
import com.care.user.service.dto.RegisterRequest;
import com.care.user.service.entity.FamilyBind;
import com.care.user.service.entity.User;
import com.care.user.service.mapper.FamilyBindMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * 家属绑定关系 业务服务层
 *
 * <p><b>提权风险提示</b>：绑定关系决定「谁能看谁的健康档案与订单」，
 * 因此写入必须走带验证码的 {@link #bindRegister}；通用 save/update 只对平台运营开放，
 * 且读接口按归属过滤（老人看自己的，家属看自己绑定的）。</p>
 */
@Slf4j
@Service
public class FamilyBindService extends ServiceImpl<FamilyBindMapper, FamilyBind> {

    @Autowired
    private UserService userService;

    @Autowired
    private AuthService authService;

    @Autowired
    private SmsCodeService smsCodeService;

    /**
     * 查询绑定关系（按归属过滤）
     *
     * @param elderlyUserId 目标老人（管理员可指定；其他人被强制为自己的视角）
     */
    public List<FamilyBind> listVisible(Long elderlyUserId, Long currentUser, Integer currentRole) {
        if (currentUser == null) {
            throw new BusinessException("未登录或登录已过期");
        }
        LambdaQueryWrapper<FamilyBind> qw = new LambdaQueryWrapper<>();
        if (isAdmin(currentRole)) {
            qw.eq(elderlyUserId != null, FamilyBind::getElderlyUserId, elderlyUserId);
        } else if (currentRole != null && currentRole == Roles.FAMILY) {
            // 家属视角：我绑定了哪些老人
            qw.eq(FamilyBind::getFamilyUserId, currentUser);
        } else {
            // 老人视角：哪些家属绑定了我
            qw.eq(FamilyBind::getElderlyUserId, currentUser);
        }
        return this.list(qw.orderByDesc(FamilyBind::getId));
    }

    /**
     * 根据 ID 查询详情（带归属校验）
     */
    public FamilyBind getDetailById(Long id, Long currentUser, Integer currentRole) {
        FamilyBind record = this.getById(id);
        if (record == null) {
            throw new BusinessException("绑定关系不存在");
        }
        checkAccess(record, currentUser, currentRole);
        return record;
    }

    /**
     * 通用新增：仅平台运营可用（策略表已限制），且必须给出双方用户
     */
    public boolean saveRecord(FamilyBind record) {
        if (record.getElderlyUserId() == null || record.getFamilyUserId() == null) {
            throw new BusinessException("缺少绑定双方的用户标识");
        }
        LambdaQueryWrapper<FamilyBind> qw = new LambdaQueryWrapper<>();
        qw.eq(FamilyBind::getElderlyUserId, record.getElderlyUserId())
          .eq(FamilyBind::getFamilyUserId, record.getFamilyUserId());
        if (this.count(qw) > 0) {
            throw new BusinessException("该绑定关系已存在");
        }
        record.setId(null);
        return this.save(record);
    }

    /**
     * 通用更新：仅平台运营可用，且必须带 id（否则 saveOrUpdate 会退化成 INSERT）
     */
    public boolean updateRecord(FamilyBind record, Long currentUser, Integer currentRole) {
        if (record.getId() == null) {
            throw new BusinessException("缺少绑定关系标识");
        }
        FamilyBind saved = this.getById(record.getId());
        if (saved == null) {
            throw new BusinessException("绑定关系不存在");
        }
        checkAccess(saved, currentUser, currentRole);
        return this.updateById(record);
    }

    /**
     * 删除记录（老人/家属本人或平台运营）
     */
    public boolean removeRecordById(Long id, Long currentUser, Integer currentRole) {
        FamilyBind saved = this.getById(id);
        if (saved == null) {
            return false;
        }
        checkAccess(saved, currentUser, currentRole);
        return this.removeById(id);
    }

    /**
     * 亲属绑定：注册（或复用）家属账号，并建立与当前登录老人的绑定关系
     *
     * @param elderlyUserId 当前登录用户 ID（网关注入 X-User-Id）
     * @param request       亲属信息表单
     * @return 绑定关系记录
     */
    public FamilyBind bindRegister(Long elderlyUserId, FamilyBindRegisterRequest request) {
        // 1. 基础校验
        if (elderlyUserId == null) {
            throw new BusinessException("请先登录");
        }
        if (request.getRealName() == null || request.getRealName().trim().isEmpty()) {
            throw new BusinessException("请填写亲属姓名");
        }
        if (request.getIdCard() == null || !request.getIdCard().trim().matches("^\\d{17}[\\dXx]$")) {
            throw new BusinessException("身份证号格式不正确（应为 18 位）");
        }
        if (request.getRelation() == null || request.getRelation().isEmpty()) {
            throw new BusinessException("请选择亲属关系");
        }
        if (request.getPhone() == null || !request.getPhone().matches("^1\\d{10}$")) {
            throw new BusinessException("手机号格式不正确");
        }
        if (request.getCode() == null || request.getCode().isEmpty()) {
            throw new BusinessException("请填写验证码");
        }
        if (request.getPassword() == null || request.getPassword().isEmpty()) {
            throw new BusinessException("请设置账号登录密码");
        }

        // 2. 亲属账号：已注册则复用，未注册则创建（注册内部会校验验证码/密码规则）
        LambdaQueryWrapper<User> uw = new LambdaQueryWrapper<>();
        uw.eq(User::getPhone, request.getPhone());
        User family = userService.getOne(uw);
        if (family == null) {
            RegisterRequest reg = new RegisterRequest();
            reg.setRealName(request.getRealName().trim());
            reg.setIdCard(request.getIdCard().trim());
            reg.setRole(Roles.FAMILY);
            reg.setPhone(request.getPhone());
            reg.setCode(request.getCode());
            reg.setPassword(request.getPassword());
            family = authService.register(reg);
            log.info("亲属绑定：为老人 {} 创建家属账号 {}（id={}）", elderlyUserId, family.getPhone(), family.getId());
        } else {
            // 已有账号：仍需验证码确认操作人是该手机号的主人
            smsCodeService.validateCode(request.getPhone(), request.getCode());
        }

        // 3. 防重复绑定
        LambdaQueryWrapper<FamilyBind> bw = new LambdaQueryWrapper<>();
        bw.eq(FamilyBind::getElderlyUserId, elderlyUserId)
          .eq(FamilyBind::getFamilyUserId, family.getId());
        FamilyBind exist = this.getOne(bw);
        if (exist != null) {
            // 已绑定过：同步更新关系后直接返回
            exist.setRelation(request.getRelation());
            this.updateById(exist);
            return exist;
        }

        // 4. 写入绑定关系
        FamilyBind bind = new FamilyBind();
        bind.setElderlyUserId(elderlyUserId);
        bind.setFamilyUserId(family.getId());
        bind.setRelation(request.getRelation());
        bind.setIsPrimary(1);
        this.save(bind);
        log.info("亲属绑定：老人 {} <-> 家属 {}（关系：{}）", elderlyUserId, family.getId(), request.getRelation());
        return bind;
    }

    /**
     * 归属校验：绑定双方本人 / 平台运营
     */
    private void checkAccess(FamilyBind record, Long currentUser, Integer currentRole) {
        if (currentUser == null) {
            throw new BusinessException("未登录或登录已过期");
        }
        if (isAdmin(currentRole)) {
            return;
        }
        if (currentUser.equals(record.getElderlyUserId()) || currentUser.equals(record.getFamilyUserId())) {
            return;
        }
        throw new SecurityException("无权操作他人的绑定关系");
    }

    private boolean isAdmin(Integer role) {
        return role != null && role == Roles.ADMIN;
    }
}
