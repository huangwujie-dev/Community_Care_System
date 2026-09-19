package com.care.provider.service.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;


/**
 * 服务人员表 实体类
 */
@Data
@EqualsAndHashCode(callSuper = false)
@TableName("care_provider_staff")
public class ProviderStaff implements java.io.Serializable {

    private static final long serialVersionUID = 1L;

    /** 主键ID */
    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 所属服务商 */
    @TableField(value = "provider_id")
    private Long providerId;

    /** 关联用户ID */
    @TableField(value = "user_id")
    private Long userId;

    /** 姓名 */
    @TableField(value = "name")
    private String name;

    /** 岗位：护理员、配送员等 */
    @TableField(value = "job_title")
    private String jobTitle;

    /** 工作电话 */
    @TableField(value = "work_phone")
    private String workPhone;

    /** 0离职 1在岗 2休息 */
    @TableField(value = "status")
    private Integer status;

    /** 服务社区ID，多个以逗号分隔，如 "1,2" */
    @TableField(value = "community_id")
    private String communityId;

}
