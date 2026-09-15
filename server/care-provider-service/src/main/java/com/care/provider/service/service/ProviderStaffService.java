package com.care.provider.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.provider.service.entity.ProviderStaff;
import com.care.provider.service.mapper.ProviderStaffMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * 服务人员表 业务服务层
 */
@Slf4j
@Service
public class ProviderStaffService extends ServiceImpl<ProviderStaffMapper, ProviderStaff> {

    /**
     * 根据 ID 查询详情
     */
    public ProviderStaff getDetailById(Long id) {
        return this.getById(id);
    }

    /**
     * 新增或更新记录
     */
    public boolean saveOrUpdateRecord(ProviderStaff record) {
        return this.saveOrUpdate(record);
    }

    /**
     * 根据 ID 删除记录
     */
    public boolean removeRecordById(Long id) {
        return this.removeById(id);
    }
}
