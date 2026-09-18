package com.care.notice.service.controller;

import com.care.common.R;
import com.care.notice.service.entity.SystemConfig;
import com.care.notice.service.service.SystemConfigService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 系统配置 控制器
 */
@RestController
@RequestMapping("/notice/systemConfig")
public class SystemConfigController {

    @Autowired
    private SystemConfigService systemConfigService;

    /**
     * 查询列表
     */
    @GetMapping("/list")
    public R<List<SystemConfig>> list() {
        return R.ok(systemConfigService.list());
    }

    /**
     * 根据 ID 查询详情
     */
    @GetMapping("/{id}")
    public R<SystemConfig> detail(@PathVariable Integer id) {
        return R.ok(systemConfigService.getDetailById(id));
    }

    /**
     * 新增
     */
    @PostMapping("/save")
    public R<Boolean> save(@RequestBody SystemConfig record) {
        return R.ok(systemConfigService.saveOrUpdateRecord(record));
    }

    /**
     * 更新
     */
    @PutMapping("/update")
    public R<Boolean> update(@RequestBody SystemConfig record) {
        return R.ok(systemConfigService.saveOrUpdateRecord(record));
    }

    /**
     * 根据 ID 删除
     */
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Integer id) {
        return R.ok(systemConfigService.removeRecordById(id));
    }
}
