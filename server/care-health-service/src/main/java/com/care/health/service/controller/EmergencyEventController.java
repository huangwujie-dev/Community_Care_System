package com.care.health.service.controller;

import com.care.common.R;
import com.care.health.service.entity.EmergencyEvent;
import com.care.health.service.service.EmergencyEventService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 紧急求助事件 控制器
 *
 * <p>触发人取网关注入的 X-User-Id；列表按归属过滤（老人只看自己的，家属可看已绑定老人的）。</p>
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
    public R<List<EmergencyEvent>> list(@RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                                         @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(emergencyEventService.listVisible(currentUser, currentRole));
    }

    /**
     * 根据 ID 查询详情
     */
    @GetMapping("/{id}")
    public R<EmergencyEvent> detail(@PathVariable Long id,
                                     @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                                     @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(emergencyEventService.getDetailById(id, currentUser, currentRole));
    }

    /**
     * 新增求助（一键呼叫）
     */
    @PostMapping("/save")
    public R<EmergencyEvent> save(@RequestBody EmergencyEvent record,
                                   @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                                   @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(emergencyEventService.saveRecord(record, currentUser, currentRole));
    }

    /**
     * 更新（处置状态，服务商/平台）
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
