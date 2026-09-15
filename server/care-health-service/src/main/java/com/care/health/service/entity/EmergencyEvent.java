package com.care.health.service.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;
import java.time.LocalDateTime;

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

    /** 1一键呼叫 2跌倒检测 3健康异常 */
    @TableField(value = "event_type")
    private Integer eventType;

    /** 位置 */
    @TableField(value = "location")
    private String location;

    /** 0待处理 1处理中 2已处理 3误报 */
    @TableField(value = "status")
    private Integer status;

    /** 处理人 */
    @TableField(value = "handled_by")
    private Long handledBy;

    /** 处理时间 */
    @TableField(value = "handled_at")
    private LocalDateTime handledAt;

}
