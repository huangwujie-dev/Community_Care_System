package com.care.evaluation.service.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.care.evaluation.service.dto.EvaluationVO;
import com.care.evaluation.service.entity.Evaluation;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

/**
 * 评价与投诉 数据访问层
 */
public interface EvaluationMapper extends BaseMapper<Evaluation> {

    /** 查询 SQL 的公共部分：联表评价人姓名/服务商名/工单号/服务名称 */
    String VO_SELECT =
            "SELECT e.id, e.order_id AS orderId, wo.order_no AS orderNo, " +
            "e.from_user_id AS fromUserId, u.real_name AS fromUserName, u.avatar AS fromUserAvatar, " +
            "e.to_provider_id AS toProviderId, p.org_name AS providerName, " +
            "e.rating, e.content, e.tags, e.reply, e.is_complaint AS isComplaint, " +
            "wo.item_id AS itemId, si.name AS serviceName, e.created_at AS createdAt " +
            "FROM care_evaluation e " +
            "LEFT JOIN care_work_order wo ON e.order_id = wo.id " +
            "LEFT JOIN care_user u ON e.from_user_id = u.id " +
            "LEFT JOIN care_provider p ON e.to_provider_id = p.id " +
            "LEFT JOIN care_service_item si ON wo.item_id = si.id ";

    /**
     * 按工单查评价（一单一评价，订单详情页展示「我的评价」）
     */
    @Select(VO_SELECT + "WHERE e.order_id = #{orderId} LIMIT 1")
    EvaluationVO getVOByOrderId(@Param("orderId") Long orderId);

    /**
     * 按服务商（可选再按服务项）查评价列表，最新的在前
     * 服务详情页用它展示「所有用户的评价」
     */
    @Select("<script>" + VO_SELECT +
            "WHERE 1 = 1 " +
            "<if test='providerId != null'> AND e.to_provider_id = #{providerId}</if>" +
            "<if test='itemId != null'> AND wo.item_id = #{itemId}</if>" +
            "ORDER BY e.created_at DESC, e.id DESC" +
            "</script>")
    List<EvaluationVO> listVO(@Param("providerId") Long providerId,
                              @Param("itemId") Integer itemId);
}
