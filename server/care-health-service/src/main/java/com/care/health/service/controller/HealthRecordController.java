package com.care.health.service.controller;

import com.care.common.R;
import com.care.health.service.entity.HealthRecord;
import com.care.health.service.service.HealthRecordService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 健康档案 控制器
 */
@RestController
@RequestMapping("/health/healthRecord")
public class HealthRecordController {

    @Autowired
    private HealthRecordService healthRecordService;

    /**
     * 查询列表（支持按 userId 过滤）
     */
    @GetMapping("/list")
    public R<List<HealthRecord>> list(@RequestParam(required = false) Long userId) {
        return R.ok(healthRecordService.listByUser(userId));
    }

    /**
     * 根据 ID 查询详情
     */
    @GetMapping("/{id}")
    public R<HealthRecord> detail(@PathVariable Long id) {
        return R.ok(healthRecordService.getDetailById(id));
    }

    /**
     * 新增
     */
    @PostMapping("/save")
    public R<Boolean> save(@RequestBody HealthRecord record) {
        return R.ok(healthRecordService.saveOrUpdateRecord(record));
    }

    /**
     * 更新
     */
    @PutMapping("/update")
    public R<Boolean> update(@RequestBody HealthRecord record) {
        return R.ok(healthRecordService.saveOrUpdateRecord(record));
    }

    /**
     * 根据 ID 删除
     */
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Long id) {
        return R.ok(healthRecordService.removeRecordById(id));
    }
}
