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
    private String remark;
    private Integer communityId;

    /** 服务项名称 */
    private String serviceName;

    /** 服务商机构名称 */
    private String providerName;

    /** 下单时间 */
    private LocalDateTime createTime;
}
