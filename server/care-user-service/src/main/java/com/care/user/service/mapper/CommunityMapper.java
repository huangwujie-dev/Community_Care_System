package com.care.user.service.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.care.user.service.entity.Community;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

/**
 * 社区表 数据访问层
 */
public interface CommunityMapper extends BaseMapper<Community> {

    /**
     * 统计归属该社区的用户数（删除社区前校验引用）
     */
    @Select("SELECT COUNT(*) FROM care_user WHERE community_id = #{id}")
    Integer countUserRefs(@Param("id") Integer id);
}
