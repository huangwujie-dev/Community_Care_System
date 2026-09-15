package com.care.provider.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.provider.service.entity.Provider;
import com.care.provider.service.mapper.ProviderMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * 服务商表 业务服务层
 */
@Slf4j
@Service
public class ProviderService extends ServiceImpl<ProviderMapper, Provider> {

    /**
     * 根据 ID 查询详情
     */
    public Provider getDetailById(Long id) {
        return this.getById(id);
    }

    /**
     * 新增或更新记录
     */
    public boolean saveOrUpdateRecord(Provider record) {
        return this.saveOrUpdate(record);
    }

    /**
     * 根据 ID 删除记录
     */
    public boolean removeRecordById(Long id) {
        return this.removeById(id);
    }

    /**
     * 审核服务商
     */
    public boolean audit(Long id, Integer status, String remark) {
        Provider provider = this.getById(id);
        if (provider == null) return false;
        provider.setStatus(status);
        provider.setAuditRemark(remark);
        return this.updateById(provider);
    }
}
