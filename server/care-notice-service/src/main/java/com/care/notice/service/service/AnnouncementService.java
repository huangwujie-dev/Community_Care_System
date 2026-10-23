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
        if (pageNum == null && pageSize == null) {
            return this.lambdaQuery()
                    .orderByDesc(Announcement::getCreateTime)
                    .last("LIMIT " + com.care.common.config.MybatisPlusConfig.MAX_PAGE_SIZE)
                    .list();
        }
        long num = (pageNum == null || pageNum < 1) ? 1 : pageNum;
        int size = (pageSize == null || pageSize < 1) ? 10
                : (int) Math.min(pageSize, com.care.common.config.MybatisPlusConfig.MAX_PAGE_SIZE);
        return com.care.common.PageResult.of(this.page(
                new com.baomidou.mybatisplus.extension.plugins.pagination.Page<>(num, size),
                com.baomidou.mybatisplus.core.toolkit.Wrappers.<Announcement>lambdaQuery()
                        .orderByDesc(Announcement::getCreateTime)));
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
     * 公告详情
     */
    public Announcement getDetailById(Long id) {
        return this.getById(id);
    }

    /**
     * 删除公告
     */
    public boolean removeRecordById(Long id) {
        return this.removeById(id);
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
