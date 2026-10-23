package com.care.health.service.controller;

import com.care.common.R;
import com.care.health.service.entity.HealthRecord;
import com.care.health.service.service.HealthRecordService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 健康档案 控制器
 *
 * <p>身份一律取网关注入的 X-User-Id / X-User-Role，归属校验在 Service 层完成
 * （本人 / 已绑定家属 / 平台运营）。</p>
 */
@RestController
@RequestMapping("/health/healthRecord")
public class HealthRecordController {

    @Autowired
    private HealthRecordService healthRecordService;

    /**
     * 查询列表（可按 userId 过滤；不传时非管理员只返回自己的）
     */
    @GetMapping("/list")
    public R<List<HealthRecord>> list(@RequestParam(required = false) Long userId,
                                       @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                                       @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(healthRecordService.listByUser(userId, currentUser, currentRole));
    }

    /**
     * 根据 ID 查询详情
     */
    @GetMapping("/{id}")
    public R<HealthRecord> detail(@PathVariable Long id,
                                   @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                                   @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(healthRecordService.getDetailById(id, currentUser, currentRole));
    }

    /**
     * 新增
     */
    @PostMapping("/save")
    public R<Boolean> save(@RequestBody HealthRecord record,
                            @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                            @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(healthRecordService.saveOrUpdateRecord(record, currentUser, currentRole));
    }

    /**
     * 更新
     */
    @PutMapping("/update")
    public R<Boolean> update(@RequestBody HealthRecord record,
                              @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                              @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(healthRecordService.saveOrUpdateRecord(record, currentUser, currentRole));
    }

    /**
     * 根据 ID 删除
     */
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Long id,
                              @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                              @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(healthRecordService.removeRecordById(id, currentUser, currentRole));
    }
}
