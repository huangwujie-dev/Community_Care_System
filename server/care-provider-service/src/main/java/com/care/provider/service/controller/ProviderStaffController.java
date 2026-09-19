package com.care.provider.service.controller;

import com.care.common.R;
import com.care.provider.service.entity.ProviderStaff;
import com.care.provider.service.service.ProviderStaffService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 服务人员表 控制器
 */
@RestController
@RequestMapping("/provider/providerStaff")
public class ProviderStaffController {

    @Autowired
    private ProviderStaffService providerStaffService;

    /**
     * 查询列表
     */
    @GetMapping("/list")
    public R<List<ProviderStaff>> list() {
        return R.ok(providerStaffService.list());
    }

    /**
     * 根据 ID 查询详情
     */
    @GetMapping("/{id}")
    public R<ProviderStaff> detail(@PathVariable Long id) {
        return R.ok(providerStaffService.getDetailById(id));
    }

    /**
     * 新增
     */
    @PostMapping("/save")
    public R<Boolean> save(@RequestBody ProviderStaff record) {
        return R.ok(providerStaffService.saveOrUpdateRecord(record));
    }

    /**
     * 更新
     */
    @PutMapping("/update")
    public R<Boolean> update(@RequestBody ProviderStaff record) {
        return R.ok(providerStaffService.saveOrUpdateRecord(record));
    }

    /**
     * 根据 ID 删除
     */
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Long id) {
        return R.ok(providerStaffService.removeRecordById(id));
    }

    /**
     * 按服务商查询员工列表
     */
    @GetMapping("/listByProvider/{providerId}")
    public R<List<ProviderStaff>> listByProvider(@PathVariable Long providerId) {
        return R.ok(providerStaffService.lambdaQuery().eq(ProviderStaff::getProviderId, providerId).list());
    }

    /**
     * 按社区查询员工列表（community_id 为逗号分隔的多社区 ID，用 FIND_IN_SET 匹配）
     */
    @GetMapping("/listByCommunity/{communityId}")
    public R<List<ProviderStaff>> listByCommunity(@PathVariable Integer communityId) {
        return R.ok(providerStaffService.query()
                .apply("FIND_IN_SET({0}, community_id)", communityId)
                .list());
    }
}
