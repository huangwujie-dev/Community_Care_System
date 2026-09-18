package com.care.notice.service.controller;

import com.care.common.R;
import com.care.notice.service.entity.Notification;
import com.care.notice.service.service.NotificationService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 通知消息 控制器
 */
@RestController
@RequestMapping("/notice/notification")
public class NotificationController {

    @Autowired
    private NotificationService notificationService;

    /**
     * 查询列表
     */
    @GetMapping("/list")
    public R<List<Notification>> list() {
        return R.ok(notificationService.list());
    }

    /**
     * 根据 ID 查询详情
     */
    @GetMapping("/{id}")
    public R<Notification> detail(@PathVariable Long id) {
        return R.ok(notificationService.getDetailById(id));
    }

    /**
     * 新增
     */
    @PostMapping("/save")
    public R<Boolean> save(@RequestBody Notification record) {
        return R.ok(notificationService.saveOrUpdateRecord(record));
    }

    /**
     * 更新
     */
    @PutMapping("/update")
    public R<Boolean> update(@RequestBody Notification record) {
        return R.ok(notificationService.saveOrUpdateRecord(record));
    }

    /**
     * 根据 ID 删除
     */
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Long id) {
        return R.ok(notificationService.removeRecordById(id));
    }
}
