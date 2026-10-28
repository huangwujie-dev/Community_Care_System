package com.care.service.product.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.service.product.service.entity.ServiceItem;
import com.care.service.product.service.mapper.ServiceItemMapper;
import org.springframework.stereotype.Service;

/**
 * 服务项 业务类
 *
 * <p>无额外业务规则，CRUD 直接用 MyBatis-Plus {@code ServiceImpl} 自带方法；
 * 原先的 {@code getDetailById / saveOrUpdateRecord / removeRecordById}
 * 只是这些方法的别名转发，已删除。</p>
 */
@Service
public class ServiceItemService extends ServiceImpl<ServiceItemMapper, ServiceItem> {
}