package com.care.health.service.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.common.BusinessException;
import com.care.common.security.Roles;
import com.care.health.service.entity.EmergencyEvent;
import com.care.health.service.mapper.EmergencyEventMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * 紧急求助事件 业务服务层
 *
 * <p>归属规则：老人/家属只能看到自己（或已绑定老人）的求助记录；平台运营看全部。
 * 新增事件时触发人一律取网关注入的 X-User-Id，不信任请求体。</p>
 */
@Slf4j
@Service
public class EmergencyEventService extends ServiceImpl<EmergencyEventMapper, EmergencyEvent> {

    /**
     * 根据 ID 查询详情（校验归属）
     */
    public EmergencyEvent getDetailById(Long id, Long currentUser, Integer currentRole) {
        EmergencyEvent record = this.getById(id);
        if (record == null) {
            throw new BusinessException("求助记录不存在");
        }
        if (!isAdmin(currentRole) && currentUser != null
                && !currentUser.equals(record.getUserId())
                && !canManage(record.getUserId(), currentUser, currentRole)) {
            throw new SecurityException("无权查看该求助记录");
        }
        return record;
    }

    /**
     * 当前用户可见的求助记录
     */
    public List<EmergencyEvent> listVisible(Long currentUser, Integer currentRole) {
        if (currentUser == null) {
            throw new BusinessException("未登录或登录已过期");
        }
        // 服务商/平台属于处置方，需要看到待处理的求助
        if (isAdmin(currentRole) || (currentRole != null && currentRole == Roles.PROVIDER)) {
            return this.list(new LambdaQueryWrapper<EmergencyEvent>()
                    .orderByDesc(EmergencyEvent::getId));
        }
        LambdaQueryWrapper<EmergencyEvent> qw = new LambdaQueryWrapper<>();
        if (currentRole != null && currentRole == Roles.FAMILY) {
            // 家属：自己触发的 + 已绑定老人触发的
            List<Long> bound = this.baseMapper.listBoundElderly(currentUser);
            qw.and(w -> {
                w.eq(EmergencyEvent::getUserId, currentUser);
                if (!bound.isEmpty()) {
                    w.or().in(EmergencyEvent::getUserId, bound);
                }
            });
        } else {
            qw.eq(EmergencyEvent::getUserId, currentUser);
        }
        return this.list(qw.orderByDesc(EmergencyEvent::getId));
    }

    /**
     * 新增求助事件：触发人取当前登录用户
     */
    public EmergencyEvent saveRecord(EmergencyEvent record, Long currentUser, Integer currentRole) {
        if (currentUser == null) {
            throw new BusinessException("未登录或登录已过期");
        }
        // 非管理员只能为自己发起求助（防止替他人刷单/伪造记录）
        if (!isAdmin(currentRole) || record.getUserId() == null) {
            record.setUserId(currentUser);
        }
        if (record.getStatus() == null) {
            record.setStatus(0); // 待处理
        }
        this.save(record);
        return record;
    }

    /**
     * 更新（处置）求助事件：状态由服务商/平台维护
     */
    public boolean saveOrUpdateRecord(EmergencyEvent record) {
        return this.saveOrUpdate(record);
    }

    /**
     * 根据 ID 删除记录
     */
    public boolean removeRecordById(Long id) {
        return this.removeById(id);
    }

    private boolean canManage(Long targetUserId, Long currentUser, Integer currentRole) {
        return currentRole != null && currentRole == Roles.FAMILY
                && targetUserId != null && this.baseMapper.countFamilyBind(targetUserId, currentUser) > 0;
    }

    private boolean isAdmin(Integer role) {
        return role != null && role == Roles.ADMIN;
    }
}
