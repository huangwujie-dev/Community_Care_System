package com.care.service.product.service;

import com.care.common.Jdk22FixerInitializer;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * care-service-product-service 启动类
 */
@SpringBootApplication(scanBasePackages = "com.care")
@MapperScan("com.care.service.product.service.mapper")
public class ServiceProductServiceApplication {

    public static void main(String[] args) {
        SpringApplication app = new SpringApplication(ServiceProductServiceApplication.class);
        app.addInitializers(new Jdk22FixerInitializer());
        app.run(args);
        System.out.println("==== care-service-product-service 服务启动成功，端口：9003 ====");
    }
}
