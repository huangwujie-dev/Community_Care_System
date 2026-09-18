package com.care.service.product.service.dto;

import lombok.Data;

import java.math.BigDecimal;

/**
 * 服务商服务（定价 + 平台服务项信息）视图对象
 */
@Data
public class ProviderServiceVO implements java.io.Serializable {

    private static final long serialVersionUID = 1L;

    /** 定价记录ID */
    private Long id;

    /** 服务商ID */
    private Long providerId;

    /** 服务项ID */
    private Integer itemId;

    /** 服务项所属分类ID（来自 care_service_item.category_id，小程序端按分类筛选用） */
    private Integer categoryId;

    /** 服务项名称（来自 care_service_item.name） */
    private String name;

    /** 服务项描述 */
    private String description;

    /** 计价单位 */
    private String unit;

    /** 服务商售价 */
    private BigDecimal price;

    /** 状态：0下架 1上架 2待审核 3审核拒绝 */
    private Integer status;

    /** 服务商机构名称（审核列表用） */
    private String providerName;

    /** 审核备注 */
    private String auditRemark;
}
