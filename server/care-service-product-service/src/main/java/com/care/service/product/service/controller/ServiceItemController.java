package com.care.service.product.service.controller;

import com.care.common.R;
import com.care.service.product.service.entity.ServiceItem;
import com.care.service.product.service.service.ServiceItemService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 服务项 控制器
 */
@RestController
@RequestMapping("/service/serviceItem")
public class ServiceItemController {

    @Autowired
    private ServiceItemService serviceItemService;

    @GetMapping("/list")
    public R<List<ServiceItem>> list() {
        return R.ok(serviceItemService.list());
    }

    @GetMapping("/{id}")
    public R<ServiceItem> detail(@PathVariable Integer id) {
        return R.ok(serviceItemService.getDetailById(id));
    }

    @PostMapping("/save")
    public R<Boolean> save(@RequestBody ServiceItem record) {
        return R.ok(serviceItemService.saveOrUpdateRecord(record));
    }

    @PutMapping("/update")
    public R<Boolean> update(@RequestBody ServiceItem record) {
        return R.ok(serviceItemService.saveOrUpdateRecord(record));
    }

    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Integer id) {
        return R.ok(serviceItemService.removeRecordById(id));
    }
}