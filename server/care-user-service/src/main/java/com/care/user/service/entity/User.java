package com.care.user.service.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;
import lombok.EqualsAndHashCode;

import com.care.common.BaseEntity;

/**
 * 用户表 实体类
 */
@Data
@EqualsAndHashCode(callSuper = false)
@TableName("care_user")
public class User extends BaseEntity implements java.io.Serializable {

    private static final long serialVersionUID = 1L;

    /** 用户ID */
    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 手机号（登录账号） */
    @TableField(value = "phone")
    private String phone;

    /** 登录密码（只写不读：接口返回时不序列化，避免密码外泄） */
    @TableField(value = "password_hash")
    @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
    private String passwordHash;

    /** 真实姓名 */
    @TableField(value = "real_name")
    private String realName;

    /** 头像URL */
    @TableField(value = "avatar")
    private String avatar;

    /** 身份证号 */
    @TableField(value = "id_card")
    private String idCard;

    /** 性别：0未填写 1男 2女（小程序「设置」可改；填了身份证会自动按第 17 位推断） */
    @TableField(value = "gender")
    private Integer gender;

    /** 角色：1老人 2家属 3服务商管理员 4服务人员 9平台管理员 */
    @TableField(value = "role")
    private Integer role;

    /** 状态：0禁用 1正常 2待认证 */
    @TableField(value = "status")
    private Integer status;

    /** 所属社区ID */
    @TableField(value = "community_id")
    private Integer communityId;

    /** 关联服务商ID（角色3服务商管理员时） */
    @TableField(value = "provider_id")
    private Long providerId;

    /** 详细地址（楼栋单元门牌）：小程序「我的地址」保存，预约服务时默认带出并写入工单 */
    @TableField(value = "address")
    private String address;

}
