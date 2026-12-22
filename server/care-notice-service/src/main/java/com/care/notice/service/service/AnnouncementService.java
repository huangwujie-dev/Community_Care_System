package com.care.notice.service.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.notice.service.entity.Announcement;
import com.care.notice.service.mapper.AnnouncementMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 社区公告 业务服务层
 * 平台(role 9)发布直接生效；服务商(role 3)发布需平台审核
 */
@Slf4j
@Service
public class AnnouncementService extends ServiceImpl<AnnouncementMapper, Announcement> {

    /**
     * 已发布公告（小程序端），按发布时间倒序
     */
    public List<Announcement> listPublished() {
        LambdaQueryWrapper<Announcement> qw = new LambdaQueryWrapper<>();
        qw.eq(Announcement::getStatus, 1)
          .orderByDesc(Announcement::getPublishTime);
        return this.list(qw);
    }

    /**
     * 全部公告（平台管理端），按提交时间倒序
     */
    public List<Announcement> listAll() {
        LambdaQueryWrapper<Announcement> qw = new LambdaQueryWrapper<>();
        qw.orderByDesc(Announcement::getCreateTime);
        return this.list(qw);
    }

    /**
     * 公告列表：不传分页参数返回数组（最多 500 条），传了返回分页对象
     */
    public Object listPage(Long pageNum, Integer pageSize) {
        return com.care.common.PageSupport.listOrPage(this, pageNum, pageSize, () ->
                com.baomidou.mybatisplus.core.toolkit.Wrappers.<Announcement>lambdaQuery()
                        .orderByDesc(Announcement::getCreateTime));
    }

    /**
     * 某发布人的公告（服务商工作台）
     */
    public List<Announcement> listByPublisher(Long publisherId) {
        LambdaQueryWrapper<Announcement> qw = new LambdaQueryWrapper<>();
        qw.eq(Announcement::getPublisherId, publisherId)
          .orderByDesc(Announcement::getCreateTime);
        return this.list(qw);
    }

    /**
     * 提交公告：平台直接发布，服务商进入待审核
     * 发布时间统一在提交时写入（服务商的公告审核通过后沿用提交时间）
     */
    public boolean submit(Announcement record) {
        if (record.getPublisherRole() != null && record.getPublisherRole() == 3) {
            record.setStatus(0);
        } else {
            record.setStatus(1);
        }
        if (record.getCreateTime() == null) {
            record.setCreateTime(LocalDateTime.now());
        }
        if (record.getPublishTime() == null) {
            record.setPublishTime(record.getCreateTime());
        }
        return this.save(record);
    }

    /**
     * 编辑已发布公告（仅 status=1 可改）
     *
     * <p>只认标题/类型/内容/封面四个字段：发布人、发布时间、状态、审核意见一概不动，
     * 防止借编辑接口篡改归属或把公告改回待审核。封面允许清空 —— MyBatis-Plus 默认
     * 忽略 null 字段不写库，所以空封面统一存空串，这样"删除封面"才能落库。</p>
     *
     * @throws IllegalArgumentException 业务校验不通过（code=400，由全局异常处理转成 R）
     */
    public boolean updatePublished(Long id, Announcement record) {
        if (id == null) {
            throw new IllegalArgumentException("缺少公告编号");
        }
        Announcement a = this.getById(id);
        if (a == null) {
            throw new IllegalArgumentException("公告不存在");
        }
        if (a.getStatus() == null || a.getStatus() != 1) {
            throw new IllegalArgumentException("仅已发布的公告可以编辑");
        }
        String title = record.getTitle() == null ? "" : record.getTitle().trim();
        String content = record.getContent() == null ? "" : record.getContent().trim();
        String type = record.getType() == null ? "" : record.getType().trim();
        if (title.isEmpty()) {
            throw new IllegalArgumentException("请填写公告标题");
        }
        if (title.length() > 100) {
            throw new IllegalArgumentException("标题不能超过 100 字");
        }
        if (content.isEmpty()) {
            throw new IllegalArgumentException("请填写公告内容");
        }
        if (content.length() > 1000) {
            throw new IllegalArgumentException("内容不能超过 1000 字");
        }
        if (!"通知".equals(type) && !"活动".equals(type) && !"提醒".equals(type)) {
            throw new IllegalArgumentException("公告类型只能是 通知 / 活动 / 提醒");
        }
        a.setTitle(title);
        a.setType(type);
        a.setContent(content);
        a.setImage(record.getImage() == null ? "" : record.getImage().trim());
        return this.updateById(a);
    }

    /**
     * 平台审核：pass=true 通过并发布，否则拒绝
     */
    public boolean audit(Long id, boolean pass, String remark) {
        Announcement a = this.getById(id);
        if (a == null) {
            return false;
        }
        a.setStatus(pass ? 1 : 2);
        a.setAuditRemark(remark);
        if (pass && a.getPublishTime() == null) {
            // 提交时未写入发布时间的旧数据，审核通过时补上
            a.setPublishTime(LocalDateTime.now());
        }
        return this.updateById(a);
    }
}
