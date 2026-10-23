package com.care.order.service.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.care.order.service.dto.WorkOrderVO;
import com.care.order.service.entity.WorkOrder;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.math.BigDecimal;
import java.util.List;

/**
 * 工单/订单表 数据访问层
 */
public interface WorkOrderMapper extends BaseMapper<WorkOrder> {

    /**
     * 查服务商定价
     */
    @Select("SELECT price FROM care_provider_service WHERE provider_id = #{providerId} AND item_id = #{itemId} LIMIT 1")
    BigDecimal getPrice(@Param("providerId") Long providerId, @Param("itemId") Integer itemId);

    /**
     * 查用户所属社区
     */
    @Select("SELECT community_id FROM care_user WHERE id = #{userId} LIMIT 1")
    Integer getCommunityId(@Param("userId") Long userId);

    /**
     * 查服务商机构名（用于工单日志文案）
     */
    @Select("SELECT org_name FROM care_provider WHERE id = #{providerId} LIMIT 1")
    String getProviderName(@Param("providerId") Long providerId);

    /**
     * 查登录用户绑定的服务商机构（服务商账号的归属校验用）
     */
    @Select("SELECT provider_id FROM care_user WHERE id = #{userId} LIMIT 1")
    Long getProviderIdByUserId(@Param("userId") Long userId);

    /**
     * 查家属已绑定的老人 ID（家属端只能看这些老人的工单）
     */
    @Select("SELECT elderly_user_id FROM care_family_bind WHERE family_user_id = #{familyUserId}")
    List<Long> listBoundElderly(@Param("familyUserId") Long familyUserId);

    /**
     * 查服务人员所属机构（派单时校验员工归属：不许把工单派给别家机构的员工）
     */
    @Select("SELECT provider_id FROM care_provider_staff WHERE id = #{staffId} LIMIT 1")
    Long getStaffProviderId(@Param("staffId") Long staffId);

    /**
     * 查询订单详情（联表服务名/服务商名/老人姓名/社区名/员工姓名）
     */
    @Select("SELECT wo.id, wo.order_no AS orderNo, wo.elderly_user_id AS elderlyUserId, " +
            "wo.provider_id AS providerId, wo.item_id AS itemId, wo.staff_id AS staffId, " +
            "wo.appointment_date AS appointmentDate, wo.appointment_time AS appointmentTime, " +
            "wo.address, wo.amount, wo.status, wo.assigned_at AS assignedAt, wo.remark, wo.community_id AS communityId, " +
            "wo.created_at AS createTime, si.name AS serviceName, si.description AS serviceDescription, " +
            "p.org_name AS providerName, psv.price AS unitPrice, " +
            "u.real_name AS elderlyName, u.phone AS elderlyPhone, c.name AS communityName, " +
            "s.name AS staffName, s.work_phone AS staffPhone " +
            "FROM care_work_order wo " +
            "LEFT JOIN care_service_item si ON wo.item_id = si.id " +
            "LEFT JOIN care_provider p ON wo.provider_id = p.id " +
            "LEFT JOIN care_provider_service psv ON psv.provider_id = wo.provider_id AND psv.item_id = wo.item_id " +
            "LEFT JOIN care_user u ON wo.elderly_user_id = u.id " +
            "LEFT JOIN care_community c ON wo.community_id = c.id " +
            "LEFT JOIN care_provider_staff s ON wo.staff_id = s.id " +
            "WHERE wo.id = #{id}")
    WorkOrderVO getDetailVO(@Param("id") Long id);

    /**
     * 条件查询订单列表（联表服务名/服务商名/老人姓名/社区名/员工姓名）
     *
     * @param assignedOnly 为 true 时只返回平台已派单（assigned_at 非空）的工单——服务商端使用
     */
    @Select("<script>" +
            "SELECT wo.id, wo.order_no AS orderNo, wo.elderly_user_id AS elderlyUserId, " +
            "wo.provider_id AS providerId, wo.item_id AS itemId, wo.staff_id AS staffId, " +
            "wo.appointment_date AS appointmentDate, wo.appointment_time AS appointmentTime, " +
            "wo.address, wo.amount, wo.status, wo.assigned_at AS assignedAt, wo.remark, wo.community_id AS communityId, " +
            "wo.created_at AS createTime, si.name AS serviceName, si.description AS serviceDescription, " +
            "p.org_name AS providerName, psv.price AS unitPrice, " +
            "u.real_name AS elderlyName, u.phone AS elderlyPhone, c.name AS communityName, " +
            "s.name AS staffName, s.work_phone AS staffPhone " +
            "FROM care_work_order wo " +
            "LEFT JOIN care_service_item si ON wo.item_id = si.id " +
            "LEFT JOIN care_provider p ON wo.provider_id = p.id " +
            "LEFT JOIN care_provider_service psv ON psv.provider_id = wo.provider_id AND psv.item_id = wo.item_id " +
            "LEFT JOIN care_user u ON wo.elderly_user_id = u.id " +
            "LEFT JOIN care_community c ON wo.community_id = c.id " +
            "LEFT JOIN care_provider_staff s ON wo.staff_id = s.id " +
            "<where>" +
            "<if test='elderlyUserId != null'> AND wo.elderly_user_id = #{elderlyUserId}</if>" +
            "<if test='elderlyIds != null and elderlyIds.size() > 0'>" +
            "  AND wo.elderly_user_id IN " +
            "  <foreach collection='elderlyIds' item='eid' open='(' separator=',' close=')'>#{eid}</foreach>" +
            "</if>" +
            "<if test='status != null'> AND wo.status = #{status}</if>" +
            "<if test='providerId != null'> AND wo.provider_id = #{providerId}</if>" +
            "<if test='communityId != null'> AND wo.community_id = #{communityId}</if>" +
            "<if test='assignedOnly != null and assignedOnly'> AND wo.assigned_at IS NOT NULL</if>" +
            "</where>" +
            // 下单时间倒序：最新的工单排在最前；同一时间用 id 兜底保证顺序稳定
            "ORDER BY wo.created_at DESC, wo.id DESC" +
            // 兜底上限：列表不做分页时也最多返回 limit 条，避免整表进内存
            "<if test='limit != null'> LIMIT #{limit}</if>" +
            "</script>")
    List<WorkOrderVO> listVO(@Param("elderlyUserId") Long elderlyUserId,
                             @Param("status") Integer status,
                             @Param("providerId") Long providerId,
                             @Param("communityId") Integer communityId,
                             @Param("assignedOnly") Boolean assignedOnly,
                             @Param("elderlyIds") List<Long> elderlyIds,
                             @Param("limit") Integer limit);
}
