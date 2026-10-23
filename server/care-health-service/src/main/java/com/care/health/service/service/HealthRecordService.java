package com.care.health.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.common.BusinessException;
import com.care.common.security.Roles;
import com.care.health.service.entity.HealthRecord;
import com.care.health.service.mapper.HealthRecordMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * 健康档案 业务服务层
 *
 * <p><b>归属校验</b>：健康档案是医疗敏感数据，任何读写都必须确认「操作人与档案主人」的关系：
 * 老人本人、已完成亲属绑定的家属、平台运营。校验一律基于网关注入的身份头，
 * 不信任请求体里的 user_id（否则传别人的 id 就能代查代改）。</p>
 */
@Slf4j
@Service
public class HealthRecordService extends ServiceImpl<HealthRecordMapper, HealthRecord> {

    /**
     * 按用户查询健康记录（时间倒序；同一天按添加先后倒序，后添加的排在前）
     *
     * @param userId      目标老人；为空时非管理员只能查自己
     * @param currentUser 当前登录用户（网关注入的 X-User-Id）
     * @param currentRole 当前角色（网关注入的 X-User-Role）
     */
    public List<HealthRecord> listByUser(Long userId, Long currentUser, Integer currentRole) {
        Long target = userId;
        if (target == null) {
            if (currentUser == null) {
                throw new BusinessException("未登录或登录已过期");
            }
            if (!isAdmin(currentRole)) {
                target = currentUser; // 不传 userId 时只返回自己的档案，绝不返回全表
            }
        } else {
            checkAccess(target, currentUser, currentRole);
        }
        return this.lambdaQuery()
                .eq(target != null, HealthRecord::getUserId, target)
                .orderByDesc(HealthRecord::getRecordDate)
                .orderByDesc(HealthRecord::getId)
                .list();
    }

    /**
     * 根据 ID 查询详情（校验归属）
     */
    public HealthRecord getDetailById(Long id, Long currentUser, Integer currentRole) {
        HealthRecord record = this.getById(id);
        if (record == null) {
            throw new BusinessException("健康记录不存在");
        }
        checkAccess(record.getUserId(), currentUser, currentRole);
        return record;
    }

    /**
     * 新增或更新记录（校验归属）
     */
    public boolean saveOrUpdateRecord(HealthRecord record, Long currentUser, Integer currentRole) {
        if (currentUser == null) {
            throw new BusinessException("未登录或登录已过期");
        }
        if (record.getId() != null) {
            HealthRecord saved = this.getById(record.getId());
            if (saved == null) {
                throw new BusinessException("健康记录不存在");
            }
            checkAccess(saved.getUserId(), currentUser, currentRole);
            // 不允许通过更新接口把记录改挂到别人名下
            if (record.getUserId() != null && !record.getUserId().equals(saved.getUserId())
                    && !isAdmin(currentRole)) {
                throw new SecurityException("无权修改档案归属");
            }
        } else {
            if (record.getUserId() == null) {
                record.setUserId(currentUser);
            }
            checkAccess(record.getUserId(), currentUser, currentRole);
        }
        return this.saveOrUpdate(record);
    }

    /**
     * 根据 ID 删除记录（校验归属）
     */
    public boolean removeRecordById(Long id, Long currentUser, Integer currentRole) {
        HealthRecord saved = this.getById(id);
        if (saved == null) {
            return false;
        }
        checkAccess(saved.getUserId(), currentUser, currentRole);
        return this.removeById(id);
    }

    /**
     * 归属校验：本人 / 已绑定家属 / 平台运营
     */
    private void checkAccess(Long targetUserId, Long currentUser, Integer currentRole) {
        if (currentUser == null) {
            throw new BusinessException("未登录或登录已过期");
        }
        if (isAdmin(currentRole)) {
            return;
        }
        if (targetUserId == null) {
            throw new BusinessException("缺少档案所属用户");
        }
        if (targetUserId.equals(currentUser)) {
            return;
        }
        if (currentRole != null && currentRole == Roles.FAMILY
                && this.baseMapper.countFamilyBind(targetUserId, currentUser) > 0) {
            return;
        }
        throw new SecurityException("无权查看或修改他人的健康档案");
    }

    private boolean isAdmin(Integer role) {
        return role != null && role == Roles.ADMIN;
    }
}
