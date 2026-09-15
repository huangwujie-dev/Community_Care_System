package com.care.notice.service.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;


/**
 * 通知消息 实体类
 */
@Data
@EqualsAndHashCode(callSuper = false)
@TableName("care_notification")
public class Notification implements java.io.Serializable {

    private static final long serialVersionUID = 1L;

    /** 主键ID */
    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 接收用户 */
    @TableField(value = "user_id")
    private Long userId;

    /** 1系统 2订单 3紧急 4评价 */
    @TableField(value = "type")
    private Integer type;

    /** 标题 */
    @TableField(value = "title")
    private String title;

    /** 内容 */
    @TableField(value = "content")
    private String content;

    /** 1站内 2短信 3微信订阅消息 */
    @TableField(value = "channel")
    private Integer channel;

    /** 是否已读 */
    @TableField(value = "is_read")
    private Integer isRead;

}
