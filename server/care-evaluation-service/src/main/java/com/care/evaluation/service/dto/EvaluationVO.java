package com.care.evaluation.service.dto;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 评价 VO：联表带出评价人姓名、服务商名、服务名称、工单号，供小程序/PC 直接展示
 */
@Data
public class EvaluationVO implements java.io.Serializable {

    private static final long serialVersionUID = 1L;

    /** 评价ID */
    private Long id;

    /** 关联工单ID */
    private Long orderId;

    /** 工单号 */
    private String orderNo;

    /** 评价人ID */
    private Long fromUserId;

    /** 评价人姓名（care_user.real_name） */
    private String fromUserName;

    /** 评价人头像（care_user.avatar，可能为空，前端需兜底默认头像） */
    private String fromUserAvatar;

    /** 被评价服务商ID */
    private Long toProviderId;

    /** 被评价服务商名称（care_provider.org_name） */
    private String providerName;

    /** 被评价的具体服务项ID（来自工单的 item_id） */
    private Integer itemId;

    /** 服务名称（care_service_item.name） */
    private String serviceName;

    /** 评分 1-5 */
    private Integer rating;

    /** 评价内容 */
    private String content;

    /** 标签：准时、态度好等 */
    private String tags;

    /** 商家回复 */
    private String reply;

    /** 是否投诉 */
    private Integer isComplaint;

    /** 评价时间 */
    private LocalDateTime createdAt;
}
