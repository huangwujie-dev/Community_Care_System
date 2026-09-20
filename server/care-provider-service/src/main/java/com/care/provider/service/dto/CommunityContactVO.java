package com.care.provider.service.dto;

import lombok.Data;

/**
 * 社区服务商联系方式 VO（小程序一键 SOS「呼叫社区」拨号用）
 */
@Data
public class CommunityContactVO implements java.io.Serializable {

    private static final long serialVersionUID = 1L;

    /** 服务商ID */
    private Long providerId;

    /** 机构名称 */
    private String orgName;

    /** 联系人 */
    private String contactName;

    /** 联系电话（拨打用） */
    private String contactPhone;

    /** 命中的社区名称（老人所属社区） */
    private String communityName;
}
