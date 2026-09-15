package com.care.service.product.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.service.product.service.entity.ServiceCategory;
import com.care.service.product.service.mapper.ServiceCategoryMapper;
import org.springframework.stereotype.Service;

/**
 * 服务分类 业务类
 */
@Service
public class ServiceCategoryService extends ServiceImpl<ServiceCategoryMapper, ServiceCategory> {

    public ServiceCategory getDetailById(Integer id) {
        return this.getById(id);
    }

    public boolean saveOrUpdateRecord(ServiceCategory record) {
        return this.saveOrUpdate(record);
    }

    public boolean removeRecordById(Integer id) {
        return this.removeById(id);
    }
}