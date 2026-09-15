package com.care.evaluation.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.evaluation.service.entity.Evaluation;
import com.care.evaluation.service.mapper.EvaluationMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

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
