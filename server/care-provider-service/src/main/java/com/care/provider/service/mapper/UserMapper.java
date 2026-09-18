package com.care.provider.service.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.care.provider.service.entity.User;
import org.apache.ibatis.annotations.Mapper;

/**
 * 用户表 数据访问层（服务商入驻时创建账号）
 */
@Mapper
public interface UserMapper extends BaseMapper<User> {
}
