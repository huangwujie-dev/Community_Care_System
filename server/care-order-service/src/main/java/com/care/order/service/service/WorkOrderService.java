package com.care.order.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.common.BusinessException;
import com.care.order.service.dto.WorkOrderVO;
import com.care.order.service.entity.WorkOrder;
import com.care.order.service.entity.WorkOrderLog;
import com.care.order.service.mapper.WorkOrderMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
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
     *
     * 兜底：凡是状态已推进到 1~5（说明已进入服务商流程）但派单时间为空的记录，
     * 补上派单时间，避免历史/旁路写入的数据在服务商端「凭空消失」。
     */
    public boolean saveOrUpdateRecord(WorkOrder record) {
        if (record.getAssignedAt() == null && record.getStatus() != null
                && record.getStatus() >= 1 && record.getStatus() <= 5) {
            record.setAssignedAt(LocalDateTime.now());
        }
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
        return this.baseMapper.listVO(elderlyUserId, status, providerId, null, null);
    }

    /**
     * 派单给员工
     */
    public boolean dispatch(Long orderId, Long staffId, Long operatorId) {
        WorkOrder order = this.getById(orderId);
        if (order == null) return false;
        if (order.getStatus() == null || (order.getStatus() != 1 && order.getStatus() != 2)) {
            throw new BusinessException("当前订单状态不可派单");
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
     * 开始服务（2 已派单 → 3 服务中）。
     * 服务人员上门开始服务时由服务商/平台点击「开始服务」推进；
     * 此前 status=3 没有任何写入入口，是个只在前端展示的死状态。
     */
    public boolean start(Long orderId, Long operatorId) {
        WorkOrder order = this.getById(orderId);
        if (order == null) return false;
        if (order.getStatus() == null || order.getStatus() != 2) {
            throw new BusinessException("仅「已派单」的工单可以开始服务");
        }
        Integer oldStatus = order.getStatus();
        order.setStatus(3); // 服务中
        boolean ok = this.updateById(order);
        if (ok) {
            WorkOrderLog log = new WorkOrderLog();
            log.setOrderId(orderId);
            log.setOldStatus(oldStatus);
            log.setNewStatus(3);
            log.setOperatorId(operatorId);
            log.setOperatorType(2); // 服务商
            log.setNote("服务人员开始服务");
            workOrderLogService.save(log);
        }
        return ok;
    }

    /**
     * 按社区查询工单（联表返回老人姓名/社区名/员工姓名）
     */
    public List<WorkOrderVO> listByCommunity(Integer communityId) {
        return this.baseMapper.listVO(null, null, null, communityId, null);
    }

    /**
     * 按服务商查询工单（联表返回老人姓名/社区名/员工姓名）
     *
     * 业务规则：用户在微信小程序下单后，工单先进入平台运营的工单管理，服务商端不显示；
     * 只有平台把工单派给该服务商（assignProvider 写入 assigned_at）之后，
     * 该服务商才能在「我的工单」里看到这张工单。因此这里按 assigned_at 非空过滤。
     */
    public List<WorkOrderVO> listByProvider(Long providerId) {
        return this.baseMapper.listVO(null, null, providerId, null, true);
    }

    /**
     * 老人端创建工单
     *
     * 派单规则：
     * - 小程序「预约已上架的服务」：下单时即确定服务商（providerId 非空），
     *   不进入平台运营的待派单池，直接生成「待接单」(1) 工单并写入派单时间，
     *   对应服务商在「我的工单」中立刻可见、可直接派给员工。
     * - 「发布服务需求」：用户未指定服务商（providerId 为空），仍进入平台待分配池 (0)，
     *   由平台运营分配服务商后服务商才可见。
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
        // 时间戳 + 3 位随机数：并发下单时毫秒级时间戳可能相同，随机后缀规避重号
        record.setOrderNo("WO" + System.currentTimeMillis()
                + String.format("%03d", java.util.concurrent.ThreadLocalRandom.current().nextInt(1000)));

        // 预约的是具体服务商已上架的服务 → 直接派给该服务商（跳过平台待派单池）
        boolean directAssign = record.getProviderId() != null;
        if (directAssign) {
            record.setStatus(1); // 待接单：服务商端立即可见
            record.setAssignedAt(LocalDateTime.now());
        } else {
            record.setStatus(0); // 待分配：等平台运营派单
        }
        this.save(record);

        // 记录日志
        WorkOrderLog log = new WorkOrderLog();
        log.setOrderId(record.getId());
        log.setNewStatus(record.getStatus());
        if (directAssign) {
            log.setOperatorType(1); // 平台：按「预约已上架服务」规则自动派单
            String providerName = this.baseMapper.getProviderName(record.getProviderId());
            log.setNote("小程序预约服务，系统自动派单给服务商:"
                    + (providerName != null ? providerName : record.getProviderId()));
        } else {
            log.setOperatorId(record.getElderlyUserId());
            log.setOperatorType(3); // 老人/家属
            log.setNote("老人发布服务需求");
        }
        workOrderLogService.save(log);
        return record;
    }

    /**
     * 平台分配/改派服务商（0 → 1 待接单）
     *
     * 派单是服务商端可见该工单的唯一入口：写入 assigned_at 后，
     * 该服务商才能在「我的工单」看到这条订单。
     */
    public boolean assignProvider(Long orderId, Long providerId, Long operatorId) {
        if (providerId == null) throw new BusinessException("请选择服务商");
        WorkOrder order = this.getById(orderId);
        if (order == null) return false;
        Integer status = order.getStatus();
        if (status != null && status == 6) throw new BusinessException("工单已取消，无法派单");
        if (status != null && (status == 4 || status == 5)) throw new BusinessException("工单已完成，无法派单");
        if (status != null && status >= 2) throw new BusinessException("服务商已接单，如需改派请先与机构协商取消");

        Long oldProviderId = order.getProviderId();
        boolean reassign = order.getAssignedAt() != null && oldProviderId != null
                && !oldProviderId.equals(providerId);

        Integer oldStatus = order.getStatus();
        order.setProviderId(providerId);
        order.setStatus(1); // 待接单
        if (order.getAssignedAt() == null) {
            order.setAssignedAt(LocalDateTime.now()); // 首次派单时间；改派保留首次时间
        }
        if (reassign) {
            order.setStaffId(null); // 换了机构，原服务人员作废
        }
        boolean ok = this.updateById(order);
        if (ok) {
            WorkOrderLog log = new WorkOrderLog();
            log.setOrderId(orderId);
            log.setOldStatus(oldStatus);
            log.setNewStatus(1);
            log.setOperatorId(operatorId);
            log.setOperatorType(1); // 平台
            log.setNote(reassign
                    ? ("平台改派服务商ID:" + oldProviderId + " → " + providerId)
                    : ("平台分配服务商ID:" + providerId));
            workOrderLogService.save(log);
        }
        return ok;
    }

    /**
     * 取消订单（→ 6 已取消）。
     * 仅允许尚未完结的工单取消：已取消(6)/已完成(5)/待评价(4) 一律拒绝，
     * 防止把已完结的单据改回取消造成数据矛盾。
     */
    public boolean cancel(Long orderId, Long operatorId) {
        WorkOrder order = this.getById(orderId);
        if (order == null) return false;
        Integer status = order.getStatus();
        if (status != null && status == 6) {
            throw new BusinessException("工单已取消，请勿重复操作");
        }
        if (status != null && (status == 4 || status == 5)) {
            throw new BusinessException("工单已完成服务，无法取消");
        }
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
     * 完成工单：服务商/老人确认服务完成后，工单进入「待评价」(4)。
     * 评价提交后由评价流程把工单推进到「已完成」(5)。
     */
    public boolean complete(Long orderId, Long operatorId) {
        WorkOrder order = this.getById(orderId);
        if (order == null) return false;
        if (order.getStatus() == null || (order.getStatus() != 2 && order.getStatus() != 3)) {
            throw new BusinessException("当前订单状态不可完成");
        }
        Integer oldStatus = order.getStatus();
        order.setStatus(4); // 待评价
        boolean ok = this.updateById(order);
        if (ok) {
            WorkOrderLog log = new WorkOrderLog();
            log.setOrderId(orderId);
            log.setOldStatus(oldStatus);
            log.setNewStatus(4);
            log.setOperatorId(operatorId);
            log.setOperatorType(2); // 服务商
            log.setNote("服务已完成，等待用户评价");
            workOrderLogService.save(log);
        }
        return ok;
    }
}
