package com.care.service.product.service.controller;

import com.care.common.R;
import com.care.service.product.service.entity.ProviderService;
import com.care.service.product.service.service.ProviderServiceService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 服务商定价 控制器
 */
@RestController
@RequestMapping("/providerService")
public class ProviderServiceController {

    @Autowired
    private ProviderServiceService providerServiceService;

    @GetMapping("/list")
    public R<List<ProviderService>> list() {
        return R.ok(providerServiceService.list());
    }

    @GetMapping("/{id}")
    public R<ProviderService> detail(@PathVariable Long id) {
        return R.ok(providerServiceService.getDetailById(id));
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