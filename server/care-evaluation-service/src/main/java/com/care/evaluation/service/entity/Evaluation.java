package com.care.evaluation.service.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;


/**
 * 评价与投诉 实体类
 */
@Data
@EqualsAndHashCode(callSuper = false)
@TableName("care_evaluation")
public class Evaluation implements java.io.Serializable {

    private static final long serialVersionUID = 1L;

    /** 主键ID */
    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 关联工单 */
    @TableField(value = "order_id")
    private Long orderId;

    /** 评价人 */
    @TableField(value = "from_user_id")
    private Long fromUserId;

    /** 被评价服务商 */
    @TableField(value = "to_provider_id")
    private Long toProviderId;

    /** 评分 1-5 */
    @TableField(value = "rating")
    private Integer rating;

    /** 评价内容 */
    @TableField(value = "content")
    private String content;

    /** 标签：准时、态度好等 */
    @TableField(value = "tags")
    private String tags;

    /** 商家回复 */
    @TableField(value = "reply")
    private String reply;

    /** 是否投诉 */
    @TableField(value = "is_complaint")
    private Integer isComplaint;

}
