package com.care.user.service.controller;

import com.care.common.R;
import com.care.user.service.entity.User;
import com.care.user.service.service.UserService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.Map;
import com.care.user.service.util.ImageCompressor;
import java.util.UUID;

/**
 * 文件上传控制器（头像等）
 *
 * <p>本地开发：文件存到项目 upload/ 目录，静态映射 /upload/** 供访问；
 * 数据库只存相对路径（如 /upload/avatar/2026/09/xxx.jpg）。</p>
 *
 * <p>上线切换云存储（OSS/COS 等）：仅需改 application.yml 的
 * file.base-url 为云域名（或改为直传云后回填 URL），数据库相对路径无需迁移。</p>
 */
@RestController
@RequestMapping("/user")
public class FileController {

    @Autowired
    private UserService userService;

    /** 上传根目录（相对项目运行目录；可用绝对路径覆盖） */
    @Value("${file.upload-dir:upload}")
    private String uploadDir;

    /**
     * 上传头像
     *
     * <p>身份取网关注入的 X-User-Id / X-User-Role：老人(1)/家属(2)只能改自己的头像，
     * 管理员(9)可代任何用户设置。仅放行图片类型，单文件上限 5MB。</p>
     */
    @PostMapping("/avatar/upload")
    public R<Map<String, Object>> uploadAvatar(@RequestParam("file") MultipartFile file,
                                               @RequestParam(value = "userId", required = false) Long targetUserId,
                                               @RequestHeader(value = "X-User-Id", required = false) String userIdHeader,
                                               @RequestHeader(value = "X-User-Role", required = false) String roleHeader) {
        // ---- 身份校验 ----
        long uid;
        try {
            uid = Long.parseLong(userIdHeader == null ? "" : userIdHeader.trim());
        } catch (NumberFormatException e) {
            return R.error(401, "未登录或登录已过期");
        }
        int role;
        try {
            role = Integer.parseInt(roleHeader == null ? "" : roleHeader.trim());
        } catch (NumberFormatException e) {
            role = -1;
        }
        // 目标用户：默认自己；管理员(9)可指定他人
        Long target = (targetUserId != null && role == 9) ? targetUserId : uid;
        if (role != 1 && role != 2 && role != 9) {
            return R.error(403, "无权上传头像");
        }

        // ---- 文件校验 ----
        if (file == null || file.isEmpty()) {
            return R.error(400, "请选择图片");
        }
        long maxBytes = 5L * 1024 * 1024;
        if (file.getSize() > maxBytes) {
            return R.error(400, "图片不能超过 5MB");
        }
        String original = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().toLowerCase();
        String ext;
        if (original.endsWith(".png")) ext = ".png";
        else if (original.endsWith(".jpg") || original.endsWith(".jpeg")) ext = ".jpg";
        else if (original.endsWith(".webp")) ext = ".webp";
        else if (original.endsWith(".gif")) ext = ".gif";
        else return R.error(400, "仅支持 png/jpg/webp/gif 图片");

        // ---- 落盘：upload/avatar/yyyy/MM/uuid.ext（数据库只存这段相对路径） ----
        // 先压缩：手机原图可达数 MB，小程序加载慢；压缩成功则存 JPEG（.jpg），失败存原文件
        byte[] compressed = null;
        try {
            compressed = ImageCompressor.compress(file.getBytes());
        } catch (IOException ignored) {
        }
        if (compressed != null) {
            ext = ".jpg";
        }
        String relPath;
        try {
            String dateDir = LocalDate.now().format(DateTimeFormatter.ofPattern("yyyy/MM"));
            String fileName = UUID.randomUUID().toString().replace("-", "") + ext;
            relPath = "/upload/avatar/" + dateDir + "/" + fileName;

            // 上传根目录转绝对路径：transferTo 的相对路径会落到 Tomcat 临时目录，必须显式绝对化
            Path root = Paths.get(uploadDir).toAbsolutePath().normalize();
            Path dir = root.resolve("avatar").resolve(dateDir);
            Files.createDirectories(dir);
            Path dest = dir.resolve(fileName).normalize();
            // 防路径穿越：最终文件必须位于上传根目录内
            if (!dest.startsWith(root)) {
                return R.error(400, "非法文件路径");
            }
            if (compressed != null) {
                Files.write(dest, compressed);
            } else {
                file.transferTo(dest.toFile());
            }
        } catch (IOException e) {
            return R.error(500, "保存文件失败：" + e.getMessage());
        }

        // ---- 更新数据库 avatar 字段（相对路径） ----
        User user = userService.getById(target);
        if (user == null) {
            return R.error(404, "用户不存在");
        }
        user.setAvatar(relPath);
        userService.updateById(user);

        Map<String, Object> data = new HashMap<>();
        data.put("avatar", relPath);      // 相对路径（入库值）
        data.put("url", relPath);          // 前端拼接 FILE_BASE_URL 使用
        return R.ok(data);
    }

    /**
     * 上传服务照片（服务商上架服务时用，可多张）
     *
     * <p>落盘 upload/service/yyyy/MM/uuid.ext，数据库不在此处写入——
     * 前端拿到返回的相对路径后随服务表单（care_provider_service.images JSON 数组）一起保存。
     * 仅放行图片类型，单文件上限 5MB；服务商(3)/平台运营(9)可调用。</p>
     */
    @PostMapping("/serviceImage/upload")
    public R<Map<String, Object>> uploadServiceImage(@RequestParam("file") MultipartFile file,
                                                     @RequestHeader(value = "X-User-Id", required = false) String userIdHeader,
                                                     @RequestHeader(value = "X-User-Role", required = false) String roleHeader) {
        // ---- 身份校验：服务商或平台运营 ----
        try {
            Long.parseLong(userIdHeader == null ? "" : userIdHeader.trim());
        } catch (NumberFormatException e) {
            return R.error(401, "未登录或登录已过期");
        }
        int role;
        try {
            role = Integer.parseInt(roleHeader == null ? "" : roleHeader.trim());
        } catch (NumberFormatException e) {
            role = -1;
        }
        if (role != 3 && role != 9) {
            return R.error(403, "无权上传服务照片");
        }

        // ---- 文件校验 ----
        if (file == null || file.isEmpty()) {
            return R.error(400, "请选择图片");
        }
        long maxBytes = 5L * 1024 * 1024;
        if (file.getSize() > maxBytes) {
            return R.error(400, "图片不能超过 5MB");
        }
        String original = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().toLowerCase();
        String ext;
        if (original.endsWith(".png")) ext = ".png";
        else if (original.endsWith(".jpg") || original.endsWith(".jpeg")) ext = ".jpg";
        else if (original.endsWith(".webp")) ext = ".webp";
        else if (original.endsWith(".gif")) ext = ".gif";
        else return R.error(400, "仅支持 png/jpg/webp/gif 图片");

        // ---- 落盘：upload/service/yyyy/MM/uuid.ext（按内容分目录，与头像 avatar 区分） ----
        // 先压缩：PC 上传的手机原图（PNG）可达 5MB，小程序服务预约页加载极慢；
        // 压缩成功则存 JPEG（.jpg，通常 100~300KB），失败（webp/gif/无收益）存原文件
        byte[] compressed = null;
        try {
            compressed = ImageCompressor.compress(file.getBytes());
        } catch (IOException ignored) {
        }
        if (compressed != null) {
            ext = ".jpg";
        }
        String relPath;
        try {
            String dateDir = LocalDate.now().format(DateTimeFormatter.ofPattern("yyyy/MM"));
            String fileName = UUID.randomUUID().toString().replace("-", "") + ext;
            relPath = "/upload/service/" + dateDir + "/" + fileName;

            // 上传根目录转绝对路径：transferTo 的相对路径会落到 Tomcat 临时目录，必须显式绝对化
            Path root = Paths.get(uploadDir).toAbsolutePath().normalize();
            Path dir = root.resolve("service").resolve(dateDir);
            Files.createDirectories(dir);
            Path dest = dir.resolve(fileName).normalize();
            // 防路径穿越：最终文件必须位于上传根目录内
            if (!dest.startsWith(root)) {
                return R.error(400, "非法文件路径");
            }
            if (compressed != null) {
                Files.write(dest, compressed);
            } else {
                file.transferTo(dest.toFile());
            }
        } catch (IOException e) {
            return R.error(500, "保存文件失败：" + e.getMessage());
        }

        Map<String, Object> data = new HashMap<>();
        data.put("path", relPath);        // 相对路径（入库值）
        data.put("url", relPath);          // 前端拼接 FILE_BASE_URL 使用
        return R.ok(data);
    }
}
