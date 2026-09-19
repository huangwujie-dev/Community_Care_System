package com.care.order.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.order.service.dto.WorkOrderVO;
import com.care.order.service.entity.WorkOrder;
import com.care.order.service.entity.WorkOrderLog;
import com.care.order.service.mapper.WorkOrderMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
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
     * 查询详情（联表服务名/服务商名）
     */
    public WorkOrderVO getDetailVO(Long id) {
        return this.baseMapper.getDetailVO(id);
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
     * 条件查询工单（联表返回）
     */
    public List<WorkOrderVO> listByCondition(Long elderlyUserId, Integer status, Long providerId) {
        return this.baseMapper.listVO(elderlyUserId, status, providerId, null);
    }

    /**
     * 派单给员工
     */
    public boolean dispatch(Long orderId, Long staffId, Long operatorId) {
        WorkOrder order = this.getById(orderId);
        if (order == null) return false;
        if (order.getStatus() == null || (order.getStatus() != 1 && order.getStatus() != 2)) {
            throw new RuntimeException("当前订单状态不可派单");
        }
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
     * 按社区查询工单（联表返回老人姓名/社区名/员工姓名）
     */
    public List<WorkOrderVO> listByCommunity(Integer communityId) {
        return this.baseMapper.listVO(null, null, null, communityId);
    }

    /**
     * 按服务商查询工单（联表返回老人姓名/社区名/员工姓名）
     */
    public List<WorkOrderVO> listByProvider(Long providerId) {
        return this.baseMapper.listVO(null, null, providerId, null);
    }

    /**
     * 老人端创建工单
     */
    public WorkOrder createOrder(WorkOrder record) {
        // 根据服务商+服务项查价格，自动算金额
        if (record.getProviderId() != null && record.getItemId() != null && record.getAmount() == null) {
            BigDecimal price = this.baseMapper.getPrice(record.getProviderId(), record.getItemId());
            if (price != null) {
                record.setAmount(price);
            }
        }
        // 从老人用户补全社区
        if (record.getElderlyUserId() != null && record.getCommunityId() == null) {
            record.setCommunityId(this.baseMapper.getCommunityId(record.getElderlyUserId()));
        }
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
     * 平台分配服务商（0 → 1 待接单）
     */
    public boolean assignProvider(Long orderId, Long providerId, Long operatorId) {
        WorkOrder order = this.getById(orderId);
        if (order == null) return false;
        Integer oldStatus = order.getStatus();
        order.setProviderId(providerId);
        order.setStatus(1); // 待接单
        boolean ok = this.updateById(order);
        if (ok) {
            WorkOrderLog log = new WorkOrderLog();
            log.setOrderId(orderId);
            log.setOldStatus(oldStatus);
            log.setNewStatus(1);
            log.setOperatorId(operatorId);
            log.setOperatorType(1); // 平台
            log.setNote("平台分配服务商ID:" + providerId);
            workOrderLogService.save(log);
        }
        return ok;
    }

    /**
     * 取消订单（→ 6 已取消）
     */
    public boolean cancel(Long orderId, Long operatorId) {
        WorkOrder order = this.getById(orderId);
        if (order == null) return false;
        Integer oldStatus = order.getStatus();
        order.setStatus(6); // 已取消
        boolean ok = this.updateById(order);
        if (ok) {
            WorkOrderLog log = new WorkOrderLog();
            log.setOrderId(orderId);
            log.setOldStatus(oldStatus);
            log.setNewStatus(6);
            log.setOperatorId(operatorId);
            log.setOperatorType(3); // 老人/家属
            log.setNote("取消订单");
            workOrderLogService.save(log);
        }
        return ok;
    }

    /**
     * 完成工单
     */
    public boolean complete(Long orderId, Long operatorId) {
        WorkOrder order = this.getById(orderId);
        if (order == null) return false;
        if (order.getStatus() == null || (order.getStatus() != 2 && order.getStatus() != 3)) {
            throw new RuntimeException("当前订单状态不可完成");
        }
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
