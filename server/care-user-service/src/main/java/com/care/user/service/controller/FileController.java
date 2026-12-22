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
import com.care.user.service.util.UploadPathUtil;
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
     * <p>身份取网关注入的 X-User-Id / X-User-Role：老人(1)/家属(2)/服务商管理员(3)
     * 只能改自己的头像，管理员(9)可代任何用户设置。仅放行图片类型，单文件上限 5MB。</p>
     *
     * <p>小程序端（1/2）与 PC 端平台运营(9)、服务商(3)共用此接口；
     * 前端拿到返回的相对路径后可直接拼 FILE_BASE_URL 回显（本接口已写入 care_user.avatar）。</p>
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
        // 1老人 2家属 3服务商管理员（PC 端服务商也支持改头像） 9平台管理员
        if (role != 1 && role != 2 && role != 3 && role != 9) {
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
        byte[] raw;
        try {
            raw = file.getBytes();
        } catch (IOException e) {
            return R.error(400, "读取图片失败，请重试");
        }
        // 真机 wx.uploadFile 传上来的文件名常常没有扩展名（tmp_xxxx），只看后缀会误判为不支持
        String ext = resolveImageExt(file.getOriginalFilename(), file.getContentType(), raw);
        if (ext == null) {
            return R.error(400, "仅支持 png/jpg/webp/gif 图片");
        }

        // ---- 落盘：upload/avatar/yyyy/MM/uuid.ext（数据库只存这段相对路径） ----
        // 先压缩：手机原图可达数 MB，小程序加载慢；压缩成功则存 JPEG（.jpg），失败存原文件
        byte[] compressed = null;
        try {
            compressed = ImageCompressor.compress(raw);
        } catch (Exception ignored) {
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
            Path root = UploadPathUtil.resolveRoot(uploadDir);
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
        return storeProviderImage(file, "service", "服务照片", userIdHeader, roleHeader);
    }

    /**
     * 上传公告封面图（平台/服务商发布社区公告时用）
     *
     * <p>落盘 upload/notice/yyyy/MM/uuid.ext，数据库不在此处写入——
     * 前端拿到返回的相对路径后随公告表单（care_announcement.image）一起保存，
     * 小程序首页内容流按该路径渲染大图/缩略图。仅放行图片类型，单文件上限 5MB；
     * 与服务照片同样只允许服务商(3)/平台运营(9)，与公告发布权限一致。</p>
     */
    @PostMapping("/noticeImage/upload")
    public R<Map<String, Object>> uploadNoticeImage(@RequestParam("file") MultipartFile file,
                                                    @RequestHeader(value = "X-User-Id", required = false) String userIdHeader,
                                                    @RequestHeader(value = "X-User-Role", required = false) String roleHeader) {
        return storeProviderImage(file, "notice", "公告图片", userIdHeader, roleHeader);
    }

    /**
     * 服务商/平台图片通用上传：身份校验 → 图片校验 → 压缩 → 落盘 upload/{subDir}/yyyy/MM/
     *
     * @param subDir     上传子目录（service 服务照片 / notice 公告图片）
     * @param actionName 权限不足时的提示语主体（如「无权上传服务照片」）
     * @return 成功时 data 含 path（入库相对路径）与 url（前端拼接用），二者相同
     */
    private R<Map<String, Object>> storeProviderImage(MultipartFile file, String subDir, String actionName,
                                                      String userIdHeader, String roleHeader) {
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
            return R.error(403, "无权上传" + actionName);
        }

        // ---- 文件校验 ----
        if (file == null || file.isEmpty()) {
            return R.error(400, "请选择图片");
        }
        long maxBytes = 5L * 1024 * 1024;
        if (file.getSize() > maxBytes) {
            return R.error(400, "图片不能超过 5MB");
        }
        byte[] raw;
        try {
            raw = file.getBytes();
        } catch (IOException e) {
            return R.error(400, "读取图片失败，请重试");
        }
        String ext = resolveImageExt(file.getOriginalFilename(), file.getContentType(), raw);
        if (ext == null) {
            return R.error(400, "仅支持 png/jpg/webp/gif 图片");
        }

        // ---- 先压缩：PC 上传的手机原图（PNG）可达 5MB，小程序加载极慢；
        // 压缩成功则存 JPEG（.jpg，通常 100~300KB），失败（webp/gif/无收益）存原文件 ----
        byte[] compressed = null;
        try {
            compressed = ImageCompressor.compress(raw);
        } catch (Exception ignored) {
        }
        if (compressed != null) {
            ext = ".jpg";
        }
        String relPath;
        try {
            String dateDir = LocalDate.now().format(DateTimeFormatter.ofPattern("yyyy/MM"));
            String fileName = UUID.randomUUID().toString().replace("-", "") + ext;
            relPath = "/upload/" + subDir + "/" + dateDir + "/" + fileName;

            // 上传根目录转绝对路径：transferTo 的相对路径会落到 Tomcat 临时目录，必须显式绝对化
            Path root = UploadPathUtil.resolveRoot(uploadDir);
            Path dir = root.resolve(subDir).resolve(dateDir);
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

    /**
     * 判定图片扩展名：文件名后缀 → Content-Type → 文件头魔数，三级兜底
     *
     * <p>只按后缀判断会误杀：小程序 wx.uploadFile 上传时文件名常是无扩展名的临时名
     * （如 tmp_1a2b3c），相册图还可能是 heic/heif 或 octet-stream，
     * 直接返回「仅支持 png/jpg/webp/gif 图片」，表现为「点了上传没反应/上传失败」。</p>
     *
     * @return 归一化扩展名（.png/.jpg/.webp/.gif）；无法识别返回 null（调用方拒绝）
     */
    private static String resolveImageExt(String originalFilename, String contentType, byte[] raw) {
        String name = originalFilename == null ? "" : originalFilename.toLowerCase();
        if (name.endsWith(".png")) return ".png";
        if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return ".jpg";
        if (name.endsWith(".webp")) return ".webp";
        if (name.endsWith(".gif")) return ".gif";

        String ct = contentType == null ? "" : contentType.toLowerCase();
        if (ct.contains("png")) return ".png";
        if (ct.contains("gif")) return ".gif";
        if (ct.contains("webp")) return ".webp";
        if (ct.contains("jpeg") || ct.contains("jpg")) return ".jpg";
        // heic/heif：ImageIO 读不了，压缩必然失败，转存成 .jpg 会得到打不开的图，直接拒绝并给出明确提示
        if (ct.contains("heic") || ct.contains("heif")) return null;

        // 后缀与 MIME 都不可靠时，按文件头魔数判断（真机最常见）
        return sniffImageExt(raw);
    }

    /** 按文件头魔数识别图片类型；无法识别返回 null */
    private static String sniffImageExt(byte[] b) {
        if (b == null || b.length < 12) return null;
        int b0 = b[0] & 0xff, b1 = b[1] & 0xff, b2 = b[2] & 0xff, b3 = b[3] & 0xff;
        if (b0 == 0x89 && b1 == 0x50 && b2 == 0x4e && b3 == 0x47) return ".png";   // ‰PNG
        if (b0 == 0xff && b1 == 0xd8 && b2 == 0xff) return ".jpg";                  // JPEG
        if (b0 == 'G' && b1 == 'I' && b2 == 'F') return ".gif";                     // GIF
        if (b0 == 'R' && b1 == 'I' && b2 == 'F' && b3 == 'F'
                && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return ".webp"; // RIFF....WEBP
        return null;
    }
}
