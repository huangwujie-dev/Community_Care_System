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
 *
 * <p>身份一律取网关注入头；读接口按归属过滤，写接口在 Service 层校验归属。
 * 绑定关系的创建只能走 {@code /bindRegister}（含手机验证码），
 * 通用 {@code /save} 仅平台运营可用，避免绕过验证码直接插绑定关系提权。</p>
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
        return R.ok(familyBindService.bindRegister(elderlyUserId, request));
    }

    /**
     * 查询列表（老人看自己的家属，家属看自己绑定的老人，平台运营看全部）
     */
    @GetMapping("/list")
    public R<List<FamilyBind>> list(@RequestParam(required = false) Long elderlyUserId,
                                     @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                                     @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(familyBindService.listVisible(elderlyUserId, currentUser, currentRole));
    }

    /**
     * 根据 ID 查询详情
     */
    @GetMapping("/{id}")
    public R<FamilyBind> detail(@PathVariable Long id,
                                 @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                                 @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(familyBindService.getDetailById(id, currentUser, currentRole));
    }

    /**
     * 新增（仅平台运营；客户端请走 bindRegister）
     */
    @PostMapping("/save")
    public R<Boolean> save(@RequestBody FamilyBind record) {
        return R.ok(familyBindService.saveRecord(record));
    }

    /**
     * 更新
     */
    @PutMapping("/update")
    public R<Boolean> update(@RequestBody FamilyBind record,
                             @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                             @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(familyBindService.updateRecord(record, currentUser, currentRole));
    }

    /**
     * 根据 ID 删除
     */
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Long id,
                              @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                              @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(familyBindService.removeRecordById(id, currentUser, currentRole));
    }
}
