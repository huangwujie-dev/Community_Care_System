package com.care.notice.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.notice.service.entity.Notification;
import com.care.notice.service.mapper.NotificationMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * 通知消息 业务服务层
 */
@Slf4j
@Service
public class NotificationService extends ServiceImpl<NotificationMapper, Notification> {

    /**
     * 根据 ID 查询详情
     */
    public Notification getDetailById(Long id) {
        return this.getById(id);
    }

    /**
     * 新增或更新记录
     */
    public boolean saveOrUpdateRecord(Notification record) {
        return this.saveOrUpdate(record);
    }

    /**
     * 根据 ID 删除记录
     */
    public boolean removeRecordById(Long id) {
        return this.removeById(id);
    }
}
