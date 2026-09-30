package com.care.user.service.controller;

import com.care.common.R;
import com.care.user.service.entity.Community;
import com.care.user.service.mapper.CommunityMapper;
import com.care.user.service.service.CommunityService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 社区 控制器
 * <p>list 对外公开（登录即可访问）；增删改仅平台运营（role 9）。</p>
 */
@RestController
@RequestMapping("/user/community")
public class CommunityController {

    @Autowired
    private CommunityService communityService;

    @Autowired
    private CommunityMapper communityMapper;

    /**
     * 查询社区列表（平台维护的「支持服务的小区」，小程序选小区/服务商选服务范围共用）
     */
    @GetMapping("/list")
    public R<List<Community>> list() {
        return R.ok(communityService.list());
    }

    /**
     * 新增社区（仅平台运营）
     */
    @PostMapping("/save")
    public R<Boolean> save(@RequestBody Community record,
                           @RequestHeader(value = "X-User-Role", required = false) String role) {
        if (!"9".equals(role)) {
            return R.error(403, "仅平台运营可管理社区");
        }
        if (record.getName() == null || record.getName().trim().isEmpty()) {
            return R.error(400, "社区名称不能为空");
        }
        record.setId(null);
        try {
            return R.ok(communityService.save(record));
        } catch (org.springframework.dao.DuplicateKeyException e) {
            return R.error(400, "社区名称已存在");
        }
    }

    /**
     * 更新社区（仅平台运营）
     */
    @PutMapping("/update")
    public R<Boolean> update(@RequestBody Community record,
                             @RequestHeader(value = "X-User-Role", required = false) String role) {
        if (!"9".equals(role)) {
            return R.error(403, "仅平台运营可管理社区");
        }
        if (record.getId() == null) {
            return R.error(400, "缺少社区ID");
        }
        if (record.getName() == null || record.getName().trim().isEmpty()) {
            return R.error(400, "社区名称不能为空");
        }
        try {
            return R.ok(communityService.updateById(record));
        } catch (org.springframework.dao.DuplicateKeyException e) {
            return R.error(400, "社区名称已存在");
        }
    }

    /**
     * 删除社区（仅平台运营）。仍有用户归属该社区时拒绝删除。
     */
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Integer id,
                             @RequestHeader(value = "X-User-Role", required = false) String role) {
        if (!"9".equals(role)) {
            return R.error(403, "仅平台运营可管理社区");
        }
        Integer refs = communityMapper.countUserRefs(id);
        if (refs != null && refs > 0) {
            return R.error(400, "仍有 " + refs + " 位用户归属该社区，无法删除");
        }
        return R.ok(communityService.removeById(id));
    }

    /**
     * 用户自助添加小区（小程序「我的地址」找不到自己的小区时用）
     * <p>老人/家属(role 1/2)可添加；平台(role 9)也可用。名称已存在时直接返回已有社区（幂等），
     * 前端拿到后可自动选中。新小区默认无服务商覆盖，服务预约页会提示「暂无服务内容」。</p>
     */
    @PostMapping("/userAdd")
    public R<Community> userAdd(@RequestBody Community record,
                                @RequestHeader(value = "X-User-Role", required = false) String role) {
        if (!"1".equals(role) && !"2".equals(role) && !"9".equals(role)) {
            return R.error(403, "无权添加社区");
        }
        if (record.getName() == null || record.getName().trim().isEmpty()) {
            return R.error(400, "小区名称不能为空");
        }
        String name = record.getName().trim();
        // 幂等：同名小区已存在则直接返回，前端自动选中
        Community existing = communityService.lambdaQuery()
                .eq(Community::getName, name)
                .one();
        if (existing != null) {
            return R.ok(existing);
        }
        Community community = new Community();
        community.setName(name);
        community.setDistrict(record.getDistrict() == null ? "" : record.getDistrict().trim());
        community.setAddress(record.getAddress() == null ? "" : record.getAddress().trim());
        try {
            communityService.save(community);
            return R.ok(community);
        } catch (org.springframework.dao.DuplicateKeyException e) {
            // 并发下的同名插入兜底
            Community again = communityService.lambdaQuery().eq(Community::getName, name).one();
            return R.ok(again != null ? again : community);
        }
    }
}
