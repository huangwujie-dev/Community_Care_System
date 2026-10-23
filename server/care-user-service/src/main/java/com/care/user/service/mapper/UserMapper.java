package com.care.user.service.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.care.user.service.entity.User;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

/**
 * 用户表 数据访问层
 */
public interface UserMapper extends BaseMapper<User> {

    /**
     * 判断两个用户之间是否存在亲属绑定（双向）
     *
     * <p>用于「查看他人资料」的归属校验：老人能看已绑定家属的资料，反之亦然。</p>
     */
    @Select("SELECT COUNT(*) FROM care_family_bind "
            + "WHERE (elderly_user_id = #{a} AND family_user_id = #{b}) "
            + "   OR (elderly_user_id = #{b} AND family_user_id = #{a})")
    int countBindEither(@Param("a") Long a, @Param("b") Long b);
}
