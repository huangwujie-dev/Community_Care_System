package com.care.evaluation.service.controller;

import com.care.common.R;
import com.care.evaluation.service.dto.EvaluationVO;
import com.care.evaluation.service.entity.Evaluation;
import com.care.evaluation.service.service.EvaluationService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 评价与投诉 控制器
 */
@RestController
@RequestMapping("/evaluation")
public class EvaluationController {

    @Autowired
    private EvaluationService evaluationService;

    /**
     * 查询列表
     */
    @GetMapping("/list")
    public R<List<Evaluation>> list() {
        return R.ok(evaluationService.list());
    }

    /**
     * 按工单查评价（订单详情页展示「我的评价」）
     */
    @GetMapping("/listByOrder")
    public R<EvaluationVO> listByOrder(@RequestParam("orderId") Long orderId) {
        return R.ok(evaluationService.getVOByOrderId(orderId));
    }

    /**
     * 按服务商查评价（服务详情页展示所有用户的评价），不传 itemId 即该服务商的全部评价
     */
    @GetMapping("/listByProvider")
    public R<List<EvaluationVO>> listByProvider(@RequestParam("providerId") Long providerId,
                                                @RequestParam(value = "itemId", required = false) Integer itemId) {
        return R.ok(evaluationService.listVO(providerId, itemId));
    }

    /**
     * 根据 ID 查询详情
     */
    @GetMapping("/{id}")
    public R<Evaluation> detail(@PathVariable Long id) {
        return R.ok(evaluationService.getDetailById(id));
    }

    /**
     * 新增
     */
    @PostMapping("/save")
    public R<Boolean> save(@RequestBody Evaluation record) {
        return R.ok(evaluationService.saveOrUpdateRecord(record));
    }

    /**
     * 更新
     */
    @PutMapping("/update")
    public R<Boolean> update(@RequestBody Evaluation record) {
        return R.ok(evaluationService.saveOrUpdateRecord(record));
    }

    /**
     * 根据 ID 删除
     */
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Long id) {
        return R.ok(evaluationService.removeRecordById(id));
    }
}
