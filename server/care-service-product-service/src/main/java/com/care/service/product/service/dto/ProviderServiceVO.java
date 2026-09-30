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

    /**
     * 销量：该服务商该服务项下"未取消"的工单数（care_work_order.status &lt;&gt; 6）
     * 小程序服务预约卡片展示用
     */
    private Integer salesCount;

    /** 服务商机构名称（审核列表用） */
    private String providerName;

    /** 审核备注 */
    private String auditRemark;

    /**
     * 服务照片相对路径 JSON 数组字符串，如 ["/upload/service/2026/09/x.jpg"]。
     * 第一张为封面；前端用 FILE_BASE_URL 拼接完整 URL
     */
    private String images;

    /**
     * 是否可服务用户所选小区（1=是 0=否/null=未传小区）。
     * 传 communityName 时输出：FIND_IN_SET(小区名, care_provider.service_area)。
     * 小程序端用它判断「你所在社区暂无服务内容」提示。
     */
    private Integer nearby;
}
