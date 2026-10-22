package com.care.health.service.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * 紧急求助事件 实体类
 */
@Data
@EqualsAndHashCode(callSuper = false)
@TableName("care_emergency_event")
public class EmergencyEvent implements java.io.Serializable {

    private static final long serialVersionUID = 1L;

    /** 主键ID */
    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 触发用户 */
    @TableField(value = "user_id")
    private Long userId;

    /** 位置 */
    @TableField(value = "location")
    private String location;

    /** 0待处理 1处理中 2已处理 3误报 */
    @TableField(value = "status")
    private Integer status;

}
