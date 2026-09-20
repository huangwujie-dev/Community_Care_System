package com.care.evaluation.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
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
     * 新增或更新记录
     */
    public boolean saveOrUpdateRecord(Evaluation record) {
        return this.saveOrUpdate(record);
    }

    /**
     * 根据 ID 删除记录
     */
    public boolean removeRecordById(Long id) {
        return this.removeById(id);
    }
}
