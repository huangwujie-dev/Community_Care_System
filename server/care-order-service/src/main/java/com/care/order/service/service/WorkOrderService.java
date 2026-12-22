package com.care.order.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.common.BusinessException;
import com.care.common.security.Roles;
import com.care.order.service.dto.WorkOrderVO;
import com.care.order.service.entity.WorkOrder;
import com.care.order.service.entity.WorkOrderLog;
import com.care.order.service.mapper.WorkOrderMapper;
import com.care.order.service.support.WorkOrderStatus;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * 工单/订单表 业务服务层
 *
 * <p>三条安全底线（原实现均可被绕过，已修）：</p>
 * <ol>
 *   <li><b>归属</b>：查/改/派单都要确认「当前用户与该工单的关系」——老人只能动自己的单，
 *       服务商只能动派给本机构的单，家属只能动已绑定老人的单；</li>
 *   <li><b>金额</b>：一律后端按服务商定价计算，客户端传的 amount 直接丢弃；</li>
 *   <li><b>操作人</b>：日志里的 operatorId 取网关注入的 X-User-Id，不再接受查询参数。</li>
 * </ol>
 */
@Slf4j
@Service
public class WorkOrderService extends ServiceImpl<WorkOrderMapper, WorkOrder> {

    @Autowired
    private WorkOrderLogService workOrderLogService;

    /** 列表兜底上限：不做分页也最多返回这么多条，避免整表进内存 */
    private static final int LIST_LIMIT = 500;

    /**
     * 联表查询工单（统一带上兜底上限）
     */
    private List<WorkOrderVO> queryVO(Long elderlyUserId, Integer status, Long providerId,
                                      Integer communityId, Boolean assignedOnly, List<Long> elderlyIds) {
        return this.baseMapper.listVO(elderlyUserId, status, providerId, communityId, assignedOnly,
                elderlyIds, LIST_LIMIT);
    }

    /**
     * 查询详情（联表服务名/服务商名，带归属校验）
     */
    public WorkOrderVO getDetailVO(Long id, Long currentUser, Integer currentRole) {
        WorkOrderVO vo = this.baseMapper.getDetailVO(id);
        if (vo == null) {
            throw new BusinessException("工单不存在");
        }
        checkVisible(vo.getElderlyUserId(), vo.getProviderId(), vo.getAssignedAt(),
                currentUser, currentRole);
        return vo;
    }

    /**
     * 新增或更新记录（仅平台运营）
     *
     * 兜底：凡是状态已推进到 1~5（说明已进入服务商流程）但派单时间为空的记录，
     * 补上派单时间，避免历史/旁路写入的数据在服务商端「凭空消失」。
     *
     * 更新时禁止直接改 status：这条通用更新接口不校验流转条件、也不写状态日志，
     * 走这里改状态会让工单「状态与审计记录对不上」（曾经出现过状态=5 但最后一条日志停在 4）。
     * 状态一律走派单 / 接单 / 开始服务 / 完成 / 取消这些专用接口。
     */
    public boolean saveOrUpdateRecord(WorkOrder record) {
        if (record.getId() != null) {
            WorkOrder exist = this.getById(record.getId());
            if (exist == null) {
                throw new BusinessException("工单不存在");
            }
            if (record.getStatus() != null && !record.getStatus().equals(exist.getStatus())) {
                throw new BusinessException("工单状态请通过派单/接单/开始服务/完成/取消等流转接口变更");
            }
        }
        if (record.getAssignedAt() == null && WorkOrderStatus.inProviderFlow(record.getStatus())) {
            record.setAssignedAt(LocalDateTime.now());
        }
        return this.saveOrUpdate(record);
    }

    /**
     * 条件查询工单（联表返回，按身份收敛可见范围）
     *
     * <p>原实现把请求参数直接透传给 SQL：老人传任意 elderlyUserId 就能看全站订单。
     * 现在管理员以外的身份一律以自己的范围为准，请求参数只作为「筛选」而非「授权」。</p>
     */
    public List<WorkOrderVO> listVisible(Long elderlyUserId, Integer status, Long providerId,
                                         Long currentUser, Integer currentRole) {
        if (currentUser == null) {
            throw new BusinessException("未登录或登录已过期");
        }
        if (isAdmin(currentRole)) {
            return queryVO(elderlyUserId, status, providerId, null, null, null);
        }
        if (currentRole != null && currentRole == Roles.PROVIDER) {
            Long myProviderId = requireProviderId(currentUser);
            // 服务商只看平台已派给本机构的工单（assigned_at 非空）
            return queryVO(null, status, myProviderId, null, true, null);
        }
        if (currentRole != null && currentRole == Roles.FAMILY) {
            List<Long> elders = new ArrayList<>(this.baseMapper.listBoundElderly(currentUser));
            elders.add(currentUser);
            return queryVO(null, status, providerId, null, null, elders);
        }
        // 老人：只看自己的
        return queryVO(currentUser, status, providerId, null, null, null);
    }

    /**
     * 派单给员工
     */
    public boolean dispatch(Long orderId, Long staffId, Long operatorId, Integer operatorRole) {
        WorkOrder order = this.getById(orderId);
        if (order == null) {
            return false;
        }
        checkProviderOperable(order.getProviderId(), operatorId, operatorRole);
        if (staffId == null) {
            throw new BusinessException("请选择服务人员");
        }
        // 服务人员必须属于承接该工单的机构，否则 A 机构可以把单派给 B 机构的人
        Long staffProviderId = this.baseMapper.getStaffProviderId(staffId);
        if (staffProviderId == null) {
            throw new BusinessException("服务人员不存在");
        }
        if (!staffProviderId.equals(order.getProviderId())) {
            throw new BusinessException("只能派给本机构的服务人员");
        }
        if (!WorkOrderStatus.canDispatch(order.getStatus())) {
            throw new BusinessException("当前订单状态不可派单");
        }
        Integer oldStatus = order.getStatus();
        order.setStaffId(staffId);
        order.setStatus(WorkOrderStatus.DISPATCHED);
        boolean ok = this.updateById(order);
        if (ok) {
            writeLog(orderId, oldStatus, WorkOrderStatus.DISPATCHED, operatorId, operatorRole,
                    "派单给员工ID:" + staffId);
        }
        return ok;
    }

    /**
     * 开始服务（2 已派单 → 3 服务中）。
     */
    public boolean start(Long orderId, Long operatorId, Integer operatorRole) {
        WorkOrder order = this.getById(orderId);
        if (order == null) {
            return false;
        }
        checkProviderOperable(order.getProviderId(), operatorId, operatorRole);
        if (!WorkOrderStatus.canStart(order.getStatus())) {
            throw new BusinessException("仅「已派单」的工单可以开始服务");
        }
        Integer oldStatus = order.getStatus();
        order.setStatus(WorkOrderStatus.SERVING);
        boolean ok = this.updateById(order);
        if (ok) {
            writeLog(orderId, oldStatus, WorkOrderStatus.SERVING, operatorId, operatorRole, "服务人员开始服务");
        }
        return ok;
    }

    /**
     * 按社区查询工单（联表返回老人姓名/社区名/员工姓名，按身份收敛）
     */
    public List<WorkOrderVO> listByCommunity(Integer communityId, Long currentUser, Integer currentRole) {
        if (isAdmin(currentRole)) {
            return queryVO(null, null, null, communityId, null, null);
        }
        Long myProviderId = requireProviderId(currentUser);
        return queryVO(null, null, myProviderId, communityId, true, null);
    }

    /**
     * 按服务商查询工单（联表返回老人姓名/社区名/员工姓名）
     *
     * <p>业务规则：小程序下单后工单先进入平台运营的工单管理，服务商端不显示；
     * 只有平台把工单派给该服务商（assignProvider 写入 assigned_at）之后才可见。</p>
     *
     * <p>授权规则：服务商只能查自己的；传别家的 providerId 会被强制改写成本机构。</p>
     */
    public List<WorkOrderVO> listByProvider(Long providerId, Long currentUser, Integer currentRole) {
        if (isAdmin(currentRole)) {
            return queryVO(null, null, providerId, null, true, null);
        }
        Long myProviderId = requireProviderId(currentUser);
        return queryVO(null, null, myProviderId, null, true, null);
    }

    /**
     * 老人端创建工单
     *
     * <p>派单规则：</p>
     * <ul>
     *   <li>小程序「预约已上架的服务」：下单即确定服务商（providerId 非空），
     *       直接生成「待接单」(1) 并写入派单时间，服务商立刻可见；</li>
     *   <li>「发布服务需求」：未指定服务商，进入平台待分配池 (0)。</li>
     * </ul>
     *
     * @param record       前端提交的工单（金额 / 状态 / 单号 / 员工 一律以服务端为准）
     * @param currentUser  当前登录用户（网关注入 X-User-Id）
     * @param currentRole  当前角色（网关注入 X-User-Role）
     */
    public WorkOrder createOrder(WorkOrder record, Long currentUser, Integer currentRole) {
        if (currentUser == null) {
            throw new BusinessException("未登录或登录已过期");
        }
        // 1. 归属：只能给自己（老人）或已绑定老人（家属）下单
        record.setElderlyUserId(resolveOrderOwner(record.getElderlyUserId(), currentUser, currentRole));
        // 2. 金额、状态、单号、员工、派单时间全部由服务端决定，丢弃客户端传值
        record.setAmount(null);
        record.setStatus(null);
        record.setStaffId(null);
        record.setAssignedAt(null);
        record.setOrderNo(null);
        // 3. 价格只认服务商定价表
        if (record.getProviderId() != null && record.getItemId() != null) {
            BigDecimal price = this.baseMapper.getPrice(record.getProviderId(), record.getItemId());
            if (price != null) {
                record.setAmount(price);
            }
        }
        // 4. 从老人用户补全社区
        if (record.getCommunityId() == null) {
            record.setCommunityId(this.baseMapper.getCommunityId(record.getElderlyUserId()));
        }
        // 5. 时间戳 + 3 位随机数：并发下单时毫秒级时间戳可能相同，随机后缀规避重号
        record.setOrderNo("WO" + System.currentTimeMillis()
                + String.format("%03d", java.util.concurrent.ThreadLocalRandom.current().nextInt(1000)));

        boolean directAssign = record.getProviderId() != null;
        if (directAssign) {
            record.setStatus(WorkOrderStatus.PENDING_ACCEPT);
            record.setAssignedAt(LocalDateTime.now());
        } else {
            record.setStatus(WorkOrderStatus.PENDING_ASSIGN);
        }
        this.save(record);

        // 6. 记录日志
        WorkOrderLog log = new WorkOrderLog();
        log.setOrderId(record.getId());
        log.setNewStatus(record.getStatus());
        if (directAssign) {
            log.setOperatorType(1); // 平台：按「预约已上架服务」规则自动派单
            String providerName = this.baseMapper.getProviderName(record.getProviderId());
            log.setNote("小程序预约服务，系统自动派单给服务商:"
                    + (providerName != null ? providerName : record.getProviderId()));
        } else {
            log.setOperatorId(currentUser);
            log.setOperatorType(operatorType(currentRole));
            log.setNote("发布服务需求");
        }
        workOrderLogService.save(log);
        return record;
    }

    /**
     * 平台分配/改派服务商（0 → 1 待接单）
     *
     * <p>派单是服务商端可见该工单的唯一入口：写入 assigned_at 后，
     * 该服务商才能在「我的工单」看到这条订单。</p>
     */
    public boolean assignProvider(Long orderId, Long providerId, Long operatorId, Integer operatorRole) {
        if (providerId == null) {
            throw new BusinessException("请选择服务商");
        }
        WorkOrder order = this.getById(orderId);
        if (order == null) {
            return false;
        }
        Integer status = order.getStatus();
        if (!WorkOrderStatus.canAssignProvider(status)) {
            if (status != null && status == WorkOrderStatus.CANCELLED) {
                throw new BusinessException("工单已取消，无法派单");
            }
            if (status != null && (status == WorkOrderStatus.PENDING_EVALUATE
                    || status == WorkOrderStatus.COMPLETED)) {
                throw new BusinessException("工单已完成，无法派单");
            }
            throw new BusinessException("服务商已接单，如需改派请先与机构协商取消");
        }

        Long oldProviderId = order.getProviderId();
        boolean reassign = order.getAssignedAt() != null && oldProviderId != null
                && !oldProviderId.equals(providerId);

        Integer oldStatus = order.getStatus();
        order.setProviderId(providerId);
        order.setStatus(WorkOrderStatus.PENDING_ACCEPT);
        if (order.getAssignedAt() == null) {
            order.setAssignedAt(LocalDateTime.now()); // 首次派单时间；改派保留首次时间
        }
        if (reassign) {
            order.setStaffId(null); // 换了机构，原服务人员作废
        }
        boolean ok = this.updateById(order);
        if (ok) {
            writeLog(orderId, oldStatus, WorkOrderStatus.PENDING_ACCEPT, operatorId, operatorRole,
                    reassign
                            ? ("平台改派服务商ID:" + oldProviderId + " → " + providerId)
                            : ("平台分配服务商ID:" + providerId));
        }
        return ok;
    }

    /**
     * 取消订单（→ 6 已取消）。
     *
     * <p>仅允许尚未完结的工单取消：已取消(6)/已完成(5)/待评价(4) 一律拒绝；
     * 老人/家属只能取消自己的单，平台运营可代取消。</p>
     */
    public boolean cancel(Long orderId, Long operatorId, Integer operatorRole) {
        WorkOrder order = this.getById(orderId);
        if (order == null) {
            return false;
        }
        Integer status = order.getStatus();
        if (status != null && status == WorkOrderStatus.CANCELLED) {
            throw new BusinessException("工单已取消，请勿重复操作");
        }
        if (!WorkOrderStatus.canCancel(status)) {
            throw new BusinessException("工单已完成服务，无法取消");
        }
        if (!isAdmin(operatorRole)) {
            checkResidentOwns(order.getElderlyUserId(), operatorId, operatorRole);
        }
        Integer oldStatus = order.getStatus();
        order.setStatus(WorkOrderStatus.CANCELLED);
        boolean ok = this.updateById(order);
        if (ok) {
            writeLog(orderId, oldStatus, WorkOrderStatus.CANCELLED, operatorId, operatorRole, "取消订单");
        }
        return ok;
    }

    /**
     * 完成工单：服务商确认服务完成后，工单进入「待评价」(4)。
     * 评价提交后由评价流程把工单推进到「已完成」(5)。
     */
    public boolean complete(Long orderId, Long operatorId, Integer operatorRole) {
        WorkOrder order = this.getById(orderId);
        if (order == null) {
            return false;
        }
        checkProviderOperable(order.getProviderId(), operatorId, operatorRole);
        if (!WorkOrderStatus.canComplete(order.getStatus())) {
            throw new BusinessException("当前订单状态不可完成");
        }
        Integer oldStatus = order.getStatus();
        order.setStatus(WorkOrderStatus.PENDING_EVALUATE);
        boolean ok = this.updateById(order);
        if (ok) {
            writeLog(orderId, oldStatus, WorkOrderStatus.PENDING_EVALUATE, operatorId, operatorRole,
                    "服务已完成，等待用户评价");
        }
        return ok;
    }

    // ==================== 内部：归属与日志 ====================

    /**
     * 解析下单归属：管理员可指定；老人只能给自己；家属可给自己或已绑定老人
     */
    private Long resolveOrderOwner(Long declaredUserId, Long currentUser, Integer currentRole) {
        if (isAdmin(currentRole)) {
            return declaredUserId != null ? declaredUserId : currentUser;
        }
        if (currentRole != null && currentRole == Roles.FAMILY
                && declaredUserId != null && !declaredUserId.equals(currentUser)) {
            if (this.baseMapper.listBoundElderly(currentUser).contains(declaredUserId)) {
                return declaredUserId; // 家属替已绑定的老人下单
            }
            throw new SecurityException("只能为自己或已绑定的老人下单");
        }
        return currentUser;
    }

    /**
     * 可见性校验：管理员不限；服务商仅已派给本机构的单；老人仅本人；家属含已绑定老人
     */
    private void checkVisible(Long elderlyUserId, Long providerId, LocalDateTime assignedAt,
                              Long currentUser, Integer currentRole) {
        if (currentUser == null) {
            throw new BusinessException("未登录或登录已过期");
        }
        if (isAdmin(currentRole)) {
            return;
        }
        if (currentRole != null && currentRole == Roles.PROVIDER) {
            Long myProviderId = requireProviderId(currentUser);
            if (!myProviderId.equals(providerId) || assignedAt == null) {
                // 与首页/列表保持一致：未派给本机构的工单对服务商不可见
                throw new SecurityException("无权查看该工单");
            }
            return;
        }
        checkResidentOwns(elderlyUserId, currentUser, currentRole);
    }

    /**
     * 居民侧归属：老人本人，或已绑定该老人的家属
     */
    private void checkResidentOwns(Long elderlyUserId, Long currentUser, Integer currentRole) {
        if (elderlyUserId != null && elderlyUserId.equals(currentUser)) {
            return;
        }
        if (currentRole != null && currentRole == Roles.FAMILY
                && this.baseMapper.listBoundElderly(currentUser).contains(elderlyUserId)) {
            return;
        }
        throw new SecurityException("无权操作该工单");
    }

    /**
     * 服务商侧归属：管理员不限，服务商只能操作派给本机构的工单
     */
    private void checkProviderOperable(Long providerId, Long currentUser, Integer currentRole) {
        if (isAdmin(currentRole)) {
            return;
        }
        Long myProviderId = requireProviderId(currentUser);
        if (providerId == null || !myProviderId.equals(providerId)) {
            throw new SecurityException("只能操作派给本机构的工单");
        }
    }

    private Long requireProviderId(Long currentUser) {
        if (currentUser == null) {
            throw new BusinessException("未登录或登录已过期");
        }
        Long providerId = this.baseMapper.getProviderIdByUserId(currentUser);
        if (providerId == null) {
            throw new BusinessException("当前账号未绑定服务商机构");
        }
        return providerId;
    }

    /**
     * 写工单流转日志（操作人取网关注入身份，不再是查询参数）
     */
    private void writeLog(Long orderId, Integer oldStatus, Integer newStatus,
                          Long operatorId, Integer operatorRole, String note) {
        WorkOrderLog log = new WorkOrderLog();
        log.setOrderId(orderId);
        log.setOldStatus(oldStatus);
        log.setNewStatus(newStatus);
        log.setOperatorId(operatorId);
        log.setOperatorType(operatorType(operatorRole));
        log.setNote(note);
        workOrderLogService.save(log);
    }

    /**
     * 1 平台 / 2 服务商 / 3 老人或家属
     */
    private int operatorType(Integer role) {
        if (role != null && role == Roles.ADMIN) {
            return 1;
        }
        if (role != null && role == Roles.PROVIDER) {
            return 2;
        }
        return 3;
    }

    private boolean isAdmin(Integer role) {
        return role != null && role == Roles.ADMIN;
    }
}
