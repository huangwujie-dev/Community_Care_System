package com.care.notice.service.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;

import com.care.common.BaseEntity;

/**
 * 系统配置 实体类
 */
@Data
@EqualsAndHashCode(callSuper = false)
@TableName("care_system_config")
public class SystemConfig extends BaseEntity implements java.io.Serializable {

    private static final long serialVersionUID = 1L;

    /** 主键ID */
    @TableId(value = "id", type = IdType.AUTO)
    private Integer id;

    /** 配置键 */
    @TableField(value = "config_key")
    private String configKey;

    /** 配置值 */
    @TableField(value = "config_value")
    private String configValue;

    /** 描述 */
    @TableField(value = "description")
    private String description;

}
