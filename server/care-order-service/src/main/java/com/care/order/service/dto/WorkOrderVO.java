package com.care.order.service.dto;

import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * 工单详情视图对象（联表服务名/服务商名）
 */
@Data
public class WorkOrderVO {

    private Long id;
    private String orderNo;
    private Long elderlyUserId;
    private Long providerId;
    private Integer itemId;
    private Long staffId;
    private LocalDate appointmentDate;
    private String appointmentTime;
    private String address;
    private BigDecimal amount;
    private Integer status;

    /** 平台派单给服务商的时间（为空=尚未派单） */
    private LocalDateTime assignedAt;

    private String remark;
    private Integer communityId;

    /** 服务项名称 */
    private String serviceName;

    /** 服务项简介 */
    private String serviceDescription;

    /** 服务单价（下单时服务商定价） */
    private BigDecimal unitPrice;

    /** 服务商机构名称 */
    private String providerName;

    /** 老人姓名 */
    private String elderlyName;

    /** 老人手机号 */
    private String elderlyPhone;

    /** 社区名称 */
    private String communityName;

    /** 服务人员姓名 */
    private String staffName;

    /** 服务人员手机号 */
    private String staffPhone;

    /** 下单时间 */
    private LocalDateTime createTime;
}
