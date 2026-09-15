package com.care.health.service;

import com.care.common.Jdk22FixerInitializer;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * care-health-service 启动类
 */
@SpringBootApplication(scanBasePackages = "com.care")
@MapperScan("com.care.health.service.mapper")
public class HealthServiceApplication {

    public static void main(String[] args) {
        SpringApplication app = new SpringApplication(HealthServiceApplication.class);
        app.addInitializers(new Jdk22FixerInitializer());
        app.run(args);
        System.out.println("==== care-health-service 服务启动成功，端口：9005 ====");
    }
}
