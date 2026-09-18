package com.care.service.product.service.controller;

import com.care.common.R;
import com.care.service.product.service.dto.ProviderServiceVO;
import com.care.service.product.service.entity.ProviderService;
import com.care.service.product.service.service.ProviderServiceService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 服务商定价 控制器
 */
@RestController
@RequestMapping("/service/providerService")
public class ProviderServiceController {

    @Autowired
    private ProviderServiceService providerServiceService;

    @GetMapping("/list")
    public R<List<ProviderServiceVO>> list(@RequestParam(required = false) Integer categoryId) {
        return R.ok(providerServiceService.listOnShelf(categoryId));
    }

    @GetMapping("/listByProvider/{providerId}")
    public R<List<ProviderServiceVO>> listByProvider(@PathVariable Long providerId) {
        return R.ok(providerServiceService.listByProvider(providerId));
    }

    @GetMapping("/listByStatus/{status}")
    public R<List<ProviderServiceVO>> listByStatus(@PathVariable Integer status) {
        return R.ok(providerServiceService.listByStatus(status));
    }

    @PutMapping("/audit/{id}")
    public R<Boolean> audit(@PathVariable Long id, @RequestParam Integer status, @RequestParam(required = false) String remark) {
        return R.ok(providerServiceService.audit(id, status, remark));
    }

    @GetMapping("/{id}")
    public R<ProviderServiceVO> detail(@PathVariable Long id) {
        return R.ok(providerServiceService.getDetailVO(id));
    }

    @PostMapping("/save")
    public R<Boolean> save(@RequestBody ProviderService record) {
        return R.ok(providerServiceService.saveOrUpdateRecord(record));
    }

    @PutMapping("/update")
    public R<Boolean> update(@RequestBody ProviderService record) {
        return R.ok(providerServiceService.saveOrUpdateRecord(record));
    }

    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Long id) {
        return R.ok(providerServiceService.removeRecordById(id));
    }
}