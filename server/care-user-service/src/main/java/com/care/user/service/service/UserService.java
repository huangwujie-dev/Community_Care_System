package com.care.user.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.common.BusinessException;
import com.care.common.PageResult;
import com.care.common.config.MybatisPlusConfig;
import com.care.common.security.Roles;
import com.care.user.service.entity.User;
import com.care.user.service.mapper.UserMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * 用户表 业务服务层（用户资料 CRUD）。
 *
 * <p>登录 / 验证码等职责已拆到 {@link AuthService} 与 {@link SmsCodeService}，
 * 这里只保留资料本身的读写，避免再次长成 400+ 行的 God class。</p>
 */
@Slf4j
@Service
public class UserService extends ServiceImpl<UserMapper, User> {

    /**
     * 根据 ID 查询详情
     */
    public User getDetailById(Long id) {
        return this.getById(id);
    }

    /**
     * 查询用户资料（带归属校验）
     *
     * <p>可见范围：本人、平台运营、以及存在亲属绑定关系的对端
     * （老人能看家属的资料，家属能看老人的资料）。</p>
     */
    public User getProfile(Long id, Long currentUser, Integer currentRole) {
        if (id == null) {
            throw new BusinessException("缺少用户标识");
        }
        if (currentUser == null) {
            throw new BusinessException("未登录或登录已过期");
        }
        boolean admin = currentRole != null && currentRole == Roles.ADMIN;
        if (!admin && !currentUser.equals(id)
                && this.baseMapper.countBindEither(currentUser, id) == 0) {
            throw new SecurityException("无权查看该用户资料");
        }
        User user = this.getById(id);
        if (user == null) {
            throw new BusinessException("用户不存在");
        }
        return user;
    }

    /**
     * 修改用户所属社区（仅本人或平台运营）
     */
    public boolean updateCommunity(Long userId, Integer communityId, Long currentUser, Integer currentRole) {
        if (currentUser == null) {
            throw new BusinessException("未登录或登录已过期");
        }
        boolean admin = currentRole != null && currentRole == Roles.ADMIN;
        if (!admin && !currentUser.equals(userId)) {
            throw new SecurityException("只能修改自己的所属社区");
        }
        User user = this.getById(userId);
        if (user == null) {
            throw new BusinessException("用户不存在");
        }
        user.setCommunityId(communityId);
        return this.updateById(user);
    }

    /** 详细地址长度上限（与 care_user.address varchar(255) 对齐） */
    private static final int ADDRESS_MAX_LENGTH = 255;

    /**
     * 修改「详细地址」（楼栋单元门牌）。
     *
     * <p>小程序「我的地址」保存后，预约服务时自动带出并写入工单。</p>
     *
     * <p>可改范围：平台运营 / 本人 / 家属改已绑定老人的地址
     * （家属在小程序里管理的是「家人地址」）。</p>
     *
     * @param targetUserId 目标用户；为空时表示改自己
     */
    public boolean updateAddress(String address, Long targetUserId, Long currentUser, Integer currentRole) {
        if (currentUser == null) {
            throw new BusinessException("未登录或登录已过期");
        }
        Long userId = targetUserId != null ? targetUserId : currentUser;
        boolean admin = currentRole != null && currentRole == Roles.ADMIN;
        if (!admin && !currentUser.equals(userId)
                && this.baseMapper.countBindEither(currentUser, userId) == 0) {
            throw new SecurityException("只能修改自己或已绑定家属的详细地址");
        }
        String value = address == null ? "" : address.trim();
        if (value.length() > ADDRESS_MAX_LENGTH) {
            throw new BusinessException("详细地址过长，最多 " + ADDRESS_MAX_LENGTH + " 个字符");
        }
        User user = this.getById(userId);
        if (user == null) {
            throw new BusinessException("用户不存在");
        }
        user.setAddress(value);
        if (!this.updateById(user)) {
            throw new BusinessException("详细地址保存失败，请重试");
        }
        return true;
    }

    /**
     * 用户列表：不传分页参数时返回数组（最多 500 条），传了返回分页对象
     *
     * <p>500 是兜底上限——原实现是 {@code list()} 全表返回，用户量上千后内存与响应时间线性上升。</p>
     *
     * @param role 可选，按身份过滤（1 老人 / 2 家属 / 3 服务商 / 9 平台）；不传即全部。
     *             管理端的「用户管理」拉 1、2，「服务商管理」拉 3，避免前端拉全表再过滤。
     */
    public Object listPage(Long pageNum, Integer pageSize, Integer role) {
        if (pageNum == null && pageSize == null) {
            return this.lambdaQuery()
                    .eq(role != null, User::getRole, role)
                    .orderByAsc(User::getRole)
                    .orderByDesc(User::getId)
                    .last("LIMIT " + MybatisPlusConfig.MAX_PAGE_SIZE)
                    .list();
        }
        long num = (pageNum == null || pageNum < 1) ? 1 : pageNum;
        int size = (pageSize == null || pageSize < 1) ? 10
                : (int) Math.min(pageSize, MybatisPlusConfig.MAX_PAGE_SIZE);
        return PageResult.of(this.page(
                new com.baomidou.mybatisplus.extension.plugins.pagination.Page<>(num, size),
                com.baomidou.mybatisplus.core.toolkit.Wrappers.<User>lambdaQuery()
                        .eq(role != null, User::getRole, role)
                        .orderByAsc(User::getRole)
                        .orderByDesc(User::getId)));
    }

    /**
     * 新增或更新记录（仅用于新增类入口 /user/save）
     */
    public boolean saveOrUpdateRecord(User record) {
        return this.saveOrUpdate(record);
    }

    /**
     * 只更新、绝不新增。
     *
     * <p>saveOrUpdate 会先按 id 查库，查不到就退化成 INSERT：
     * 更新接口传了不存在的 id 时，会凭空插一条缺 phone 的用户并抛
     * "Field 'phone' doesn't have a default value"（HTTP 500）。
     * 更新必须走 updateById，更新 0 行直接返回 false 交给上层报错。</p>
     */
    public boolean updateRecord(User record) {
        return this.updateById(record);
    }

    /**
     * 根据 ID 删除记录
     */
    public boolean removeRecordById(Long id) {
        return this.removeById(id);
    }
}
