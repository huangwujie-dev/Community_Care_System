package com.care.evaluation.service.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.care.evaluation.service.dto.EvaluationVO;
import com.care.evaluation.service.entity.Evaluation;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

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

    /**
     * 取工单归属（老人ID / 服务商ID）：评价提交时校验归属用，
     * 防止用别人的 orderId 冒名评价并把工单推成已完成
     */
    @Select("SELECT elderly_user_id AS elderlyUserId, provider_id AS providerId " +
            "FROM care_work_order WHERE id = #{orderId}")
    java.util.Map<String, Object> getOrderOwner(@Param("orderId") Long orderId);

    /**
     * 按登录用户反查其所属服务商机构（服务商端只能看自己收到的评价）
     */
    @Select("SELECT provider_id FROM care_user WHERE id = #{userId}")
    Long getProviderIdByUserId(@Param("userId") Long userId);

    /**
     * 家属是否绑定了该老人（家属可代老人评价）
     */
    @Select("SELECT COUNT(1) FROM care_family_bind " +
            "WHERE elderly_user_id = #{elderlyId} AND family_user_id = #{userId}")
    int countFamilyBind(@Param("elderlyId") Long elderlyId, @Param("userId") Long userId);

    /**
     * 评价落库后把对应工单从「待评价(4)」推进为「已完成(5)」。
     * 带状态条件保证幂等：已完成的单不会被重复改写。
     * （此前这一步由小程序端再发一次 updateOrder 完成，两步请求无原子性保证）
     */
    @Update("UPDATE care_work_order SET status = 5 WHERE id = #{orderId} AND status = 4")
    int completeWorkOrder(@Param("orderId") Long orderId);

    /**
     * 补写「评价完成 → 工单已完成」的状态日志。
     *
     * <p>状态是被本服务直接改写的，若不补日志，订单服务里的工单详情会出现
     * 「状态=已完成、最后一条日志却停在待评价」的矛盾，出问题无法追溯。</p>
     *
     * @param orderId    工单ID
     * @param operatorId 操作人（提交评价的老人或家属）
     */
    @Insert("INSERT INTO care_work_order_log (order_id, old_status, new_status, operator_id, operator_type, note) " +
            "VALUES (#{orderId}, 4, 5, #{operatorId}, 3, '提交评价，系统自动结单')")
    int insertCompleteLog(@Param("orderId") Long orderId, @Param("operatorId") Long operatorId);
}
