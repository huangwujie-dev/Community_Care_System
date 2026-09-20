package com.care.order.service.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import com.care.common.BaseEntity;

/**
 * 工单/订单表 实体类
 */
@Data
@EqualsAndHashCode(callSuper = false)
@TableName("care_work_order")
public class WorkOrder extends BaseEntity implements java.io.Serializable {

    private static final long serialVersionUID = 1L;

    /** 工单ID */
    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 工单编号 */
    @TableField(value = "order_no")
    private String orderNo;

    /** 老人用户ID */
    @TableField(value = "elderly_user_id")
    private Long elderlyUserId;

    /** 分配服务商 */
    @TableField(value = "provider_id")
    private Long providerId;

    /** 服务项ID */
    @TableField(value = "item_id")
    private Integer itemId;

    /** 分配服务人员 */
    @TableField(value = "staff_id")
    private Long staffId;

    /** 预约日期 */
    @TableField(value = "appointment_date")
    private LocalDate appointmentDate;

    /** 预约时段 */
    @TableField(value = "appointment_time")
    private String appointmentTime;

    /** 服务地址 */
    @TableField(value = "address")
    private String address;

    /** 订单金额 */
    @TableField(value = "amount")
    private BigDecimal amount;

    /** 0待分配 1待接单 2已接单 3服务中 4待评价 5已完成 6已取消 */
    @TableField(value = "status")
    private Integer status;

    /** 平台派单给服务商的时间；为空表示平台尚未派单，服务商端不可见 */
    @TableField(value = "assigned_at")
    private LocalDateTime assignedAt;

    /** 备注 */
    @TableField(value = "remark")
    private String remark;

    /** 社区ID */
    @TableField(value = "community_id")
    private Integer communityId;

}
