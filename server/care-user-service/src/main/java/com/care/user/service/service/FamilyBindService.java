package com.care.user.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.user.service.entity.FamilyBind;
import com.care.user.service.mapper.FamilyBindMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * 家属绑定关系 业务服务层
 */
@Slf4j
@Service
public class FamilyBindService extends ServiceImpl<FamilyBindMapper, FamilyBind> {

    /**
     * 根据 ID 查询详情
     */
    public FamilyBind getDetailById(Long id) {
        return this.getById(id);
    }

    /**
     * 新增或更新记录
     */
    public boolean saveOrUpdateRecord(FamilyBind record) {
        return this.saveOrUpdate(record);
    }

    /**
     * 根据 ID 删除记录
     */
    public boolean removeRecordById(Long id) {
        return this.removeById(id);
    }
}
