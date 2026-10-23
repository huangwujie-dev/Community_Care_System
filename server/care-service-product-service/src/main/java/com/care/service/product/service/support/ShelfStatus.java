package com.care.service.product.service.support;

/**
 * 服务上架状态常量（care_provider_service.status）。
 *
 * <p>注意与服务商资质状态（{@code care_provider.status}）<b>语义不同</b>：
 * 本表里 2 表示「待审核」，而资质表里 2 表示「已拒绝」。
 * 原代码两边都用裸数字，靠注释区分，极易看错；统一走常量后不再依赖记忆。</p>
 */
public final class ShelfStatus {

    /** 已下架 */
    public static final int OFF = 0;

    /** 已上架 */
    public static final int ON = 1;

    /** 待平台审核 */
    public static final int PENDING = 2;

    /** 审核未通过 */
    public static final int REJECTED = 3;

    private ShelfStatus() {
    }
}
