package com.care.health.service.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.common.BusinessException;
import com.care.common.security.Roles;
import com.care.health.service.entity.EmergencyContact;
import com.care.health.service.mapper.EmergencyContactMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 紧急联系人 业务服务层
 *
 * <p>归属规则：本人 / 已绑定家属 / 平台运营。身份取自网关注入头，
 * 请求里声明的 userId 只在管理员场景下生效（见 {@link #resolveOwner}）。</p>
 */
@Slf4j
@Service
public class EmergencyContactService extends ServiceImpl<EmergencyContactMapper, EmergencyContact> {

    /**
     * 查询某用户绑定的紧急联系人（按展示顺序）
     */
    public List<EmergencyContact> listByUser(Long userId, Long currentUser, Integer currentRole) {
        Long target = resolveOwner(userId, currentUser, currentRole);
        checkReadAccess(target, currentUser, currentRole);
        LambdaQueryWrapper<EmergencyContact> qw = new LambdaQueryWrapper<>();
        qw.eq(EmergencyContact::getUserId, target)
          .orderByAsc(EmergencyContact::getSortOrder)
          .orderByAsc(EmergencyContact::getId);
        return this.list(qw);
    }

    /**
     * 解析目标用户：管理员可采用请求中声明的 userId，其他人一律强制为当前登录用户
     */
    public Long resolveOwner(Long declaredUserId, Long currentUser, Integer currentRole) {
        if (currentUser == null) {
            throw new BusinessException("未登录或登录已过期");
        }
        if (isAdmin(currentRole)) {
            return declaredUserId != null ? declaredUserId : currentUser;
        }
        return currentUser;
    }

    /**
     * 查询手机号是否已被该用户绑定
     *
     * @param excludeId 修改时排除自身，新增时传 null
     */
    public boolean isPhoneBound(Long userId, String phone, Long excludeId) {
        LambdaQueryWrapper<EmergencyContact> qw = new LambdaQueryWrapper<>();
        qw.eq(EmergencyContact::getUserId, userId)
          .eq(EmergencyContact::getPhone, phone);
        if (excludeId != null) {
            qw.ne(EmergencyContact::getId, excludeId);
        }
        return this.count(qw) > 0;
    }

    /**
     * 查询某条记录，且必须属于该用户（防止越权）
     */
    public EmergencyContact getOwned(Long id, Long userId) {
        EmergencyContact record = this.getById(id);
        if (record == null) {
            return null;
        }
        if (userId != null && !userId.equals(record.getUserId())) {
            return null;
        }
        return record;
    }

    /**
     * 写入前的归属校验：本人或已绑定家属可改，管理员不限
     */
    public EmergencyContact getOwnedForWrite(Long id, Long currentUser, Integer currentRole) {
        EmergencyContact record = this.getById(id);
        if (record == null) {
            throw new BusinessException("联系人不存在或无权操作");
        }
        checkReadAccess(record.getUserId(), currentUser, currentRole);
        return record;
    }

    /**
     * 绑定新的紧急联系人
     */
    public boolean bind(EmergencyContact record) {
        if (record.getSortOrder() == null) {
            record.setSortOrder(this.countByUser(record.getUserId()));
        }
        record.setId(null);
        if (record.getCreatedAt() == null) {
            record.setCreatedAt(LocalDateTime.now());
        }
        return this.save(record);
    }

    /**
     * 删除某用户的一条紧急联系人（校验归属）
     */
    public boolean removeOwned(Long id, Long currentUser, Integer currentRole) {
        EmergencyContact record = getOwnedForWrite(id, currentUser, currentRole);
        return this.removeById(record.getId());
    }

    /**
     * 已有联系人数量（新记录默认排到末尾）
     */
    private int countByUser(Long userId) {
        LambdaQueryWrapper<EmergencyContact> qw = new LambdaQueryWrapper<>();
        qw.eq(EmergencyContact::getUserId, userId);
        return (int) this.count(qw);
    }

    /**
     * 归属校验：本人 / 已绑定家属 / 平台运营
     */
    private void checkReadAccess(Long targetUserId, Long currentUser, Integer currentRole) {
        if (currentUser == null) {
            throw new BusinessException("未登录或登录已过期");
        }
        if (isAdmin(currentRole)) {
            return;
        }
        if (targetUserId == null) {
            throw new BusinessException("缺少用户标识");
        }
        if (targetUserId.equals(currentUser)) {
            return;
        }
        if (currentRole != null && currentRole == Roles.FAMILY
                && this.baseMapper.countFamilyBind(targetUserId, currentUser) > 0) {
            return;
        }
        throw new SecurityException("无权查看或修改他人的紧急联系人");
    }

    private boolean isAdmin(Integer role) {
        return role != null && role == Roles.ADMIN;
    }
}
