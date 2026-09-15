package com.care.service.product.service.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 服务商服务定价 实体类
 */
@Data
@TableName("care_provider_service")
public class ProviderService implements java.io.Serializable {

    private static final long serialVersionUID = 1L;

    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 服务商ID */
    @TableField("provider_id")
    private Long providerId;

    /** 服务项ID */
    @TableField("item_id")
    private Integer itemId;

    /** 售价 */
    @TableField("price")
    private BigDecimal price;

    /** 状态：0下架 1上架 */
    @TableField("status")
    private Integer status;

    /** 创建时间 */
    @TableField("created_at")
    private LocalDateTime createdAt;

    /** 更新时间 */
    @TableField("updated_at")
    private LocalDateTime updatedAt;
}