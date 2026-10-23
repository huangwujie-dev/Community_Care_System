package com.care.service.product.service.support;

/**
 * 服务商资质状态（{@code care_provider.status}）在本服务内的只读镜像。
 *
 * <p>服务上架要校验「机构资质已通过」，而资质维护在 care-provider-service。
 * 为了不跨服务依赖实体类，这里只镜像判断上架所需的那一个值。</p>
 *
 * <p>⚠️ 语义提醒：资质表里 2 表示「已拒绝」，而服务上架表里 2 表示「待审核」
 * （见 {@link ShelfStatus}）。两边不要混用数字。</p>
 */
public final class ProviderQualification {

    /** 资质审核通过 */
    public static final int APPROVED = 1;

    private ProviderQualification() {
    }
}
