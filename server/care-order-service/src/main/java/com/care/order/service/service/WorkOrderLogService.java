package com.care.order.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.order.service.entity.WorkOrderLog;
import com.care.order.service.mapper.WorkOrderLogMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * 工单状态日志 业务服务层
 */
@Slf4j
@Service
public class WorkOrderLogService extends ServiceImpl<WorkOrderLogMapper, WorkOrderLog> {

    /**
     * 根据 ID 查询详情
     */
    public WorkOrderLog getDetailById(Long id) {
        return this.getById(id);
    }

    /**
     * 新增或更新记录
     */
    public boolean saveOrUpdateRecord(WorkOrderLog record) {
        return this.saveOrUpdate(record);
    }

    /**
     * 根据 ID 删除记录
     */
    public boolean removeRecordById(Long id) {
        return this.removeById(id);
    }
}
