package com.care.order.service.controller;

import com.care.common.R;
import com.care.common.security.RequireRole;
import com.care.common.security.Roles;
import com.care.order.service.dto.WorkOrderVO;
import com.care.order.service.entity.WorkOrder;
import com.care.order.service.service.WorkOrderService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 工单/订单表 控制器
 *
 * <p>操作人一律取网关注入的 X-User-Id，不再接受 {@code ?operatorId=} 查询参数
 * （客户端随便填就能伪造流转日志）。归属与金额规则在 Service 层集中校验。</p>
 */
@RestController
@RequestMapping("/order/workOrder")
public class WorkOrderController {

    @Autowired
    private WorkOrderService workOrderService;

    /**
     * 查询列表（结果按当前身份收敛：老人只看自己的，服务商只看派给本机构的）
     */
    @GetMapping("/list")
    public R<List<WorkOrderVO>> list(@RequestParam(required = false) Long elderlyUserId,
                                     @RequestParam(required = false) Integer status,
                                     @RequestParam(required = false) Long providerId,
                                     @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                                     @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(workOrderService.listVisible(elderlyUserId, status, providerId, currentUser, currentRole));
    }

    /**
     * 根据 ID 查询详情（联表服务名/服务商名）
     */
    @GetMapping("/{id}")
    public R<WorkOrderVO> detail(@PathVariable Long id,
                                  @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                                  @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(workOrderService.getDetailVO(id, currentUser, currentRole));
    }

    /**
     * 新增（仅平台运营；客户端下单请走 /createOrder）
     */
    @PostMapping("/save")
    public R<Boolean> save(@RequestBody WorkOrder record) {
        return R.ok(workOrderService.saveOrUpdateRecord(record));
    }

    /**
     * 更新（仅平台管理员；评价后的工单推进由评价服务内部完成，不再依赖此接口）
     */
    @RequireRole({Roles.ADMIN})
    @PutMapping("/update")
    public R<Boolean> update(@RequestBody WorkOrder record) {
        return R.ok(workOrderService.saveOrUpdateRecord(record));
    }

    /**
     * 根据 ID 删除（仅平台管理员）
     */
    @RequireRole({Roles.ADMIN})
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Long id) {
        return R.ok(workOrderService.removeRecordById(id));
    }

    /**
     * 服务商派单给员工（服务商 3 / 平台 9；员工必须属于本机构）
     */
    @RequireRole({Roles.PROVIDER, Roles.ADMIN})
    @PostMapping("/dispatch/{orderId}")
    public R<Boolean> dispatch(@PathVariable Long orderId,
                                @RequestParam Long staffId,
                                @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                                @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(workOrderService.dispatch(orderId, staffId, currentUser, currentRole));
    }

    /**
     * 平台分配服务商（0 → 1 待接单，仅平台管理员）
     *
     * 这是工单进入服务商端的唯一入口：派单成功后服务商才能在「我的工单」看到该工单。
     */
    @RequireRole({Roles.ADMIN})
    @PostMapping("/assignProvider/{orderId}")
    public R<Boolean> assignProvider(@PathVariable Long orderId,
                                      @RequestParam Long providerId,
                                      @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                                      @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(workOrderService.assignProvider(orderId, providerId, currentUser, currentRole));
    }

    /**
     * 取消订单（老人/家属取消自己的单，平台管理员可代取消）
     */
    @RequireRole({Roles.ELDERLY, Roles.FAMILY, Roles.ADMIN})
    @PostMapping("/cancel/{orderId}")
    public R<Boolean> cancel(@PathVariable Long orderId,
                              @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                              @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(workOrderService.cancel(orderId, currentUser, currentRole));
    }

    /**
     * 按社区查询工单列表
     */
    @GetMapping("/listByCommunity/{communityId}")
    public R<List<WorkOrderVO>> listByCommunity(@PathVariable Integer communityId,
                                                 @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                                                 @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(workOrderService.listByCommunity(communityId, currentUser, currentRole));
    }

    /**
     * 按服务商查询工单列表
     */
    @GetMapping("/listByProvider/{providerId}")
    public R<List<WorkOrderVO>> listByProvider(@PathVariable Long providerId,
                                                @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                                                @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(workOrderService.listByProvider(providerId, currentUser, currentRole));
    }

    /**
     * 老人端创建工单（老人 1 / 家属 2；平台 9 可代下单）
     */
    @RequireRole({Roles.ELDERLY, Roles.FAMILY, Roles.ADMIN})
    @PostMapping("/createOrder")
    public R<WorkOrder> createOrder(@RequestBody WorkOrder record,
                                     @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                                     @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(workOrderService.createOrder(record, currentUser, currentRole));
    }

    /**
     * 开始服务（2 已派单 → 3 服务中，服务商 3 / 平台 9）
     */
    @RequireRole({Roles.PROVIDER, Roles.ADMIN})
    @PostMapping("/start/{orderId}")
    public R<Boolean> start(@PathVariable Long orderId,
                             @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                             @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(workOrderService.start(orderId, currentUser, currentRole));
    }

    /**
     * 服务商完成工单（3 服务中 → 4 待评价）
     */
    @RequireRole({Roles.PROVIDER, Roles.ADMIN})
    @PostMapping("/complete/{orderId}")
    public R<Boolean> complete(@PathVariable Long orderId,
                                @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                                @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(workOrderService.complete(orderId, currentUser, currentRole));
    }
}
