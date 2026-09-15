package com.care.service.product.service.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 平台服务项 实体类
 */
@Data
@TableName("care_service_item")
public class ServiceItem implements java.io.Serializable {

    private static final long serialVersionUID = 1L;

    @TableId(value = "id", type = IdType.AUTO)
    private Integer id;

    /** 分类ID */
    @TableField("category_id")
    private Integer categoryId;

    /** 服务名称 */
    @TableField("name")
    private String name;

    /** 服务说明 */
    @TableField("description")
    private String description;

    /** 计价单位 */
    @TableField("unit")
    private String unit;

    /** 状态：0下架 1上架 */
    @TableField("status")
    private Integer status;

    /** 创建时间 */
    @TableField("created_at")
    private LocalDateTime createdAt;
}