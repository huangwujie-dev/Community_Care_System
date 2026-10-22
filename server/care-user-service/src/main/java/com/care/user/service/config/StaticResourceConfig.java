package com.care.user.service.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import com.care.user.service.util.UploadPathUtil;

/**
 * 静态资源映射：/upload/** → 本地上传目录
 *
 * <p>上传的图片通过 GET /upload/avatar/... 直接访问。
 * 上线切换云存储后，可删除此映射（由云服务直接提供图片访问）。</p>
 */
@Configuration
public class StaticResourceConfig implements WebMvcConfigurer {

    @Value("${file.upload-dir:upload}")
    private String uploadDir;

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        // 走 UploadPathUtil：工作目录不是项目根（IDEA 模块目录启动）时回溯定位到真实 upload/
        String absolute = UploadPathUtil.resolveRoot(uploadDir).toString()
                .replace("\\", "/");
        registry.addResourceHandler("/upload/**")
                .addResourceLocations("file:" + absolute + "/");
    }
}
