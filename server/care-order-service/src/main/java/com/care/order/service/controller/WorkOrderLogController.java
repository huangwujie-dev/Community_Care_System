package com.care.order.service.controller;

import com.care.common.R;
import com.care.order.service.entity.WorkOrderLog;
import com.care.order.service.service.WorkOrderLogService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 工单状态日志 控制器
 */
@RestController
@RequestMapping("/order/workOrderLog")
public class WorkOrderLogController {

    @Autowired
    private WorkOrderLogService workOrderLogService;

    /**
     * 查询列表
     */
    @GetMapping("/list")
    public R<List<WorkOrderLog>> list() {
        return R.ok(workOrderLogService.list());
    }

    /**
     * 根据 ID 查询详情
     */
    @GetMapping("/{id}")
    public R<WorkOrderLog> detail(@PathVariable Long id) {
        return R.ok(workOrderLogService.getDetailById(id));
    }

    /**
     * 新增
     */
    @PostMapping("/save")
    public R<Boolean> save(@RequestBody WorkOrderLog record) {
        return R.ok(workOrderLogService.saveOrUpdateRecord(record));
    }

    /**
     * 更新
     */
    @PutMapping("/update")
    public R<Boolean> update(@RequestBody WorkOrderLog record) {
        return R.ok(workOrderLogService.saveOrUpdateRecord(record));
    }

    /**
     * 根据 ID 删除
     */
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Long id) {
        return R.ok(workOrderLogService.removeRecordById(id));
    }
}
