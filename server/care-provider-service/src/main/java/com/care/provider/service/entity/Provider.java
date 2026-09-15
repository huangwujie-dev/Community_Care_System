package com.care.provider.service.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;

import com.care.common.BaseEntity;

/**
 * 服务商表 实体类
 */
@Data
@EqualsAndHashCode(callSuper = false)
@TableName("care_provider")
public class Provider extends BaseEntity implements java.io.Serializable {

    private static final long serialVersionUID = 1L;

    /** 机构ID */
    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 机构名称 */
    @TableField(value = "org_name")
    private String orgName;

    /** 统一社会信用代码 */
    @TableField(value = "org_code")
    private String orgCode;

    /** 联系人 */
    @TableField(value = "contact_name")
    private String contactName;

    /** 联系电话 */
    @TableField(value = "contact_phone")
    private String contactPhone;

    /** 机构地址 */
    @TableField(value = "address")
    private String address;

    /** 服务覆盖区域 */
    @TableField(value = "service_area")
    private String serviceArea;

    /** 资质证照URL */
    @TableField(value = "license_url")
    private String licenseUrl;

    /** 0待审核 1已通过 2已拒绝 3补充材料 */
    @TableField(value = "status")
    private Integer status;

    /** 审核备注 */
    @TableField(value = "audit_remark")
    private String auditRemark;

}
