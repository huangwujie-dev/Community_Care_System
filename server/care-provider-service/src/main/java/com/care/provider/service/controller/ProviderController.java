package com.care.provider.service.controller;

import com.care.common.R;
import com.care.provider.service.dto.ProviderRegisterRequest;
import com.care.provider.service.entity.Provider;
import com.care.provider.service.service.ProviderService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 服务商表 控制器
 */
@RestController
@RequestMapping("/provider")
public class ProviderController {

    @Autowired
    private ProviderService providerService;

    /**
     * 查询列表
     */
    @GetMapping("/list")
    public R<List<Provider>> list() {
        return R.ok(providerService.list());
    }

    /**
     * 根据 ID 查询详情
     */
    @GetMapping("/{id}")
    public R<Provider> detail(@PathVariable Long id) {
        return R.ok(providerService.getDetailById(id));
    }

    /**
     * 新增
     */
    @PostMapping("/save")
    public R<Boolean> save(@RequestBody Provider record) {
        return R.ok(providerService.saveOrUpdateRecord(record));
    }

    /**
     * 更新
     */
    @PutMapping("/update")
    public R<Boolean> update(@RequestBody Provider record) {
        return R.ok(providerService.saveOrUpdateRecord(record));
    }

    /**
     * 根据 ID 删除
     */
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Long id) {
        return R.ok(providerService.removeRecordById(id));
    }

    /**
     * 服务商入驻申请（创建机构 + 账号）
     */
    @PostMapping("/register")
    public R<Boolean> register(@RequestBody ProviderRegisterRequest request) {
        try {
            return R.ok(providerService.register(request));
        } catch (RuntimeException e) {
            return R.error(400, e.getMessage());
        }
    }

    /**
     * 管理员审核服务商
     */
    @PutMapping("/audit/{id}")
    public R<Boolean> audit(@PathVariable Long id, @RequestParam Integer status, @RequestParam(required = false) String remark) {
        return R.ok(providerService.audit(id, status, remark));
    }

    /**
     * 按状态查询服务商
     */
    @GetMapping("/listByStatus/{status}")
    public R<List<Provider>> listByStatus(@PathVariable Integer status) {
        return R.ok(providerService.lambdaQuery().eq(Provider::getStatus, status).list());
    }
}
