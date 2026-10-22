package com.care.user.service.util;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

/**
 * 上传根目录解析工具
 *
 * <p>file.upload-dir 默认是相对路径 "upload"，按 JVM 工作目录解析。
 * 但工作目录并不总是项目根：IDEA 从 main 类一键启动的临时配置，工作目录是
 * <b>模块目录</b>（server/care-user-service），此时 "upload" 会被解析到
 * server/care-user-service/upload（不存在）→ 图片上传后访问不到，
 * 报 NoResourceFoundException。</p>
 *
 * <p>本工具在相对目录不存在时，逐级向上回溯同名的上传目录，兼容各种启动方式；
 * Docker（工作目录 /app，卷挂载到 /app/upload）与项目根启动都直接命中，不走回溯。</p>
 */
public final class UploadPathUtil {

    private static final Logger log = LoggerFactory.getLogger(UploadPathUtil.class);

    private UploadPathUtil() {
    }

    /**
     * 解析上传根目录（绝对路径、已归一化）
     *
     * @param uploadDir 配置的上传目录（相对或绝对）
     * @return 存在的目录优先；都不存在时返回按工作目录解析的结果（交由调用方创建）
     */
    public static Path resolveRoot(String uploadDir) {
        Path cwd = Paths.get("").toAbsolutePath().normalize();
        Path configured = Paths.get(uploadDir);
        Path root = configured.isAbsolute()
                ? configured.normalize()
                : cwd.resolve(uploadDir).normalize();

        if (Files.isDirectory(root)) {
            return root;
        }

        // 回溯：工作目录不是项目根时，向上逐级查找同名上传目录
        Path cursor = cwd.getParent();
        while (cursor != null) {
            Path candidate = cursor.resolve(uploadDir).normalize();
            if (Files.isDirectory(candidate)) {
                log.warn("上传目录 {} 在工作目录 {} 下不存在，已回溯定位到 {}",
                        uploadDir, cwd, candidate);
                return candidate;
            }
            cursor = cursor.getParent();
        }
        return root;
    }
}
