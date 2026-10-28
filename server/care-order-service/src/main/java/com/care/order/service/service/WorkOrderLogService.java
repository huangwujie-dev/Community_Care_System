package com.care.order.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.order.service.entity.WorkOrderLog;
import com.care.order.service.mapper.WorkOrderLogMapper;
import org.springframework.stereotype.Service;

/**
 * 工单状态日志 业务服务层
 */
/**
 * 工单状态日志 业务服务层
 *
 * <p>日志只有「写 + 查」，没有额外规则，CRUD 直接用 MyBatis-Plus {@code ServiceImpl}
 * 自带方法；原先的 {@code getDetailById / saveOrUpdateRecord / removeRecordById}
 * 只是这些方法的别名转发，已删除。</p>
 */
@Service
public class WorkOrderLogService extends ServiceImpl<WorkOrderLogMapper, WorkOrderLog> {
}
