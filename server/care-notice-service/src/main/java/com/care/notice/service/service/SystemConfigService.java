package com.care.notice.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.notice.service.entity.SystemConfig;
import com.care.notice.service.mapper.SystemConfigMapper;
import org.springframework.stereotype.Service;

/**
 * 系统配置 业务服务层
 */
/**
 * 系统配置 业务服务层
 *
 * <p>无额外业务规则，CRUD 直接用 MyBatis-Plus {@code ServiceImpl} 自带方法；
 * 原先的 {@code getDetailById / saveOrUpdateRecord / removeRecordById}
 * 只是这些方法的别名转发，已删除。</p>
 */
@Service
public class SystemConfigService extends ServiceImpl<SystemConfigMapper, SystemConfig> {
}
