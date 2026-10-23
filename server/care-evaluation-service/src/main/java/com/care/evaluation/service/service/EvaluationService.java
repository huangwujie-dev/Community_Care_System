package com.care.evaluation.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.common.BusinessException;
import com.care.evaluation.service.dto.EvaluationVO;
import com.care.evaluation.service.entity.Evaluation;
import com.care.evaluation.service.mapper.EvaluationMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * 评价与投诉 业务服务层
 */
@Slf4j
@Service
public class EvaluationService extends ServiceImpl<EvaluationMapper, Evaluation> {

    /**
     * 根据 ID 查询详情
     */
    public Evaluation getDetailById(Long id) {
        return this.getById(id);
    }

    /**
     * 按工单查评价（带评价人姓名/服务商名/服务名称），供订单详情页展示
     */
    public EvaluationVO getVOByOrderId(Long orderId) {
        return orderId == null ? null : this.baseMapper.getVOByOrderId(orderId);
    }

    /**
     * 按服务商（可选再按服务项）查评价列表，供服务详情页展示所有用户的评价
     */
    public List<EvaluationVO> listVO(Long providerId, Integer itemId) {
        return this.baseMapper.listVO(providerId, itemId);
    }

    /**
     * 当前登录用户能看到的评价。
     *
     * <p>服务商端（role=3）只看自己机构收到的评价——providerId 由服务端按登录用户反查，
     * 不接受客户端传参，避免通过改参数翻看别家机构的评价；平台运营（role=9）看全量。</p>
     *
     * @param currentUserId 网关注入的 X-User-Id
     * @param currentRole   网关注入的 X-User-Role
     */
    public List<EvaluationVO> listMine(Long currentUserId, Integer currentRole) {
        if (currentUserId == null || currentRole == null) {
            throw new BusinessException("未登录或登录已过期");
        }
        if (currentRole == 9) {
            return this.baseMapper.listVO(null, null);
        }
        if (currentRole != 3) {
            throw new SecurityException("无权查看服务商评价");
        }
        Long providerId = this.baseMapper.getProviderIdByUserId(currentUserId);
        if (providerId == null) {
            throw new BusinessException("当前账号未关联服务商机构，请联系平台运营");
        }
        return this.baseMapper.listVO(providerId, null);
    }

    /**
     * 新增或更新评价。
     *
     * <p>归属校验：只能评价本人（或已绑定家属）名下的工单，评价人与服务商一律以服务端取值为准，
     * 不信任请求体里的 from_user_id / to_provider_id；校验通过后同步把工单推进为「已完成」(5)。</p>
     *
     * @param record        评价内容
     * @param currentUserId 当前登录用户（网关注入的 X-User-Id）
     * @param currentRole   当前角色（网关注入的 X-User-Role，9 为平台运营）
     */
    public boolean saveOrUpdateRecord(Evaluation record, Long currentUserId, Integer currentRole) {
        if (currentUserId == null) {
            throw new BusinessException("未登录或登录已过期");
        }
        boolean isUpdate = record.getId() != null;
        if (isUpdate) {
            verifyCanModify(record.getId(), currentUserId, currentRole);
        } else {
            bindOwnerAndValidate(record, currentUserId);
        }

        boolean ok = this.saveOrUpdate(record);
        // 新评价落库成功后推进工单状态（幂等：仅 status=4 时改写）
        if (ok && !isUpdate && record.getOrderId() != null) {
            this.baseMapper.completeWorkOrder(record.getOrderId());
        }
        return ok;
    }

    /**
     * 新评价：校验工单归属，并回填评价人 / 被评价服务商
     */
    private void bindOwnerAndValidate(Evaluation record, Long currentUserId) {
        if (record.getOrderId() == null) {
            throw new BusinessException("请先选择要评价的工单");
        }
        java.util.Map<String, Object> owner = this.baseMapper.getOrderOwner(record.getOrderId());
        if (owner == null || owner.isEmpty()) {
            throw new BusinessException("工单不存在");
        }
        Long elderlyId = toLong(owner.get("elderlyUserId"));
        Long providerId = toLong(owner.get("providerId"));
        if (elderlyId == null) {
            throw new BusinessException("工单不存在");
        }
        boolean self = elderlyId.equals(currentUserId);
        boolean family = !self && this.baseMapper.countFamilyBind(elderlyId, currentUserId) > 0;
        if (!self && !family) {
            throw new BusinessException("只能评价本人名下的工单");
        }
        record.setFromUserId(currentUserId);
        if (providerId != null) {
            record.setToProviderId(providerId);
        }
    }

    /**
     * 修改评价：仅评价人本人或平台运营可改
     */
    private void verifyCanModify(Long id, Long currentUserId, Integer currentRole) {
        Evaluation saved = this.getById(id);
        if (saved == null) {
            throw new BusinessException("评价不存在");
        }
        boolean admin = currentRole != null && currentRole == 9;
        if (!admin && !currentUserId.equals(saved.getFromUserId())) {
            throw new BusinessException("无权修改他人评价");
        }
    }

    private static Long toLong(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof Number) {
            return ((Number) value).longValue();
        }
        try {
            return Long.parseLong(value.toString());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    /**
     * 评价列表：不传分页参数返回数组（最多 500 条），传了返回分页对象
     */
    public Object listPage(Long pageNum, Integer pageSize) {
        if (pageNum == null && pageSize == null) {
            return this.lambdaQuery()
                    .orderByDesc(Evaluation::getId)
                    .last("LIMIT " + com.care.common.config.MybatisPlusConfig.MAX_PAGE_SIZE)
                    .list();
        }
        long num = (pageNum == null || pageNum < 1) ? 1 : pageNum;
        int size = (pageSize == null || pageSize < 1) ? 10
                : (int) Math.min(pageSize, com.care.common.config.MybatisPlusConfig.MAX_PAGE_SIZE);
        return com.care.common.PageResult.of(this.page(
                new com.baomidou.mybatisplus.extension.plugins.pagination.Page<>(num, size),
                com.baomidou.mybatisplus.core.toolkit.Wrappers.<Evaluation>lambdaQuery()
                        .orderByDesc(Evaluation::getId)));
    }

    /**
     * 根据 ID 删除记录（仅平台运营）
     *
     * <p>评价是对服务商的公开约束，服务商或对家机构不得删除差评；
     * 策略表已限制该端点角色，这里再做一层防御性校验。</p>
     */
    public boolean removeRecordById(Long id, Integer currentRole) {
        if (currentRole == null || currentRole != 9) {
            throw new SecurityException("仅平台运营可以删除评价");
        }
        Evaluation saved = this.getById(id);
        if (saved == null) {
            return false;
        }
        return this.removeById(id);
    }
}
