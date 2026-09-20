package com.care.service.product.service.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.care.service.product.service.dto.ProviderServiceVO;
import com.care.service.product.service.entity.ProviderService;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

/**
 * 服务商定价 Mapper
 */
@Mapper
public interface ProviderServiceMapper extends BaseMapper<ProviderService> {

    /**
     * 查询服务商已定价的服务项列表（关联平台服务项）
     */
    @Select("SELECT ps.id, ps.provider_id AS providerId, ps.item_id AS itemId, " +
            "si.category_id AS categoryId, " +
            "si.name, si.description, si.unit, ps.price, ps.status, ps.audit_remark AS auditRemark " +
            "FROM care_provider_service ps " +
            "LEFT JOIN care_service_item si ON ps.item_id = si.id " +
            "WHERE ps.provider_id = #{providerId} " +
            "ORDER BY ps.id DESC")
    List<ProviderServiceVO> listByProvider(@Param("providerId") Long providerId);

    /**
     * 查询已上架且机构审核通过的服务（小程序端展示）
     * <p>categoryId 为 null 时返回全部分类；否则只返回该分类下的服务项。</p>
     */
    @Select("<script>" +
            "SELECT ps.id, ps.provider_id AS providerId, ps.item_id AS itemId, " +
            "si.category_id AS categoryId, " +
            "si.name, si.description, si.unit, ps.price, ps.status, " +
            "p.org_name AS providerName, " +
            // 销量：该服务商该服务项下"未取消"的工单数（0待分配/1待接单/2已派单/3服务中/4待评价/5已完成，6为已取消）
            "(SELECT COUNT(*) FROM care_work_order wo " +
            " WHERE wo.provider_id = ps.provider_id AND wo.item_id = ps.item_id AND wo.status != 6) AS salesCount " +
            "FROM care_provider_service ps " +
            "LEFT JOIN care_service_item si ON ps.item_id = si.id " +
            "INNER JOIN care_provider p ON ps.provider_id = p.id AND p.status = 1 " +
            "WHERE ps.status = 1 " +
            "<if test='categoryId != null'> AND si.category_id = #{categoryId} </if>" +
            "ORDER BY ps.id DESC" +
            "</script>")
    List<ProviderServiceVO> listOnShelf(@Param("categoryId") Integer categoryId);

    /**
     * 按状态查询（管理员审核列表）
     */
    @Select("SELECT ps.id, ps.provider_id AS providerId, ps.item_id AS itemId, " +
            "si.category_id AS categoryId, " +
            "si.name, si.description, si.unit, ps.price, ps.status, " +
            "p.org_name AS providerName, ps.audit_remark AS auditRemark " +
            "FROM care_provider_service ps " +
            "LEFT JOIN care_service_item si ON ps.item_id = si.id " +
            "LEFT JOIN care_provider p ON ps.provider_id = p.id " +
            "WHERE ps.status = #{status} " +
            "ORDER BY ps.id DESC")
    List<ProviderServiceVO> listByStatus(@Param("status") Integer status);

    /**
     * 查询定价详情（联表服务项/服务商）
     */
    @Select("SELECT ps.id, ps.provider_id AS providerId, ps.item_id AS itemId, " +
            "si.category_id AS categoryId, " +
            "si.name, si.description, si.unit, ps.price, ps.status, " +
            "p.org_name AS providerName, ps.audit_remark AS auditRemark, " +
            // 销量口径同上（未取消工单数）
            "(SELECT COUNT(*) FROM care_work_order wo " +
            " WHERE wo.provider_id = ps.provider_id AND wo.item_id = ps.item_id AND wo.status != 6) AS salesCount " +
            "FROM care_provider_service ps " +
            "LEFT JOIN care_service_item si ON ps.item_id = si.id " +
            "LEFT JOIN care_provider p ON ps.provider_id = p.id " +
            "WHERE ps.id = #{id}")
    ProviderServiceVO getDetailVO(@Param("id") Long id);

    /**
     * 查询服务商资质审核状态（0待审核/1通过/2拒绝/3补充材料），上架前校验用
     */
    @Select("SELECT status FROM care_provider WHERE id = #{providerId}")
    Integer getProviderStatus(@Param("providerId") Long providerId);

    /**
     * 根据登录用户 id 取所属服务商机构 id（角色 3 时用于归属校验）
     */
    @Select("SELECT provider_id FROM care_user WHERE id = #{userId}")
    Long getProviderIdByUserId(@Param("userId") Long userId);
}