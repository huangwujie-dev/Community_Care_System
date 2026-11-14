package com.care.common;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.common.config.MybatisPlusConfig;

import java.util.function.Supplier;

/**
 * 列表分页统一入口。
 *
 * <p>项目里 4 个列表接口（用户、服务商、评价、公告）原本各自复制了同一段
 * 「不传 pageNum/pageSize 就返回数组、传了就返回 {@link PageResult}」的逻辑，
 * 除了排序字段外逐字雷同。这里收口成一个方法，各 Service 只传自己的排序条件。</p>
 *
 * <p><b>对外契约不变</b>：返回 {@code Object} 是为了兼容旧前端——不带分页参数时
 * 仍是数组形态，带了才是 {@code {records,total,pageNum,pageSize}}。
 * 前端因此必须写两套解析（见 web/src/api.js 的兼容函数），后续若统一改成分页对象，
 * 改这里 + 前端一处即可。</p>
 *
 * <p>数组形态带 {@link MybatisPlusConfig#MAX_PAGE_SIZE} 兜底 LIMIT，
 * 分页形态 pageSize 超过上限时按上限截断；页码越界由分页插件处理（overflow=false）。</p>
 */
public final class PageSupport {

    /** 未传分页参数时的默认每页条数 */
    private static final int DEFAULT_PAGE_SIZE = 10;

    private PageSupport() {
    }

    /**
     * 列表查询：不传分页参数返回数组，传了返回 {@link PageResult}。
     *
     * @param service         继承了 MP {@code ServiceImpl} 的业务类（传 {@code this}）
     * @param pageNum         页码（从 1 开始）；与 pageSize 都不传时才走数组形态
     * @param pageSize        每页条数；超过 {@code MAX_PAGE_SIZE} 会被截断
     * @param wrapperSupplier 查询条件（只需给出排序/过滤，分页参数由本方法拼装）；
     *                        用 Supplier 而非现成 Wrapper，是为了数组形态加 LIMIT 时不污染分页查询
     * @param <T>             实体类型
     * @return {@code List<T>} 或 {@code PageResult<T>}
     */
    public static <M extends BaseMapper<T>, T> Object listOrPage(
            ServiceImpl<M, T> service,
            Long pageNum, Integer pageSize,
            Supplier<LambdaQueryWrapper<T>> wrapperSupplier) {

        if (pageNum == null && pageSize == null) {
            return service.list(wrapperSupplier.get()
                    .last("LIMIT " + MybatisPlusConfig.MAX_PAGE_SIZE));
        }
        long num = (pageNum == null || pageNum < 1) ? 1 : pageNum;
        int size = (pageSize == null || pageSize < 1)
                ? DEFAULT_PAGE_SIZE
                : (int) Math.min(pageSize, MybatisPlusConfig.MAX_PAGE_SIZE);
        IPage<T> page = service.page(new Page<>(num, size), wrapperSupplier.get());
        return PageResult.of(page);
    }
}
