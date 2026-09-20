package com.care.health.service.controller;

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
    public R<List<EmergencyContact>> list(@RequestParam Long userId) {
        if (userId == null) {
            return R.error("缺少用户标识");
        }
        return R.ok(emergencyContactService.listByUser(userId));
    }

    /**
     * 新增绑定（只需手机号，称呼与关系可选）
     */
    @PostMapping("/save")
    public R<EmergencyContact> save(@RequestBody EmergencyContact record) {
        if (record.getUserId() == null) {
            return R.error("缺少用户标识");
        }
        String phone = record.getPhone() == null ? "" : record.getPhone().trim();
        if (!phone.matches(PHONE_REGEX)) {
            return R.error("请输入正确的 11 位手机号");
        }
        if (emergencyContactService.isPhoneBound(record.getUserId(), phone, null)) {
            return R.error("该手机号已绑定为紧急联系人");
        }
        record.setPhone(phone);
        record.setName(StringUtils.hasText(record.getName()) ? record.getName().trim() : "紧急联系人");
        record.setRelation(StringUtils.hasText(record.getRelation()) ? record.getRelation().trim() : "亲属");
        boolean ok = emergencyContactService.bind(record);
        return ok ? R.ok("绑定成功", record) : R.error("绑定失败，请稍后重试");
    }

    /**
     * 修改绑定的紧急联系人
     */
    @PutMapping("/update")
    public R<EmergencyContact> update(@RequestBody EmergencyContact record) {
        if (record.getId() == null) {
            return R.error("缺少联系人标识");
        }
        EmergencyContact exist = emergencyContactService.getOwned(record.getId(), record.getUserId());
        if (exist == null) {
            return R.error("联系人不存在或无权操作");
        }
        String phone = record.getPhone() == null ? "" : record.getPhone().trim();
        if (!phone.matches(PHONE_REGEX)) {
            return R.error("请输入正确的 11 位手机号");
        }
        if (emergencyContactService.isPhoneBound(exist.getUserId(), phone, record.getId())) {
            return R.error("该手机号已绑定为紧急联系人");
        }
        exist.setPhone(phone);
        exist.setName(StringUtils.hasText(record.getName()) ? record.getName().trim() : "紧急联系人");
        exist.setRelation(StringUtils.hasText(record.getRelation()) ? record.getRelation().trim() : "亲属");
        if (record.getSortOrder() != null) {
            exist.setSortOrder(record.getSortOrder());
        }
        boolean ok = emergencyContactService.updateById(exist);
        return ok ? R.ok("修改成功", exist) : R.error("修改失败，请稍后重试");
    }

    /**
     * 删除绑定的紧急联系人
     */
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Long id, @RequestParam(required = false) Long userId) {
        boolean ok = emergencyContactService.removeOwned(id, userId);
        return ok ? R.ok(true) : R.error("联系人不存在或无权操作");
    }
}
