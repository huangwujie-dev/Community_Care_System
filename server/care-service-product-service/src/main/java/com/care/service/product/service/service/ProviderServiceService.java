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
        return this.baseMapper.listOnShelf(null);
    }

    /** 小程序端上架服务列表，可按服务分类过滤 */
    public List<ProviderServiceVO> listOnShelf(Integer categoryId) {
        return this.baseMapper.listOnShelf(categoryId);
    }

    public List<ProviderServiceVO> listByStatus(Integer status) {
        return this.baseMapper.listByStatus(status);
    }

    public ProviderServiceVO getDetailVO(Long id) {
        return this.baseMapper.getDetailVO(id);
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