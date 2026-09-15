package com.care.health.service.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;
import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 健康档案 实体类
 */
@Data
@EqualsAndHashCode(callSuper = false)
@TableName("care_health_record")
public class HealthRecord implements java.io.Serializable {

    private static final long serialVersionUID = 1L;

    /** 主键ID */
    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 老人用户ID */
    @TableField(value = "user_id")
    private Long userId;

    /** 记录日期 */
    @TableField(value = "record_date")
    private LocalDate recordDate;

    /** 身高cm */
    @TableField(value = "height")
    private BigDecimal height;

    /** 体重kg */
    @TableField(value = "weight")
    private BigDecimal weight;

    /** 血压 收缩压/舒张压 */
    @TableField(value = "blood_pressure")
    private String bloodPressure;

    /** 血糖 */
    @TableField(value = "blood_sugar")
    private BigDecimal bloodSugar;

    /** 心率 */
    @TableField(value = "heart_rate")
    private Integer heartRate;

    /** 备注 */
    @TableField(value = "notes")
    private String notes;

}
