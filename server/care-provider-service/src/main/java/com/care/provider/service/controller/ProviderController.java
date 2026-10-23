package com.care.provider.service.controller;

import com.care.common.R;
import com.care.common.security.RequireRole;
import com.care.common.security.Roles;
import com.care.provider.service.dto.CommunityContactVO;
import com.care.provider.service.dto.ProviderRegisterRequest;
import com.care.provider.service.entity.Provider;
import com.care.provider.service.mapper.ProviderMapper;
import com.care.provider.service.service.ProviderService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * 服务商表 控制器
 */
@RestController
@RequestMapping("/provider")
public class ProviderController {

    @Autowired
    private ProviderService providerService;

    @Autowired
    private ProviderMapper providerMapper;

    /**
     * 查询列表
     *
     * <p>不传分页参数返回数组（最多 500 条）；传 pageNum/pageSize 返回分页对象。</p>
     */
    @GetMapping("/list")
    public R<?> list(@RequestParam(required = false) Long pageNum,
                     @RequestParam(required = false) Integer pageSize) {
        return R.ok(providerService.listPage(pageNum, pageSize));
    }

    /**
     * 根据 ID 查询详情
     */
    @GetMapping("/{id}")
    public R<Provider> detail(@PathVariable Long id) {
        return R.ok(providerService.getDetailById(id));
    }

    /**
     * 新增（仅平台管理员；服务商自助入驻走 /provider/register 白名单接口）
     */
    @RequireRole({Roles.ADMIN})
    @PostMapping("/save")
    public R<Boolean> save(@RequestBody Provider record) {
        return R.ok(providerService.saveOrUpdateRecord(record));
    }

    /**
     * 更新（服务商 3 仅能维护本机构资料；平台 9 可管理全部）
     *
     * <p>服务商分支会强制清空资质审核字段：否则改资料时顺手带上 {@code status=1}
     * 就能把自己「审核通过」，平台审核形同虚设。</p>
     */
    @RequireRole({Roles.PROVIDER, Roles.ADMIN})
    @PutMapping("/update")
    public R<Boolean> update(@RequestBody Provider record,
                             @RequestHeader(value = "X-User-Role", required = false) Integer role,
                             @RequestHeader(value = "X-User-Id", required = false) Long currentUserId) {
        if (role != null && role == Roles.PROVIDER) {
            if (currentUserId == null) {
                return R.error(401, "未登录或登录已过期");
            }
            Long ownProviderId = providerMapper.selectProviderIdByUserId(currentUserId);
            if (ownProviderId == null) {
                return R.error(403, "当前账号未关联服务商");
            }
            record.setId(ownProviderId);   // 强制改自己的机构，避免改到别家
            record.setStatus(null);        // 资质审核状态由平台维护
            record.setAuditRemark(null);
        }
        return R.ok(providerService.saveOrUpdateRecord(record));
    }

    /**
     * 根据 ID 删除（仅平台管理员）
     */
    @RequireRole({Roles.ADMIN})
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Long id) {
        return R.ok(providerService.removeRecordById(id));
    }

    /**
     * 社区服务商联系方式（小程序一键 SOS「呼叫社区」用它取拨号号码）
     */
    @GetMapping("/communityContact")
    public R<CommunityContactVO> communityContact(@RequestParam(required = false) Long userId,
                                                  @RequestParam(required = false) Integer communityId,
                                                  @RequestParam(required = false) String communityName) {
        CommunityContactVO vo = providerService.getCommunityContact(userId, communityId, communityName);
        if (vo == null) {
            return R.error(404, "暂无服务商联系电话");
        }
        return R.ok(vo);
    }

    /**
     * 服务商入驻申请（创建机构 + 账号）
     */
    @PostMapping("/register")
    public R<Boolean> register(@RequestBody ProviderRegisterRequest request) {
        return R.ok(providerService.register(request));
    }

    /**
     * 管理员审核服务商（仅平台 9）
     */
    @RequireRole({Roles.ADMIN})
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

    /**
     * 查询可服务社区（服务商平台「可服务社区」设置页回显用）
     * <p>role3 自动取本机构；role9 可传 providerId 查指定机构。返回逗号分隔原文与数组两种形式。</p>
     */
    @GetMapping("/serviceArea")
    public R<Map<String, Object>> serviceArea(@RequestHeader(value = "X-User-Role", required = false) String role,
                                              @RequestHeader(value = "X-User-Id", required = false) String userId,
                                              @RequestParam(required = false) Long providerId) {
        Long pid = resolveProviderId(role, userId, providerId);
        if (pid == null) {
            return R.error(403, "无权查看该机构服务范围");
        }
        Provider provider = providerService.getById(pid);
        if (provider == null) {
            return R.error(404, "机构不存在");
        }
        Map<String, Object> result = new HashMap<>();
        result.put("providerId", pid);
        result.put("serviceArea", provider.getServiceArea() == null ? "" : provider.getServiceArea());
        List<String> names = new ArrayList<>();
        if (provider.getServiceArea() != null && !provider.getServiceArea().trim().isEmpty()) {
            for (String n : provider.getServiceArea().split(",")) {
                if (n != null && !n.trim().isEmpty()) {
                    names.add(n.trim());
                }
            }
        }
        result.put("communities", names);
        return R.ok(result);
    }

    /**
     * 保存可服务社区（服务商平台多选保存）
     * <p>role3 只能改本机构；role9 可代改。names 为社区名称列表（care_provider.service_area 逗号分隔存储）。</p>
     */
    @PutMapping("/serviceArea")
    public R<Boolean> saveServiceArea(@RequestHeader(value = "X-User-Role", required = false) String role,
                                      @RequestHeader(value = "X-User-Id", required = false) String userId,
                                      @RequestParam(required = false) Long providerId,
                                      @RequestBody Map<String, Object> body) {
        Long pid = resolveProviderId(role, userId, providerId);
        if (pid == null) {
            return R.error(403, "无权修改该机构服务范围");
        }
        Object raw = body == null ? null : body.get("names");
        if (!(raw instanceof List)) {
            return R.error(400, "参数格式错误：缺少 names 列表");
        }
        @SuppressWarnings("unchecked")
        List<String> names = (List<String>) raw;
        StringBuilder joined = new StringBuilder();
        for (Object n : names) {
            if (n == null) continue;
            String name = String.valueOf(n).trim();
            if (name.isEmpty() || name.contains(",")) continue;
            if (joined.length() > 0) joined.append(',');
            joined.append(name);
        }
        Provider record = new Provider();
        record.setId(pid);
        record.setServiceArea(joined.toString());
        return R.ok(providerService.updateById(record));
    }

    /**
     * 归属解析：role9 可指定任意机构；role3 只能操作自己所属机构；其余拒绝
     */
    private Long resolveProviderId(String role, String userId, Long providerId) {
        if ("9".equals(role)) {
            return providerId;
        }
        if ("3".equals(role) && userId != null) {
            try {
                return providerMapper.selectProviderIdByUserId(Long.parseLong(userId));
            } catch (NumberFormatException e) {
                return null;
            }
        }
        return null;
    }
}
