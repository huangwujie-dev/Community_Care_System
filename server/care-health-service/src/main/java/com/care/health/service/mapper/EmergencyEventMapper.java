package com.care.health.service.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.care.health.service.entity.EmergencyEvent;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

/**
 * 紧急求助事件 数据访问层
 */
public interface EmergencyEventMapper extends BaseMapper<EmergencyEvent> {

    /**
     * 家属已绑定的老人 ID 列表（家属端可查看这些老人的求助记录）
     */
    @Select("SELECT elderly_user_id FROM care_family_bind WHERE family_user_id = #{familyUserId}")
    List<Long> listBoundElderly(@Param("familyUserId") Long familyUserId);

    /**
     * 判断 familyUserId 是否已绑定 elderlyUserId
     */
    @Select("SELECT COUNT(*) FROM care_family_bind "
            + "WHERE elderly_user_id = #{elderlyUserId} AND family_user_id = #{familyUserId}")
    int countFamilyBind(@Param("elderlyUserId") Long elderlyUserId, @Param("familyUserId") Long familyUserId);
}
