package com.care.user.service;

import com.care.common.Jdk22FixerInitializer;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * care-user-service 启动类
 */
@SpringBootApplication(scanBasePackages = "com.care")
@MapperScan("com.care.user.service.mapper")
public class UserServiceApplication {

    public static void main(String[] args) {
        SpringApplication app = new SpringApplication(UserServiceApplication.class);
        app.addInitializers(new Jdk22FixerInitializer());
        app.run(args);
        System.out.println("==== care-user-service 服务启动成功，端口：9001 ====");
    }
}
