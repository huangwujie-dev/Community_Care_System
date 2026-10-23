package com.care.provider.service.controller;

import com.care.common.R;
import com.care.provider.service.entity.ProviderStaff;
import com.care.provider.service.service.ProviderStaffService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 服务人员表 控制器
 *
 * <p>身份取网关注入头；服务商只能维护本机构的员工（Service 层校验归属）。</p>
 */
@RestController
@RequestMapping("/provider/providerStaff")
public class ProviderStaffController {

    @Autowired
    private ProviderStaffService providerStaffService;

    /**
     * 查询列表（仅平台运营）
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
     * 新增（服务商只能为本机构添加）
     */
    @PostMapping("/save")
    public R<Boolean> save(@RequestBody ProviderStaff record,
                            @RequestHeader(value = "X-User-Role", required = false) Integer role,
                            @RequestHeader(value = "X-User-Id", required = false) Long currentUser) {
        return R.ok(providerStaffService.saveOrUpdateRecord(record, role, currentUser));
    }

    /**
     * 更新（只能改本机构的员工）
     */
    @PutMapping("/update")
    public R<Boolean> update(@RequestBody ProviderStaff record,
                             @RequestHeader(value = "X-User-Role", required = false) Integer role,
                             @RequestHeader(value = "X-User-Id", required = false) Long currentUser) {
        return R.ok(providerStaffService.saveOrUpdateRecord(record, role, currentUser));
    }

    /**
     * 根据 ID 删除（只能删本机构的员工）
     */
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Long id,
                              @RequestHeader(value = "X-User-Role", required = false) Integer role,
                              @RequestHeader(value = "X-User-Id", required = false) Long currentUser) {
        return R.ok(providerStaffService.removeRecordById(id, role, currentUser));
    }

    /**
     * 按服务商查询员工列表
     */
    @GetMapping("/listByProvider/{providerId}")
    public R<List<ProviderStaff>> listByProvider(@PathVariable Long providerId,
                                                  @RequestHeader(value = "X-User-Role", required = false) Integer role,
                                                  @RequestHeader(value = "X-User-Id", required = false) Long currentUser) {
        return R.ok(providerStaffService.listByProvider(providerId, role, currentUser));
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
