package com.care.health.service.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.care.health.service.entity.EmergencyContact;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

/**
 * 紧急联系人 数据访问层
 */
public interface EmergencyContactMapper extends BaseMapper<EmergencyContact> {

    /**
     * 判断 familyUserId 是否已绑定 elderlyUserId（家属代管老人紧急联系人的前提）
     */
    @Select("SELECT COUNT(*) FROM care_family_bind "
            + "WHERE elderly_user_id = #{elderlyUserId} AND family_user_id = #{familyUserId}")
    int countFamilyBind(@Param("elderlyUserId") Long elderlyUserId, @Param("familyUserId") Long familyUserId);
}
