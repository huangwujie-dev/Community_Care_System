package com.care.notice.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.notice.service.entity.SystemConfig;
import com.care.notice.service.mapper.SystemConfigMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * 系统配置 业务服务层
 */
@Slf4j
@Service
public class SystemConfigService extends ServiceImpl<SystemConfigMapper, SystemConfig> {

    /**
     * 根据 ID 查询详情
     */
    public SystemConfig getDetailById(Integer id) {
        return this.getById(id);
    }

    /**
     * 新增或更新记录
     */
    public boolean saveOrUpdateRecord(SystemConfig record) {
        return this.saveOrUpdate(record);
    }

    /**
     * 根据 ID 删除记录
     */
    public boolean removeRecordById(Integer id) {
        return this.removeById(id);
    }
}
