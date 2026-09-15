package com.care.order.service.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;


/**
 * 工单状态日志 实体类
 */
@Data
@EqualsAndHashCode(callSuper = false)
@TableName("care_work_order_log")
public class WorkOrderLog implements java.io.Serializable {

    private static final long serialVersionUID = 1L;

    /** 主键ID */
    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 工单ID */
    @TableField(value = "order_id")
    private Long orderId;

    /** 原状态 */
    @TableField(value = "old_status")
    private Integer oldStatus;

    /** 新状态 */
    @TableField(value = "new_status")
    private Integer newStatus;

    /** 操作人 */
    @TableField(value = "operator_id")
    private Long operatorId;

    /** 1平台 2服务商 3老人/家属 */
    @TableField(value = "operator_type")
    private Integer operatorType;

    /** 备注 */
    @TableField(value = "note")
    private String note;

}
