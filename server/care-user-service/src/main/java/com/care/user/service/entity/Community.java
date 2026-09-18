package com.care.user.service.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 社区表 实体类
 */
@Data
@TableName("care_community")
public class Community implements java.io.Serializable {

    private static final long serialVersionUID = 1L;

    @TableId(value = "id", type = IdType.AUTO)
    private Integer id;

    /** 社区名称 */
    @TableField("name")
    private String name;

    /** 所属区域/街道 */
    @TableField("district")
    private String district;

    /** 社区地址 */
    @TableField("address")
    private String address;

    /** 创建时间 */
    @TableField("created_at")
    private LocalDateTime createdAt;
}
