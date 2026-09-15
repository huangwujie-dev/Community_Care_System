package com.care.service.product.service.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.care.service.product.service.entity.ServiceCategory;
import org.apache.ibatis.annotations.Mapper;

/**
 * 服务分类 Mapper
 */
@Mapper
public interface ServiceCategoryMapper extends BaseMapper<ServiceCategory> {
}