package com.care.user.service.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.user.service.dto.FamilyBindRegisterRequest;
import com.care.user.service.dto.RegisterRequest;
import com.care.user.service.entity.FamilyBind;
import com.care.user.service.entity.User;
import com.care.user.service.mapper.FamilyBindMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * 家属绑定关系 业务服务层
 */
@Slf4j
@Service
public class FamilyBindService extends ServiceImpl<FamilyBindMapper, FamilyBind> {

    @Autowired
    private UserService userService;

    /**
     * 根据 ID 查询详情
     */
    public FamilyBind getDetailById(Long id) {
        return this.getById(id);
    }

    /**
     * 新增或更新记录
     */
    public boolean saveOrUpdateRecord(FamilyBind record) {
        return this.saveOrUpdate(record);
    }

    /**
     * 根据 ID 删除记录
     */
    public boolean removeRecordById(Long id) {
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
            throw new RuntimeException("请先登录");
        }
        if (request.getRealName() == null || request.getRealName().trim().isEmpty()) {
            throw new RuntimeException("请填写亲属姓名");
        }
        if (request.getIdCard() == null || !request.getIdCard().trim().matches("^\\d{17}[\\dXx]$")) {
            throw new RuntimeException("身份证号格式不正确（应为 18 位）");
        }
        if (request.getRelation() == null || request.getRelation().isEmpty()) {
            throw new RuntimeException("请选择亲属关系");
        }
        if (request.getPhone() == null || !request.getPhone().matches("^1\\d{10}$")) {
            throw new RuntimeException("手机号格式不正确");
        }
        if (request.getCode() == null || request.getCode().isEmpty()) {
            throw new RuntimeException("请填写验证码");
        }
        if (request.getPassword() == null || request.getPassword().isEmpty()) {
            throw new RuntimeException("请设置账号登录密码");
        }

        // 2. 亲属账号：已注册则复用，未注册则创建（注册内部会校验验证码/密码规则）
        LambdaQueryWrapper<User> uw = new LambdaQueryWrapper<>();
        uw.eq(User::getPhone, request.getPhone());
        User family = userService.getOne(uw);
        if (family == null) {
            RegisterRequest reg = new RegisterRequest();
            reg.setRealName(request.getRealName().trim());
            reg.setIdCard(request.getIdCard().trim());
            reg.setRole(2); // 家属
            reg.setPhone(request.getPhone());
            reg.setCode(request.getCode());
            reg.setPassword(request.getPassword());
            family = userService.register(reg);
            log.info("亲属绑定：为老人 {} 创建家属账号 {}（id={}）", elderlyUserId, family.getPhone(), family.getId());
        } else {
            // 已有账号：仍需验证码确认操作人是该手机号的主人
            userService.validateCode(request.getPhone(), request.getCode());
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
}
