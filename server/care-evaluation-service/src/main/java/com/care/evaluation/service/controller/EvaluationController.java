package com.care.evaluation.service.controller;

import com.care.common.R;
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
