package com.care.health.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.health.service.entity.HealthRecord;
import com.care.health.service.mapper.HealthRecordMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * 健康档案 业务服务层
 */
@Slf4j
@Service
public class HealthRecordService extends ServiceImpl<HealthRecordMapper, HealthRecord> {

    /**
     * 按用户查询健康记录（时间倒序；同一天按添加先后倒序，后添加的排在前）
     */
    public List<HealthRecord> listByUser(Long userId) {
        return this.lambdaQuery()
                .eq(userId != null, HealthRecord::getUserId, userId)
                .orderByDesc(HealthRecord::getRecordDate)
                .orderByDesc(HealthRecord::getId)
                .list();
    }

    /**
     * 根据 ID 查询详情
     */
    public HealthRecord getDetailById(Long id) {
        return this.getById(id);
    }

    /**
     * 新增或更新记录
     */
    public boolean saveOrUpdateRecord(HealthRecord record) {
        return this.saveOrUpdate(record);
    }

    /**
     * 根据 ID 删除记录
     */
    public boolean removeRecordById(Long id) {
        return this.removeById(id);
    }
}
