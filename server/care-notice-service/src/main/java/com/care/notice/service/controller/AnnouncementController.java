package com.care.notice.service.controller;

import com.care.common.R;
import com.care.notice.service.entity.Announcement;
import com.care.notice.service.service.AnnouncementService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 社区公告 控制器
 * 平台(role 9)发布直接生效；服务商(role 3)发布需平台审核
 */
@RestController
@RequestMapping("/notice/announcement")
public class AnnouncementController {

    @Autowired
    private AnnouncementService announcementService;

    /**
     * 全部公告（平台管理端）
     *
     * <p>不传分页参数返回数组（最多 500 条）；传 pageNum/pageSize 返回分页对象。</p>
     */
    @GetMapping("/list")
    public R<?> list(@RequestParam(required = false) Long pageNum,
                     @RequestParam(required = false) Integer pageSize) {
        return R.ok(announcementService.listPage(pageNum, pageSize));
    }

    /**
     * 已发布公告（小程序端），按发布时间倒序
     */
    @GetMapping("/listPublished")
    public R<List<Announcement>> listPublished() {
        return R.ok(announcementService.listPublished());
    }

    /**
     * 我发布的公告（服务商工作台），发布人取网关注入的当前用户
     */
    @GetMapping("/listMine")
    public R<List<Announcement>> listMine(@RequestHeader(value = "X-User-Id", required = false) Long userId) {
        return R.ok(announcementService.listByPublisher(userId));
    }

    /**
     * 公告详情
     */
    @GetMapping("/{id}")
    public R<Announcement> detail(@PathVariable Long id) {
        return R.ok(announcementService.getById(id));
    }

    /**
     * 发布公告：发布人信息以网关注入的登录身份为准，防止伪造
     */
    @PostMapping("/save")
    public R<Boolean> save(@RequestBody Announcement record,
                           @RequestHeader(value = "X-User-Id", required = false) Long userId,
                           @RequestHeader(value = "X-User-Role", required = false) Integer role,
                           @RequestHeader(value = "X-User-Name", required = false) String name) {
        record.setPublisherId(userId);
        record.setPublisherRole(role);
        // 网关对中文名做了 URL 编码（HTTP 头 ISO-8859-1 会乱码），这里还原
        if (name != null && !name.isEmpty()) {
            try {
                name = java.net.URLDecoder.decode(name, java.nio.charset.StandardCharsets.UTF_8);
            } catch (IllegalArgumentException ignore) {
                // 名字本身不含 % 转义时保持原值
            }
        }
        record.setPublisherName(name);
        record.setId(null);
        record.setStatus(null);
        return R.ok(announcementService.submit(record));
    }

    /**
     * 编辑已发布公告（仅平台 role 9）
     *
     * <p>平台发布的公告直接生效、没有草稿态，所以"改公告"只能针对已发布(status=1)的那几条；
     * 待审核(0)/已拒绝(2) 的公告仍走审核或删除，避免借编辑绕过审核流。
     * 可改字段只有标题/类型/内容/封面，发布人、发布时间、状态由服务层锁死。</p>
     */
    @PutMapping("/update/{id}")
    public R<Boolean> update(@PathVariable Long id,
                             @RequestBody Announcement record,
                             @RequestHeader(value = "X-User-Role", required = false) Integer role) {
        if (role == null || role != 9) {
            return R.error(403, "仅平台运营可编辑公告");
        }
        return R.ok(announcementService.updatePublished(id, record));
    }

    /**
     * 平台审核服务商提交的公告（仅平台 role 9）
     */
    @PutMapping("/audit/{id}")
    public R<Boolean> audit(@PathVariable Long id,
                            @RequestParam boolean pass,
                            @RequestParam(required = false) String remark,
                            @RequestHeader(value = "X-User-Role", required = false) Integer role) {
        if (role == null || role != 9) {
            return R.error("仅平台运营可审核公告");
        }
        return R.ok(announcementService.audit(id, pass, remark));
    }

    /**
     * 删除公告（平台或发布人本人）
     */
    @DeleteMapping("/{id}")
    public R<Boolean> delete(@PathVariable Long id,
                             @RequestHeader(value = "X-User-Id", required = false) Long userId,
                             @RequestHeader(value = "X-User-Role", required = false) Integer role) {
        Announcement a = announcementService.getById(id);
        if (a == null) {
            return R.error("公告不存在");
        }
        boolean isAdmin = role != null && role == 9;
        boolean isOwner = userId != null && userId.equals(a.getPublisherId());
        if (!isAdmin && !isOwner) {
            return R.error("无权删除该公告");
        }
        return R.ok(announcementService.removeById(id));
    }
}
