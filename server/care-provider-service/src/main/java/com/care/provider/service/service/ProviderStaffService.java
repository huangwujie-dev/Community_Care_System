package com.care.provider.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.common.BusinessException;
import com.care.common.security.Roles;
import com.care.provider.service.entity.ProviderStaff;
import com.care.provider.service.mapper.ProviderMapper;
import com.care.provider.service.mapper.ProviderStaffMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * 服务人员表 业务服务层
 *
 * <p><b>归属校验</b>：服务人员属于某个服务商机构，服务商只能维护本机构的员工。
 * 原先 {@code /save} 直接采信请求体里的 provider_id，A 机构可以往 B 机构里加人，
 * 进而影响派单（派单会校验员工归属，脏数据会直接变成业务故障）。</p>
 */
@Slf4j
@Service
public class ProviderStaffService extends ServiceImpl<ProviderStaffMapper, ProviderStaff> {

    @Autowired
    private ProviderMapper providerMapper;

    /**
     * 根据 ID 查询详情
     */
    public ProviderStaff getDetailById(Long id) {
        return this.getById(id);
    }

    /**
     * 新增或更新记录（带机构归属校验）
     */
    public boolean saveOrUpdateRecord(ProviderStaff record, Integer role, Long currentUserId) {
        Long myProviderId = isAdmin(role) ? null : requireProviderId(currentUserId);
        if (record.getId() != null) {
            ProviderStaff saved = this.getById(record.getId());
            if (saved == null) {
                throw new BusinessException("服务人员不存在");
            }
            if (myProviderId != null && !myProviderId.equals(saved.getProviderId())) {
                throw new SecurityException("只能维护本机构的服务人员");
            }
            if (myProviderId != null) {
                record.setProviderId(myProviderId); // 不允许把员工改挂到别家
            }
            return this.lambdaUpdate()
                    .eq(ProviderStaff::getId, record.getId())
                    .set(record.getName() != null, ProviderStaff::getName, record.getName())
                    .set(record.getJobTitle() != null, ProviderStaff::getJobTitle, record.getJobTitle())
                    .set(record.getWorkPhone() != null, ProviderStaff::getWorkPhone, record.getWorkPhone())
                    .set(ProviderStaff::getCommunityId, record.getCommunityId())
                    .set(record.getStatus() != null, ProviderStaff::getStatus, record.getStatus())
                    .set(ProviderStaff::getProviderId, record.getProviderId())
                    .set(record.getUserId() != null, ProviderStaff::getUserId, record.getUserId())
                    .update();
        }
        if (myProviderId != null) {
            record.setProviderId(myProviderId);
        }
        if (record.getProviderId() == null) {
            throw new BusinessException("缺少所属服务商机构");
        }
        return this.save(record);
    }

    /**
     * 根据 ID 删除记录（带机构归属校验）
     */
    public boolean removeRecordById(Long id, Integer role, Long currentUserId) {
        ProviderStaff saved = this.getById(id);
        if (saved == null) {
            return false;
        }
        if (!isAdmin(role)) {
            Long myProviderId = requireProviderId(currentUserId);
            if (!myProviderId.equals(saved.getProviderId())) {
                throw new SecurityException("只能删除本机构的服务人员");
            }
        }
        return this.removeById(id);
    }

    /**
     * 按服务商查询员工（服务商只能查本机构，平台可查任意）
     */
    public List<ProviderStaff> listByProvider(Long providerId, Integer role, Long currentUserId) {
        Long target = isAdmin(role) ? providerId : requireProviderId(currentUserId);
        return this.lambdaQuery().eq(ProviderStaff::getProviderId, target).list();
    }

    private Long requireProviderId(Long currentUserId) {
        if (currentUserId == null) {
            throw new BusinessException("未登录或登录已过期");
        }
        Long providerId = providerMapper.selectProviderIdByUserId(currentUserId);
        if (providerId == null) {
            throw new BusinessException("当前账号未绑定服务商机构");
        }
        return providerId;
    }

    private boolean isAdmin(Integer role) {
        return role != null && role == Roles.ADMIN;
    }
}
