package com.care.provider.service.dto;

import lombok.Data;

/**
 * 服务商入驻申请请求
 */
@Data
public class ProviderRegisterRequest {

    /** 机构名称 */
    private String orgName;

    /** 统一社会信用代码 */
    private String orgCode;

    /** 联系人 */
    private String contactName;

    /** 联系电话 */
    private String contactPhone;

    /** 机构地址 */
    private String address;

    /** 登录手机号 */
    private String phone;

    /** 登录密码 */
    private String password;
}
