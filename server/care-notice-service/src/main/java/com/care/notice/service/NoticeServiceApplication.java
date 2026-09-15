package com.care.notice.service;

import com.care.common.Jdk22FixerInitializer;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * care-notice-service 启动类
 */
@SpringBootApplication(scanBasePackages = "com.care")
@MapperScan("com.care.notice.service.mapper")
public class NoticeServiceApplication {

    public static void main(String[] args) {
        SpringApplication app = new SpringApplication(NoticeServiceApplication.class);
        app.addInitializers(new Jdk22FixerInitializer());
        app.run(args);
        System.out.println("==== care-notice-service 服务启动成功，端口：9007 ====");
    }
}
