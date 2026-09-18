package com.care.user.service.controller;

import com.care.common.R;
import com.care.user.service.entity.Community;
import com.care.user.service.service.CommunityService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 社区 控制器
 */
@RestController
@RequestMapping("/user/community")
public class CommunityController {

    @Autowired
    private CommunityService communityService;

    /**
     * 查询社区列表
     */
    @GetMapping("/list")
    public R<List<Community>> list() {
        return R.ok(communityService.list());
    }
}
