package com.care.provider.service;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * care-provider-service 启动类
 */
@SpringBootApplication(scanBasePackages = "com.care")
@MapperScan("com.care.provider.service.mapper")
public class ProviderServiceApplication {

    public static void main(String[] args) {
        SpringApplication app = new SpringApplication(ProviderServiceApplication.class);
        app.run(args);
        System.out.println("==== care-provider-service 服务启动成功，端口：9002 ====");
    }
}
