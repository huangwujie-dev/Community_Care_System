package com.care.health.service.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;
import java.time.LocalDateTime;

/**
 * 紧急联系人 实体类
 */
@Data
@EqualsAndHashCode(callSuper = false)
@TableName("care_emergency_contact")
public class EmergencyContact implements java.io.Serializable {

    private static final long serialVersionUID = 1L;

    /** 主键ID */
    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 绑定人（老人） */
    @TableField(value = "user_id")
    private Long userId;

    /** 联系人称呼 */
    @TableField(value = "name")
    private String name;

    /** 联系人手机号 */
    @TableField(value = "phone")
    private String phone;

    /** 与本人关系 */
    @TableField(value = "relation")
    private String relation;

    /** 展示顺序 */
    @TableField(value = "sort_order")
    private Integer sortOrder;

    /** 创建时间 */
    @TableField(value = "created_at")
    private LocalDateTime createdAt;

}
