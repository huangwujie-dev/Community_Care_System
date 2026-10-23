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

    /**
     * 小程序端上架服务列表。
     * <p>categoryId 可选按分类过滤；communityName 可选传「我的小区」，
     * 可服务该社区的服务商服务排最前（优先显示附近）。</p>
     */
    @GetMapping("/list")
    public R<List<ProviderServiceVO>> list(@RequestParam(required = false) Integer categoryId,
                                           @RequestParam(required = false) String communityName) {
        return R.ok(providerServiceService.listOnShelf(categoryId, communityName));
    }

    @GetMapping("/listByProvider/{providerId}")
    public R<List<ProviderServiceVO>> listByProvider(@PathVariable Long providerId) {
        return R.ok(providerServiceService.listByProvider(providerId));
    }

    @GetMapping("/listByStatus/{status}")
    public R<List<ProviderServiceVO>> listByStatus(@PathVariable Integer status) {
        return R.ok(providerServiceService.listByStatus(status));
    }

    /**
     * 服务商自主上下架（status：0 下架 / 1 上架）
     * <p>身份取网关注入的 X-User-Role / X-User-Id，仅本机构服务商或平台管理员可操作。</p>
     */
    @PutMapping("/toggleStatus/{id}")
    public R<Boolean> toggleStatus(@PathVariable Long id,
                                   @RequestParam Integer status,
                                   @RequestHeader(value = "X-User-Role", required = false) String role,
                                   @RequestHeader(value = "X-User-Id", required = false) String userId) {
        return R.ok(providerServiceService.toggleOnShelf(id, status, role, userId));
    }

    /**
     * 平台审核服务上架（仅平台运营）
     */
    @PutMapping("/audit/{id}")
    public R<Boolean> audit(@PathVariable Long id, @RequestParam Integer status, @RequestParam(required = false) String remark) {
        return R.ok(providerServiceService.audit(id, status, remark));
    }

    @GetMapping("/{id}")
    public R<ProviderServiceVO> detail(@PathVariable Long id) {
        return R.ok(providerServiceService.getDetailVO(id));
    }

    /**
     * 新增服务定价（只能为本机构添加，平台运营不受限）
     */
    @PostMapping("/save")
    public R<Boolean> save(@RequestBody ProviderService record,
                            @RequestHeader(value = "X-User-Role", required = false) String role,
                            @RequestHeader(value = "X-User-Id", required = false) String userId) {
        return R.ok(providerServiceService.saveOrUpdateRecord(record, role, userId));
    }

    /**
     * 修改服务定价（只能改本机构的）
     */
    @PutMapping("/update")
    public R<Boolean> update(@RequestBody ProviderService record,
                              @RequestHeader(value = "X-User-Role", required = false) String role,
                              @RequestHeader(value = "X-User-Id", required = false) String userId) {
        return R.ok(providerServiceService.saveOrUpdateRecord(record, role, userId));
    }

    /**
     * 删除服务定价（只能删本机构的）
     */
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Long id,
                              @RequestHeader(value = "X-User-Role", required = false) String role,
                              @RequestHeader(value = "X-User-Id", required = false) String userId) {
        return R.ok(providerServiceService.removeRecordById(id, role, userId));
    }
}