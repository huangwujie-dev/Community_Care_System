package com.care.order.service;

import com.care.common.Jdk22FixerInitializer;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * care-order-service 启动类
 */
@SpringBootApplication(scanBasePackages = "com.care")
@MapperScan("com.care.order.service.mapper")
public class OrderServiceApplication {

    public static void main(String[] args) {
        SpringApplication app = new SpringApplication(OrderServiceApplication.class);
        app.addInitializers(new Jdk22FixerInitializer());
        app.run(args);
        System.out.println("==== care-order-service 服务启动成功，端口：9004 ====");
    }
}
