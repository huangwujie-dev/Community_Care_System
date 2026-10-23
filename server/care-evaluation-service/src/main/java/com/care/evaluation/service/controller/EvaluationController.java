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
     * 查询列表（仅平台运营）
     *
     * <p>不传分页参数返回数组（最多 500 条）；传 pageNum/pageSize 返回分页对象。</p>
     */
    @GetMapping("/list")
    public R<?> list(@RequestParam(required = false) Long pageNum,
                     @RequestParam(required = false) Integer pageSize) {
        return R.ok(evaluationService.listPage(pageNum, pageSize));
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
     * 当前登录用户可见的评价：
     * 服务商（role=3）返回本机构收到的评价（providerId 由服务端反查），平台运营（role=9）返回全量。
     *
     * <p>服务商端不要再调 {@code /evaluation/list}（那是管理端专用，服务商调用会 403）。</p>
     */
    @GetMapping("/mine")
    public R<List<EvaluationVO>> mine(@RequestHeader(value = "X-User-Id", required = false) Long userId,
                                      @RequestHeader(value = "X-User-Role", required = false) Integer role) {
        return R.ok(evaluationService.listMine(userId, role));
    }

    /**
     * 根据 ID 查询详情
     */
    @GetMapping("/{id}")
    public R<Evaluation> detail(@PathVariable Long id) {
        return R.ok(evaluationService.getDetailById(id));
    }

    /**
     * 新增评价：评价人身份取网关注入的 X-User-Id，不信任请求体
     */
    @PostMapping("/save")
    public R<Boolean> save(@RequestBody Evaluation record,
                            @RequestHeader(value = "X-User-Id", required = false) Long userId,
                            @RequestHeader(value = "X-User-Role", required = false) Integer role) {
        return R.ok(evaluationService.saveOrUpdateRecord(record, userId, role));
    }

    /**
     * 更新评价（仅评价人本人或平台运营）
     */
    @PutMapping("/update")
    public R<Boolean> update(@RequestBody Evaluation record,
                              @RequestHeader(value = "X-User-Id", required = false) Long userId,
                              @RequestHeader(value = "X-User-Role", required = false) Integer role) {
        return R.ok(evaluationService.saveOrUpdateRecord(record, userId, role));
    }

    /**
     * 根据 ID 删除（仅平台运营）
     */
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Long id,
                              @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(evaluationService.removeRecordById(id, currentRole));
    }
}
