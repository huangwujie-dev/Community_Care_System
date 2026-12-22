package com.care.notice.service.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDateTime;

/**
 * 社区公告 实体类
 * status: 0待审核 1已发布 2已拒绝
 */
@Data
@EqualsAndHashCode(callSuper = false)
@TableName("care_announcement")
public class Announcement implements java.io.Serializable {

    private static final long serialVersionUID = 1L;

    /** 主键ID */
    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 公告标题 */
    @TableField(value = "title")
    private String title;

    /** 公告内容 */
    @TableField(value = "content")
    private String content;

    /**
     * 公告封面图相对路径，如 /upload/notice/2026/12/x.jpg
     * 发布时由 PC 端上传接口返回，小程序首页内容流首条按大图、后续按缩略图展示
     */
    @TableField(value = "image")
    private String image;

    /** 公告类型：通知/活动/提醒 */
    @TableField(value = "type")
    private String type;

    /** 发布人用户ID */
    @TableField(value = "publisher_id")
    private Long publisherId;

    /** 发布人姓名 */
    @TableField(value = "publisher_name")
    private String publisherName;

    /** 发布人角色：9平台 3服务商 */
    @TableField(value = "publisher_role")
    private Integer publisherRole;

    /** 目标社区ID，NULL=全部社区 */
    @TableField(value = "community_id")
    private Long communityId;

    /** 0待审核 1已发布 2已拒绝 */
    @TableField(value = "status")
    private Integer status;

    /** 审核意见 */
    @TableField(value = "audit_remark")
    private String auditRemark;

    /** 发布/通过时间 */
    @TableField(value = "publish_time")
    private LocalDateTime publishTime;

    /** 提交时间 */
    @TableField(value = "create_time")
    private LocalDateTime createTime;

    /** 更新时间 */
    @TableField(value = "update_time")
    private LocalDateTime updateTime;
}
