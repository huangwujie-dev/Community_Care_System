package com.care.common;

import lombok.Data;

/**
 * 分页查询参数
 */
@Data
public class PageParam {

    /** 当前页码，默认 1 */
    private Long pageNum = 1L;

    /** 每页条数，默认 10 */
    private Long pageSize = 10L;
}
