package com.care.common.config;

import com.baomidou.mybatisplus.annotation.DbType;
import com.baomidou.mybatisplus.extension.plugins.MybatisPlusInterceptor;
import com.baomidou.mybatisplus.extension.plugins.inner.PaginationInnerInterceptor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * MyBatis-Plus 插件配置（分页）。
 *
 * <p>原先全项目 grep 不到 {@code IPage / PageHelper}——所有列表接口都是
 * {@code service.list()} 全表返回。数据量小的时候看不出问题，上千条之后
 * 内存占用与响应时间都会线性上升。加上分页插件后，列表接口可以用
 * {@code this.page(new Page<>(pageNum, pageSize))} 真正分页。</p>
 *
 * <p>{@code maxLimit} 是兜底上限：即使前端传 {@code size=999999}，
 * 单页最多也只取 500 条，避免一次查询把整表拉进内存。</p>
 */
@Configuration
public class MybatisPlusConfig {

    /** 单页最多返回条数 */
    public static final long MAX_PAGE_SIZE = 500L;

    @Bean
    public MybatisPlusInterceptor mybatisPlusInterceptor() {
        MybatisPlusInterceptor interceptor = new MybatisPlusInterceptor();
        PaginationInnerInterceptor pagination = new PaginationInnerInterceptor(DbType.MYSQL);
        pagination.setMaxLimit(MAX_PAGE_SIZE);
        // 页码越界时不回到第一页，避免「翻过头又看到旧数据」的错觉
        pagination.setOverflow(false);
        interceptor.addInnerInterceptor(pagination);
        return interceptor;
    }
}
