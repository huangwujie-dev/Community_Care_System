package com.care.provider.service.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.provider.service.dto.ProviderRegisterRequest;
import com.care.provider.service.entity.Provider;
import com.care.provider.service.entity.User;
import com.care.provider.service.mapper.ProviderMapper;
import com.care.provider.service.mapper.UserMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * 服务商表 业务服务层
 */
@Slf4j
@Service
public class ProviderService extends ServiceImpl<ProviderMapper, Provider> {

    @Autowired
    private UserMapper userMapper;

    /**
     * 根据 ID 查询详情
     */
    public Provider getDetailById(Long id) {
        return this.getById(id);
    }

    /**
     * 新增或更新记录
     */
    public boolean saveOrUpdateRecord(Provider record) {
        return this.saveOrUpdate(record);
    }

    /**
     * 根据 ID 删除记录
     */
    public boolean removeRecordById(Long id) {
        return this.removeById(id);
    }

    /**
     * 审核服务商
     */
    public boolean audit(Long id, Integer status, String remark) {
        Provider provider = this.getById(id);
        if (provider == null) return false;
        provider.setStatus(status);
        provider.setAuditRemark(remark);
        boolean ok = this.updateById(provider);
        // 联动账号状态：审核通过启用账号，否则禁用
        if (ok) {
            User user = userMapper.selectOne(new LambdaQueryWrapper<User>().eq(User::getProviderId, id));
            if (user != null) {
                user.setStatus(status != null && status == 1 ? 1 : 0);
                userMapper.updateById(user);
            }
        }
        return ok;
    }

    /**
     * 服务商入驻申请：创建机构 + 创建账号并关联
     */
    public boolean register(ProviderRegisterRequest request) {
        // 校验手机号是否已注册
        Long exists = userMapper.selectCount(new LambdaQueryWrapper<User>().eq(User::getPhone, request.getPhone()));
        if (exists != null && exists > 0) {
            throw new RuntimeException("该手机号已注册");
        }

        // 1. 创建机构（待审核）
        Provider provider = new Provider();
        provider.setOrgName(request.getOrgName());
        provider.setOrgCode(request.getOrgCode());
        provider.setContactName(request.getContactName());
        provider.setContactPhone(request.getContactPhone());
        provider.setAddress(request.getAddress());
        provider.setStatus(0);
        this.save(provider);

        // 2. 创建账号（服务商管理员，待审核）
        User user = new User();
        user.setPhone(request.getPhone());
        user.setPasswordHash(request.getPassword());
        user.setRealName(request.getOrgName());
        user.setRole(3);
        user.setStatus(0);
        user.setProviderId(provider.getId());
        userMapper.insert(user);

        return true;
    }
}
