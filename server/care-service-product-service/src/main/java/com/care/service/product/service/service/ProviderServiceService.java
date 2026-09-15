package com.care.service.product.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.service.product.service.entity.ProviderService;
import com.care.service.product.service.mapper.ProviderServiceMapper;
import org.springframework.stereotype.Service;

/**
 * 服务商定价 业务类
 */
@Service
public class ProviderServiceService extends ServiceImpl<ProviderServiceMapper, ProviderService> {

    public ProviderService getDetailById(Long id) {
        return this.getById(id);
    }

    public boolean saveOrUpdateRecord(ProviderService record) {
        return this.saveOrUpdate(record);
    }

    public boolean removeRecordById(Long id) {
        return this.removeById(id);
    }
}