package com.care.health.service.controller;

import com.care.common.R;
import com.care.health.service.entity.EmergencyEvent;
import com.care.health.service.service.EmergencyEventService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 紧急求助事件 控制器
 */
@RestController
@RequestMapping("/health/emergencyEvent")
public class EmergencyEventController {

    @Autowired
    private EmergencyEventService emergencyEventService;

    /**
     * 查询列表
     */
    @GetMapping("/list")
    public R<List<EmergencyEvent>> list() {
        return R.ok(emergencyEventService.list());
    }

    /**
     * 根据 ID 查询详情
     */
    @GetMapping("/{id}")
    public R<EmergencyEvent> detail(@PathVariable Long id) {
        return R.ok(emergencyEventService.getDetailById(id));
    }

    /**
     * 新增
     */
    @PostMapping("/save")
    public R<Boolean> save(@RequestBody EmergencyEvent record) {
        return R.ok(emergencyEventService.saveOrUpdateRecord(record));
    }

    /**
     * 更新
     */
    @PutMapping("/update")
    public R<Boolean> update(@RequestBody EmergencyEvent record) {
        return R.ok(emergencyEventService.saveOrUpdateRecord(record));
    }

    /**
     * 根据 ID 删除
     */
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Long id) {
        return R.ok(emergencyEventService.removeRecordById(id));
    }
}
