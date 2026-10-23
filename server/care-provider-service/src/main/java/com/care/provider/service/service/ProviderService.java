package com.care.provider.service.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.provider.service.dto.CommunityContactVO;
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
     * 服务商列表：不传分页参数返回数组（最多 500 条），传了返回分页对象
     */
    public Object listPage(Long pageNum, Integer pageSize) {
        if (pageNum == null && pageSize == null) {
            return this.lambdaQuery()
                    .orderByDesc(Provider::getId)
                    .last("LIMIT " + com.care.common.config.MybatisPlusConfig.MAX_PAGE_SIZE)
                    .list();
        }
        long num = (pageNum == null || pageNum < 1) ? 1 : pageNum;
        int size = (pageSize == null || pageSize < 1) ? 10
                : (int) Math.min(pageSize, com.care.common.config.MybatisPlusConfig.MAX_PAGE_SIZE);
        return com.care.common.PageResult.of(this.page(
                new com.baomidou.mybatisplus.extension.plugins.pagination.Page<>(num, size),
                com.baomidou.mybatisplus.core.toolkit.Wrappers.<Provider>lambdaQuery()
                        .orderByDesc(Provider::getId)));
    }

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
     * 社区服务商联系方式（小程序一键 SOS「呼叫社区」拨号用）
     * 优先按老人所属社区匹配服务商；匹配不到再兜底取第一个已审核通过且有电话的服务商
     */
    public CommunityContactVO getCommunityContact(Long userId, Integer communityId, String communityName) {
        Integer cid = communityId;
        if (cid == null && userId != null) {
            cid = baseMapper.selectCommunityIdByUserId(userId);
        }
        String cname = communityName;
        if ((cname == null || cname.isEmpty()) && cid != null) {
            cname = baseMapper.selectCommunityNameById(cid);
        }
        Provider p = baseMapper.selectByCommunity(
                cid == null ? "" : String.valueOf(cid),
                cname == null ? "" : cname);
        if (p == null) {
            // 兜底：不区分社区，取第一个已审核且有电话的服务商
            p = baseMapper.selectFirstWithPhone();
        }
        if (p == null) {
            return null;
        }
        CommunityContactVO vo = new CommunityContactVO();
        vo.setProviderId(p.getId());
        vo.setOrgName(p.getOrgName());
        vo.setContactName(p.getContactName());
        vo.setContactPhone(p.getContactPhone());
        vo.setCommunityName(cname);
        return vo;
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
