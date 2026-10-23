package com.care.service.product.service.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.common.security.Roles;
import com.care.service.product.service.dto.ProviderServiceVO;
import com.care.service.product.service.entity.ProviderService;
import com.care.service.product.service.mapper.ProviderServiceMapper;
import com.care.service.product.service.support.ProviderQualification;
import com.care.service.product.service.support.ShelfStatus;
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

    /**
     * 新增或更新服务定价。
     *
     * <p><b>归属校验</b>：服务商只能为本机构添加/修改服务；平台运营不受限。
     * 身份取网关注入头，不信任请求体里的 provider_id——否则 A 机构可以改 B 机构的价格。</p>
     */
    public boolean saveOrUpdateRecord(ProviderService record, String role, String userId) {
        Integer r = parseRole(role);
        Long loginUserId = parseUserId(userId);
        if (record.getId() != null) {
            ProviderService saved = this.getById(record.getId());
            if (saved == null) {
                throw new IllegalArgumentException("服务不存在或已被删除");
            }
            checkOwnership(saved.getProviderId(), r, loginUserId);
            // 不允许顺手把记录改挂到别家机构
            if (record.getProviderId() != null && !record.getProviderId().equals(saved.getProviderId())
                    && r != Roles.ADMIN) {
                throw new SecurityException("无权转移服务归属");
            }
        } else {
            if (r != Roles.ADMIN) {
                Long myProviderId = myProviderId(r, loginUserId);
                if (record.getProviderId() != null && !record.getProviderId().equals(myProviderId)) {
                    throw new SecurityException("只能为本机构添加服务");
                }
                record.setProviderId(myProviderId);
            }
        }
        checkDuplicate(record);
        // 服务商提交/修改统一置为待审核，需平台运营审核通过后才能上架
        record.setStatus(ShelfStatus.PENDING);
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

    /**
     * 删除服务定价（校验归属：只能删本机构的）
     */
    public boolean removeRecordById(Long id, String role, String userId) {
        ProviderService saved = this.getById(id);
        if (saved == null) {
            return false;
        }
        checkOwnership(saved.getProviderId(), parseRole(role), parseUserId(userId));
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
        if (status == null || (status != ShelfStatus.OFF && status != ShelfStatus.ON)) {
            throw new IllegalArgumentException("不支持的状态值，只能上架或下架");
        }
        ProviderService record = this.getById(id);
        if (record == null) {
            throw new IllegalArgumentException("服务不存在或已被删除");
        }
        checkOwnership(record.getProviderId(), parseRole(role), parseUserId(userId));
        Integer cur = record.getStatus();
        if (cur != null && cur.equals(status)) {
            throw new IllegalArgumentException(
                    status == ShelfStatus.ON ? "该服务已是上架状态" : "该服务已是下架状态");
        }
        if (status == ShelfStatus.OFF) {
            if (cur == null || cur != ShelfStatus.ON) {
                throw new IllegalArgumentException("仅已上架的服务可以下架");
            }
        } else {
            if (cur != null && cur == ShelfStatus.PENDING) {
                throw new IllegalArgumentException("该服务正在平台审核中，请等待审核结果");
            }
            if (cur != null && cur == ShelfStatus.REJECTED) {
                throw new IllegalArgumentException("该服务审核未通过，请编辑修改后重新提交审核");
            }
            if (cur != null && cur != ShelfStatus.OFF) {
                throw new IllegalArgumentException("当前状态不支持上架");
            }
            Integer providerStatus = this.baseMapper.getProviderStatus(record.getProviderId());
            if (providerStatus == null || providerStatus != ProviderQualification.APPROVED) {
                throw new IllegalArgumentException("您的机构资质尚未审核通过，暂不能上架服务");
            }
        }
        record.setStatus(status);
        if (status == ShelfStatus.OFF) {
            // 下架不保留上一次审核驳回意见，避免重新上架后仍展示旧意见
            record.setAuditRemark("");
        }
        return this.updateById(record);
    }

    /**
     * 归属校验：平台管理员放行；服务商只能操作归属自己机构的记录。
     * 身份一律取网关注入的请求头，不信任 body / query。
     */
    private void checkOwnership(Long recordProviderId, Integer role, Long loginUserId) {
        if (role == null) {
            throw new SecurityException("未登录或登录已过期，请重新登录");
        }
        if (role == Roles.ADMIN) {
            return;
        }
        Long myProviderId = myProviderId(role, loginUserId);
        if (recordProviderId == null) {
            throw new SecurityException("服务归属异常，请联系平台运营处理");
        }
        if (!myProviderId.equals(recordProviderId)) {
            throw new SecurityException("只能操作本机构的服务");
        }
    }

    /**
     * 取当前登录服务商对应的机构 ID
     */
    private Long myProviderId(Integer role, Long loginUserId) {
        if (role == null || role != Roles.PROVIDER) {
            throw new SecurityException("当前账号没有服务管理权限，请使用服务商账号操作");
        }
        if (loginUserId == null) {
            throw new SecurityException("登录身份异常，请重新登录");
        }
        Long providerId = this.baseMapper.getProviderIdByUserId(loginUserId);
        if (providerId == null) {
            throw new SecurityException("当前账号未绑定服务商机构");
        }
        return providerId;
    }

    private Integer parseRole(String role) {
        if (role == null || role.trim().isEmpty()) {
            throw new SecurityException("未登录或登录已过期，请重新登录");
        }
        try {
            return Integer.valueOf(role.trim());
        } catch (NumberFormatException e) {
            throw new SecurityException("登录身份异常，请重新登录");
        }
    }

    private Long parseUserId(String userId) {
        if (userId == null || userId.trim().isEmpty()) {
            return null;
        }
        try {
            return Long.valueOf(userId.trim());
        } catch (NumberFormatException e) {
            throw new SecurityException("登录身份异常，请重新登录");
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