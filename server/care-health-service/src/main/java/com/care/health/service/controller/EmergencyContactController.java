package com.care.health.service.controller;

import com.care.common.BusinessException;
import com.care.common.R;
import com.care.health.service.entity.EmergencyContact;
import com.care.health.service.service.EmergencyContactService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 紧急联系人 控制器
 *
 * 小程序「我的紧急联系人」页：输入手机号即可绑定，可修改、删除。
 *
 * <p>身份一律取网关注入的 X-User-Id / X-User-Role。请求体/查询参数里的 userId
 * 只作为「目标用户」的声明，非管理员会被强制覆盖成当前登录用户，
 * 否则传别人的 id 就能代读代删他人的紧急联系人。</p>
 */
@RestController
@RequestMapping("/health/emergencyContact")
public class EmergencyContactController {

    @Autowired
    private EmergencyContactService emergencyContactService;

    private static final String PHONE_REGEX = "^1\\d{10}$";

    /**
     * 查询某用户已绑定的紧急联系人
     */
    @GetMapping("/list")
    public R<List<EmergencyContact>> list(@RequestParam(required = false) Long userId,
                                           @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                                           @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        return R.ok(emergencyContactService.listByUser(userId, currentUser, currentRole));
    }

    /**
     * 新增绑定（只需手机号，称呼与关系可选）
     */
    @PostMapping("/save")
    public R<EmergencyContact> save(@RequestBody EmergencyContact record,
                                     @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                                     @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        Long owner = emergencyContactService.resolveOwner(record.getUserId(), currentUser, currentRole);
        String phone = record.getPhone() == null ? "" : record.getPhone().trim();
        if (!phone.matches(PHONE_REGEX)) {
            throw new BusinessException("请输入正确的 11 位手机号");
        }
        if (emergencyContactService.isPhoneBound(owner, phone, null)) {
            throw new BusinessException("该手机号已绑定为紧急联系人");
        }
        record.setUserId(owner);
        record.setPhone(phone);
        record.setName(StringUtils.hasText(record.getName()) ? record.getName().trim() : "紧急联系人");
        record.setRelation(StringUtils.hasText(record.getRelation()) ? record.getRelation().trim() : "亲属");
        boolean ok = emergencyContactService.bind(record);
        if (!ok) {
            throw new BusinessException("绑定失败，请稍后重试");
        }
        return R.ok("绑定成功", record);
    }

    /**
     * 修改绑定的紧急联系人
     */
    @PutMapping("/update")
    public R<EmergencyContact> update(@RequestBody EmergencyContact record,
                                       @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                                       @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        if (record.getId() == null) {
            throw new BusinessException("缺少联系人标识");
        }
        EmergencyContact exist = emergencyContactService.getOwnedForWrite(record.getId(), currentUser, currentRole);
        String phone = record.getPhone() == null ? "" : record.getPhone().trim();
        if (!phone.matches(PHONE_REGEX)) {
            throw new BusinessException("请输入正确的 11 位手机号");
        }
        if (emergencyContactService.isPhoneBound(exist.getUserId(), phone, record.getId())) {
            throw new BusinessException("该手机号已绑定为紧急联系人");
        }
        exist.setPhone(phone);
        exist.setName(StringUtils.hasText(record.getName()) ? record.getName().trim() : "紧急联系人");
        exist.setRelation(StringUtils.hasText(record.getRelation()) ? record.getRelation().trim() : "亲属");
        if (record.getSortOrder() != null) {
            exist.setSortOrder(record.getSortOrder());
        }
        if (!emergencyContactService.updateById(exist)) {
            throw new BusinessException("修改失败，请稍后重试");
        }
        return R.ok("修改成功", exist);
    }

    /**
     * 删除绑定的紧急联系人
     */
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Long id,
                              @RequestHeader(value = "X-User-Id", required = false) Long currentUser,
                              @RequestHeader(value = "X-User-Role", required = false) Integer currentRole) {
        if (!emergencyContactService.removeOwned(id, currentUser, currentRole)) {
            throw new BusinessException("联系人不存在或无权操作");
        }
        return R.ok(true);
    }
}
