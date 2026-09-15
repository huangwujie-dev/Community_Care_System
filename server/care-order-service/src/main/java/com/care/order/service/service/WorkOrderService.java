package com.care.order.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.order.service.entity.WorkOrder;
import com.care.order.service.entity.WorkOrderLog;
import com.care.order.service.mapper.WorkOrderMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * 工单/订单表 业务服务层
 */
@Slf4j
@Service
public class WorkOrderService extends ServiceImpl<WorkOrderMapper, WorkOrder> {

    @Autowired
    private WorkOrderLogService workOrderLogService;

    /**
     * 根据 ID 查询详情
     */
    public WorkOrder getDetailById(Long id) {
        return this.getById(id);
    }

    /**
     * 新增或更新记录
     */
    public boolean saveOrUpdateRecord(WorkOrder record) {
        return this.saveOrUpdate(record);
    }

    /**
     * 根据 ID 删除记录
     */
    public boolean removeRecordById(Long id) {
        return this.removeById(id);
    }

    /**
     * 派单给员工
     */
    public boolean dispatch(Long orderId, Long staffId, Long operatorId) {
        WorkOrder order = this.getById(orderId);
        if (order == null) return false;
        Integer oldStatus = order.getStatus();
        order.setStaffId(staffId);
        order.setStatus(2); // 已接单
        boolean ok = this.updateById(order);
        if (ok) {
            WorkOrderLog log = new WorkOrderLog();
            log.setOrderId(orderId);
            log.setOldStatus(oldStatus);
            log.setNewStatus(2);
            log.setOperatorId(operatorId);
            log.setOperatorType(2); // 服务商
            log.setNote("派单给员工ID:" + staffId);
            workOrderLogService.save(log);
        }
        return ok;
    }

    /**
     * 按社区查询工单
     */
    public List<WorkOrder> listByCommunity(Integer communityId) {
        return this.lambdaQuery().eq(WorkOrder::getCommunityId, communityId).list();
    }

    /**
     * 按服务商查询工单
     */
    public List<WorkOrder> listByProvider(Long providerId) {
        return this.lambdaQuery().eq(WorkOrder::getProviderId, providerId).list();
    }

    /**
     * 老人端创建工单
     */
    public WorkOrder createOrder(WorkOrder record) {
        record.setOrderNo("WO" + System.currentTimeMillis());
        record.setStatus(0); // 待分配
        this.save(record);
        // 记录日志
        WorkOrderLog log = new WorkOrderLog();
        log.setOrderId(record.getId());
        log.setNewStatus(0);
        log.setOperatorId(record.getElderlyUserId());
        log.setOperatorType(3); // 老人/家属
        log.setNote("老人发布服务需求");
        workOrderLogService.save(log);
        return record;
    }

    /**
     * 完成工单
     */
    public boolean complete(Long orderId, Long operatorId) {
        WorkOrder order = this.getById(orderId);
        if (order == null) return false;
        Integer oldStatus = order.getStatus();
        order.setStatus(5); // 已完成
        boolean ok = this.updateById(order);
        if (ok) {
            WorkOrderLog log = new WorkOrderLog();
            log.setOrderId(orderId);
            log.setOldStatus(oldStatus);
            log.setNewStatus(5);
            log.setOperatorId(operatorId);
            log.setOperatorType(2); // 服务商
            log.setNote("工单完成");
            workOrderLogService.save(log);
        }
        return ok;
    }
}
