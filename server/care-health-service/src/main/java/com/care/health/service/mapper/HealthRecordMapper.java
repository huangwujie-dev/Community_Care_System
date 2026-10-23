package com.care.health.service.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.care.health.service.entity.HealthRecord;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

/**
 * 健康档案 数据访问层
 */
public interface HealthRecordMapper extends BaseMapper<HealthRecord> {

    /**
     * 判断 familyUserId 是否已绑定 elderlyUserId
     *
     * <p>健康档案属医疗敏感数据：家属只有在已完成亲属绑定后才能代查代录。
     * 绑定关系在 care_user 库的同名数据库里，直接联查（单库部署）。</p>
     */
    @Select("SELECT COUNT(*) FROM care_family_bind "
            + "WHERE elderly_user_id = #{elderlyUserId} AND family_user_id = #{familyUserId}")
    int countFamilyBind(@Param("elderlyUserId") Long elderlyUserId, @Param("familyUserId") Long familyUserId);
}
