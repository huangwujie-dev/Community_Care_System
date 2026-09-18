package com.care.user.service.service;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.care.user.service.entity.Community;
import com.care.user.service.mapper.CommunityMapper;
import org.springframework.stereotype.Service;

/**
 * 社区表 业务服务层
 */
@Service
public class CommunityService extends ServiceImpl<CommunityMapper, Community> {
}
