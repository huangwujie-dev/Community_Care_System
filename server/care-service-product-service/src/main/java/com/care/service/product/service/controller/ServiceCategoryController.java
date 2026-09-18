package com.care.service.product.service.controller;

import com.care.common.R;
import com.care.service.product.service.entity.ServiceCategory;
import com.care.service.product.service.service.ServiceCategoryService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 服务分类 控制器
 */
@RestController
@RequestMapping("/service/serviceCategory")
public class ServiceCategoryController {

    @Autowired
    private ServiceCategoryService serviceCategoryService;

    @GetMapping("/list")
    public R<List<ServiceCategory>> list() {
        return R.ok(serviceCategoryService.list());
    }

    @GetMapping("/{id}")
    public R<ServiceCategory> detail(@PathVariable Integer id) {
        return R.ok(serviceCategoryService.getDetailById(id));
    }

    @PostMapping("/save")
    public R<Boolean> save(@RequestBody ServiceCategory record) {
        return R.ok(serviceCategoryService.saveOrUpdateRecord(record));
    }

    @PutMapping("/update")
    public R<Boolean> update(@RequestBody ServiceCategory record) {
        return R.ok(serviceCategoryService.saveOrUpdateRecord(record));
    }

    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Integer id) {
        return R.ok(serviceCategoryService.removeRecordById(id));
    }
}