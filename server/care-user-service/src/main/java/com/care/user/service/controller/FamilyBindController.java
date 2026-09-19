package com.care.user.service.controller;

import com.care.common.R;
import com.care.user.service.dto.FamilyBindRegisterRequest;
import com.care.user.service.entity.FamilyBind;
import com.care.user.service.service.FamilyBindService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 家属绑定关系 控制器
 */
@RestController
@RequestMapping("/user/familyBind")
public class FamilyBindController {

    @Autowired
    private FamilyBindService familyBindService;

    /**
     * 亲属绑定：注册（或复用）家属账号并建立绑定关系，需登录（老人/家属端）
     */
    @PostMapping("/bindRegister")
    public R<FamilyBind> bindRegister(@RequestBody FamilyBindRegisterRequest request,
                                      @RequestHeader(value = "X-User-Id", required = false) Long elderlyUserId) {
        try {
            return R.ok(familyBindService.bindRegister(elderlyUserId, request));
        } catch (RuntimeException e) {
            return R.error(400, e.getMessage());
        }
    }

    /**
     * 查询列表
     */
    @GetMapping("/list")
    public R<List<FamilyBind>> list() {
        return R.ok(familyBindService.list());
    }

    /**
     * 根据 ID 查询详情
     */
    @GetMapping("/{id}")
    public R<FamilyBind> detail(@PathVariable Long id) {
        return R.ok(familyBindService.getDetailById(id));
    }

    /**
     * 新增
     */
    @PostMapping("/save")
    public R<Boolean> save(@RequestBody FamilyBind record) {
        return R.ok(familyBindService.saveOrUpdateRecord(record));
    }

    /**
     * 更新
     */
    @PutMapping("/update")
    public R<Boolean> update(@RequestBody FamilyBind record) {
        return R.ok(familyBindService.saveOrUpdateRecord(record));
    }

    /**
     * 根据 ID 删除
     */
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Long id) {
        return R.ok(familyBindService.removeRecordById(id));
    }
}
