package com.care.service.product.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.service.product.service.entity.ServiceCategory;
import com.care.service.product.service.mapper.ServiceCategoryMapper;
import org.springframework.stereotype.Service;

/**
 * 服务分类 业务类
 *
 * <p>本实体没有额外业务规则，CRUD 直接复用 MyBatis-Plus {@code ServiceImpl}
 * 自带的 {@code getById / saveOrUpdate / removeById / list}；早前这里只是给它们
 * 起了 {@code getDetailById / saveOrUpdateRecord / removeRecordById} 的别名，
 * 属于零价值转发，已删除。</p>
 *
 * <p>保留这个 Bean 是为了给 Controller 一个统一注入入口（后续要加分类级规则时直接在这里加）。</p>
 */
@Service
public class ServiceCategoryService extends ServiceImpl<ServiceCategoryMapper, ServiceCategory> {
}