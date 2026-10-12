package com.care.health.service.entity;

import com.baomidou.mybatisplus.annotation.FieldStrategy;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.fasterxml.jackson.annotation.JsonFormat;
import lombok.Data;
import lombok.EqualsAndHashCode;
import java.math.BigDecimal;
import java.time.LocalDateTime;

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

    /** 记录时间（精确到分） */
    @JsonFormat(pattern = "yyyy-MM-dd HH:mm")
    @TableField(value = "record_date", updateStrategy = FieldStrategy.ALWAYS)
    private LocalDateTime recordDate;

    /** 身高cm */
    @TableField(value = "height")
    private BigDecimal height;

    /** 体重kg */
    @TableField(value = "weight")
    private BigDecimal weight;

    /** 血压 收缩压/舒张压 */
    @TableField(value = "blood_pressure", updateStrategy = FieldStrategy.ALWAYS)
    private String bloodPressure;

    /** 血糖 */
    @TableField(value = "blood_sugar", updateStrategy = FieldStrategy.ALWAYS)
    private BigDecimal bloodSugar;

    /** 心率 */
    @TableField(value = "heart_rate", updateStrategy = FieldStrategy.ALWAYS)
    private Integer heartRate;

    /** 备注 */
    @TableField(value = "notes", updateStrategy = FieldStrategy.ALWAYS)
    private String notes;

}
