package com.care.service.product.service.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.service.product.service.dto.ProviderServiceVO;
import com.care.service.product.service.entity.ProviderService;
import com.care.service.product.service.mapper.ProviderServiceMapper;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * 服务商定价 业务类
 */
@Service
public class ProviderServiceService extends ServiceImpl<ProviderServiceMapper, ProviderService> {

    public ProviderService getDetailById(Long id) {
        return this.getById(id);
    }

    public boolean saveOrUpdateRecord(ProviderService record) {
        checkDuplicate(record);
        // 服务商提交/修改统一置为待审核，需平台运营审核通过后才能上架
        record.setStatus(2);
        return this.saveOrUpdate(record);
    }

    /** 同一服务商下同一服务项只允许一条定价记录 */
    private void checkDuplicate(ProviderService record) {
        if (record.getProviderId() == null || record.getItemId() == null) return;
        LambdaQueryWrapper<ProviderService> wrapper = new LambdaQueryWrapper<ProviderService>()
                .eq(ProviderService::getProviderId, record.getProviderId())
                .eq(ProviderService::getItemId, record.getItemId())
                .ne(record.getId() != null, ProviderService::getId, record.getId());
        if (this.count(wrapper) > 0) {
            throw new IllegalArgumentException("该服务项已添加过，请直接编辑原有记录");
        }
    }

    public boolean removeRecordById(Long id) {
        return this.removeById(id);
    }

    public List<ProviderServiceVO> listByProvider(Long providerId) {
        return this.baseMapper.listByProvider(providerId);
    }

    public List<ProviderServiceVO> listOnShelf() {
        return this.baseMapper.listOnShelf(null, null);
    }

    /** 小程序端上架服务列表，可按服务分类过滤 */
    public List<ProviderServiceVO> listOnShelf(Integer categoryId) {
        return this.baseMapper.listOnShelf(categoryId, null);
    }

    /**
     * 小程序端上架服务列表（可按分类过滤）。
     * <p>communityName 非空时「可服务该社区的服务商」排在最前（FIND_IN_SET 匹配
     * care_provider.service_area），其余服务仍展示——「优先显示附近服务商」。</p>
     */
    public List<ProviderServiceVO> listOnShelf(Integer categoryId, String communityName) {
        String name = communityName == null ? null : communityName.trim();
        if (name != null && name.isEmpty()) {
            name = null;
        }
        return this.baseMapper.listOnShelf(categoryId, name);
    }

    public List<ProviderServiceVO> listByStatus(Integer status) {
        return this.baseMapper.listByStatus(status);
    }

    public ProviderServiceVO getDetailVO(Long id) {
        return this.baseMapper.getDetailVO(id);
    }

    /**
     * 服务商自主上下架
     * <p>仅允许在「已上架(1) ⇄ 已下架(0)」之间切换；待审核(2)、审核拒绝(3)
     * 的记录必须走编辑重新提交审核，不能直接上架。</p>
     *
     * @param id     定价记录 id
     * @param status 目标状态：0 下架 / 1 上架
     * @param role   网关注入的当前登录角色（3 服务商 / 9 平台管理员）
     * @param userId 网关注入的当前登录用户 id
     */
    public boolean toggleOnShelf(Long id, Integer status, String role, String userId) {
        if (status == null || (status != 0 && status != 1)) {
            throw new IllegalArgumentException("不支持的状态值，只能上架或下架");
        }
        ProviderService record = this.getById(id);
        if (record == null) {
            throw new IllegalArgumentException("服务不存在或已被删除");
        }
        checkOnShelfPermission(record, role, userId);
        Integer cur = record.getStatus();
        if (cur != null && cur.equals(status)) {
            throw new IllegalArgumentException(status == 1 ? "该服务已是上架状态" : "该服务已是下架状态");
        }
        if (status == 0) {
            if (cur == null || cur != 1) {
                throw new IllegalArgumentException("仅已上架的服务可以下架");
            }
        } else {
            if (cur != null && cur == 2) {
                throw new IllegalArgumentException("该服务正在平台审核中，请等待审核结果");
            }
            if (cur != null && cur == 3) {
                throw new IllegalArgumentException("该服务审核未通过，请编辑修改后重新提交审核");
            }
            if (cur != null && cur != 0) {
                throw new IllegalArgumentException("当前状态不支持上架");
            }
            Integer providerStatus = this.baseMapper.getProviderStatus(record.getProviderId());
            if (providerStatus == null || providerStatus != 1) {
                throw new IllegalArgumentException("您的机构资质尚未审核通过，暂不能上架服务");
            }
        }
        record.setStatus(status);
        if (status == 0) {
            // 下架不保留上一次审核驳回意见，避免重新上架后仍展示旧意见
            record.setAuditRemark("");
        }
        return this.updateById(record);
    }

    /**
     * 上下架权限校验：仅「本机构服务商(role=3)」或「平台管理员(role=9)」可操作，
     * 且服务商只能操作归属自己的服务记录。身份一律取网关注入的请求头，不信任 body。
     */
    private void checkOnShelfPermission(ProviderService record, String role, String userId) {
        if (role == null || role.trim().isEmpty()) {
            throw new SecurityException("未登录或登录已过期，请重新登录后再操作");
        }
        int r;
        try {
            r = Integer.parseInt(role.trim());
        } catch (NumberFormatException e) {
            throw new SecurityException("登录身份异常，请重新登录");
        }
        // 平台管理员放行
        if (r == 9) {
            return;
        }
        if (r != 3) {
            throw new SecurityException("当前账号没有服务上下架权限，请使用服务商账号操作");
        }
        if (userId == null || userId.trim().isEmpty()) {
            throw new SecurityException("登录身份异常，请重新登录");
        }
        Long loginUserId;
        try {
            loginUserId = Long.valueOf(userId.trim());
        } catch (NumberFormatException e) {
            throw new SecurityException("登录身份异常，请重新登录");
        }
        Long myProviderId = this.baseMapper.getProviderIdByUserId(loginUserId);
        if (myProviderId == null) {
            throw new SecurityException("当前账号未绑定服务商机构，无法上下架服务");
        }
        if (!myProviderId.equals(record.getProviderId())) {
            throw new SecurityException("只能上下架本机构的服务");
        }
    }

    /**
     * 管理员审核服务上架
     */
    public boolean audit(Long id, Integer status, String remark) {
        ProviderService record = this.getById(id);
        if (record == null) return false;
        record.setStatus(status);
        record.setAuditRemark(remark);
        return this.updateById(record);
    }
}