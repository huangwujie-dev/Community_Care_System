package com.care.health.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.health.service.entity.EmergencyEvent;
import com.care.health.service.mapper.EmergencyEventMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * 紧急求助事件 业务服务层
 */
@Slf4j
@Service
public class EmergencyEventService extends ServiceImpl<EmergencyEventMapper, EmergencyEvent> {

    /**
     * 根据 ID 查询详情
     */
    public EmergencyEvent getDetailById(Long id) {
        return this.getById(id);
    }

    /**
     * 新增或更新记录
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
}
