package com.care.service.product.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.service.product.service.entity.ServiceItem;
import com.care.service.product.service.mapper.ServiceItemMapper;
import org.springframework.stereotype.Service;

/**
 * 服务项 业务类
 */
@Service
public class ServiceItemService extends ServiceImpl<ServiceItemMapper, ServiceItem> {

    public ServiceItem getDetailById(Integer id) {
        return this.getById(id);
    }

    public boolean saveOrUpdateRecord(ServiceItem record) {
        return this.saveOrUpdate(record);
    }

    public boolean removeRecordById(Integer id) {
        return this.removeById(id);
    }
}