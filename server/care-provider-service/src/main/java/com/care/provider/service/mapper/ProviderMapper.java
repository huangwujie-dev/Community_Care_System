package com.care.provider.service.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.care.provider.service.entity.Provider;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

/**
 * 服务商表 数据访问层
 */
public interface ProviderMapper extends BaseMapper<Provider> {

    /**
     * 查老人所属社区ID（care_user.community_id）
     */
    @Select("SELECT u.community_id FROM care_user u WHERE u.id = #{userId}")
    Integer selectCommunityIdByUserId(@Param("userId") Long userId);

    /**
     * 根据登录用户 id 取所属服务商机构 id（role3「可服务社区」归属校验用）
     */
    @Select("SELECT provider_id FROM care_user WHERE id = #{userId}")
    Long selectProviderIdByUserId(@Param("userId") Long userId);

    /**
     * 查社区名称
     */
    @Select("SELECT c.name FROM care_community c WHERE c.id = #{id}")
    String selectCommunityNameById(@Param("id") Integer id);

    /**
     * 按社区找已审核通过且有联系电话的服务商：
     * 1) 服务商的员工覆盖该社区（care_provider_staff.community_id 逗号分隔）
     * 2) 或服务商的服务区域包含该社区名（care_provider.service_area 逗号分隔）
     * 参数为空串时对应条件自动不成立（FIND_IN_SET 遇空值返回 0）
     */
    @Select("SELECT p.* FROM care_provider p " +
            "WHERE p.status = 1 " +
            "AND p.contact_phone IS NOT NULL AND p.contact_phone != '' " +
            "AND ( " +
            "  (#{communityId} != '' AND EXISTS (SELECT 1 FROM care_provider_staff s " +
            "        WHERE s.provider_id = p.id AND FIND_IN_SET(#{communityId}, s.community_id) > 0)) " +
            "  OR (#{communityName} != '' AND FIND_IN_SET(#{communityName}, p.service_area) > 0) " +
            ") " +
            "ORDER BY p.id LIMIT 1")
    Provider selectByCommunity(@Param("communityId") String communityId,
                              @Param("communityName") String communityName);

    /**
     * 兜底：第一个已审核通过且有联系电话的服务商（老人没归属社区时用）
     */
    @Select("SELECT p.* FROM care_provider p " +
            "WHERE p.status = 1 AND p.contact_phone IS NOT NULL AND p.contact_phone != '' " +
            "ORDER BY p.id LIMIT 1")
    Provider selectFirstWithPhone();
}
