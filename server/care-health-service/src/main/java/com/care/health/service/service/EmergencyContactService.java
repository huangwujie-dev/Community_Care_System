package com.care.health.service.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.health.service.entity.EmergencyContact;
import com.care.health.service.mapper.EmergencyContactMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 紧急联系人 业务服务层
 */
@Slf4j
@Service
public class EmergencyContactService extends ServiceImpl<EmergencyContactMapper, EmergencyContact> {

    /**
     * 查询某用户绑定的紧急联系人（按展示顺序）
     */
    public List<EmergencyContact> listByUser(Long userId) {
        LambdaQueryWrapper<EmergencyContact> qw = new LambdaQueryWrapper<>();
        qw.eq(EmergencyContact::getUserId, userId)
          .orderByAsc(EmergencyContact::getSortOrder)
          .orderByAsc(EmergencyContact::getId);
        return this.list(qw);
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
     * 绑定新的紧急联系人
     */
    public boolean bind(EmergencyContact record) {
        if (record.getSortOrder() == null) {
            record.setSortOrder(this.listByUser(record.getUserId()).size());
        }
        record.setId(null);
        if (record.getCreatedAt() == null) {
            record.setCreatedAt(LocalDateTime.now());
        }
        return this.save(record);
    }

    /**
     * 删除某用户的一条紧急联系人
     */
    public boolean removeOwned(Long id, Long userId) {
        EmergencyContact record = this.getOwned(id, userId);
        if (record == null) {
            return false;
        }
        return this.removeById(id);
    }
}
