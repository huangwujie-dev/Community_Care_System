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
 */
@RestController
@RequestMapping("/order/workOrder")
public class WorkOrderController {

    @Autowired
    private WorkOrderService workOrderService;

    /**
     * 查询列表（支持按老人/状态/服务商过滤）
     */
    @GetMapping("/list")
    public R<List<WorkOrderVO>> list(@RequestParam(required = false) Long elderlyUserId,
                                   @RequestParam(required = false) Integer status,
                                   @RequestParam(required = false) Long providerId) {
        return R.ok(workOrderService.listByCondition(elderlyUserId, status, providerId));
    }

    /**
     * 根据 ID 查询详情（联表服务名/服务商名）
     */
    @GetMapping("/{id}")
    public R<WorkOrderVO> detail(@PathVariable Long id) {
        return R.ok(workOrderService.getDetailVO(id));
    }

    /**
     * 新增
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
     * 服务商派单给员工（服务商 3 / 平台 9）
     */
    @RequireRole({Roles.PROVIDER, Roles.ADMIN})
    @PostMapping("/dispatch/{orderId}")
    public R<Boolean> dispatch(@PathVariable Long orderId, @RequestParam Long staffId, @RequestParam(required = false) Long operatorId) {
        try {
            return R.ok(workOrderService.dispatch(orderId, staffId, operatorId));
        } catch (RuntimeException e) {
            return R.error(400, e.getMessage());
        }
    }

    /**
     * 平台分配服务商（0 → 1 待接单，仅平台管理员）
     *
     * 这是工单进入服务商端的唯一入口：派单成功后服务商才能在「我的工单」看到该工单。
     */
    @RequireRole({Roles.ADMIN})
    @PostMapping("/assignProvider/{orderId}")
    public R<Boolean> assignProvider(@PathVariable Long orderId, @RequestParam Long providerId, @RequestParam(required = false) Long operatorId) {
        try {
            return R.ok(workOrderService.assignProvider(orderId, providerId, operatorId));
        } catch (RuntimeException e) {
            return R.error(400, e.getMessage());
        }
    }

    /**
     * 取消订单（老人/家属在小程序取消，平台管理员可代取消）
     */
    @RequireRole({Roles.ELDERLY, Roles.FAMILY, Roles.ADMIN})
    @PostMapping("/cancel/{orderId}")
    public R<Boolean> cancel(@PathVariable Long orderId, @RequestParam(required = false) Long operatorId) {
        return R.ok(workOrderService.cancel(orderId, operatorId));
    }

    /**
     * 按社区查询工单列表
     */
    @GetMapping("/listByCommunity/{communityId}")
    public R<List<WorkOrderVO>> listByCommunity(@PathVariable Integer communityId) {
        return R.ok(workOrderService.listByCommunity(communityId));
    }

    /**
     * 按服务商查询工单列表
     */
    @GetMapping("/listByProvider/{providerId}")
    public R<List<WorkOrderVO>> listByProvider(@PathVariable Long providerId) {
        return R.ok(workOrderService.listByProvider(providerId));
    }

    /**
     * 老人端创建工单（老人 1 / 家属 2；平台 9 可代下单）
     */
    @RequireRole({Roles.ELDERLY, Roles.FAMILY, Roles.ADMIN})
    @PostMapping("/createOrder")
    public R<WorkOrder> createOrder(@RequestBody WorkOrder record) {
        return R.ok(workOrderService.createOrder(record));
    }

    /**
     * 开始服务（2 已派单 → 3 服务中，服务商 3 / 平台 9）
     */
    @RequireRole({Roles.PROVIDER, Roles.ADMIN})
    @PostMapping("/start/{orderId}")
    public R<Boolean> start(@PathVariable Long orderId, @RequestParam(required = false) Long operatorId) {
        try {
            return R.ok(workOrderService.start(orderId, operatorId));
        } catch (RuntimeException e) {
            return R.error(400, e.getMessage());
        }
    }

    /**
     * 服务商完成工单
     */
    @PostMapping("/complete/{orderId}")
    public R<Boolean> complete(@PathVariable Long orderId, @RequestParam(required = false) Long operatorId) {
        try {
            return R.ok(workOrderService.complete(orderId, operatorId));
        } catch (RuntimeException e) {
            return R.error(400, e.getMessage());
        }
    }
}
