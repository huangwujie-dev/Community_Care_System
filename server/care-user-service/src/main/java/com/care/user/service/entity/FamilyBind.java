package com.care.user.service.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;


/**
 * 家属绑定关系 实体类
 */
@Data
@EqualsAndHashCode(callSuper = false)
@TableName("care_family_bind")
public class FamilyBind implements java.io.Serializable {

    private static final long serialVersionUID = 1L;

    /** 主键ID */
    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 老人用户ID */
    @TableField(value = "elderly_user_id")
    private Long elderlyUserId;

    /** 家属用户ID */
    @TableField(value = "family_user_id")
    private Long familyUserId;

    /** 关系：子女、配偶等 */
    @TableField(value = "relation")
    private String relation;

    /** 是否主联系人 */
    @TableField(value = "is_primary")
    private Integer isPrimary;

}
