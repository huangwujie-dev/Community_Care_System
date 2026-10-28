package com.care.evaluation.service;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * care-evaluation-service 启动类
 */
@SpringBootApplication(scanBasePackages = "com.care")
@MapperScan("com.care.evaluation.service.mapper")
public class EvaluationServiceApplication {

    public static void main(String[] args) {
        SpringApplication app = new SpringApplication(EvaluationServiceApplication.class);
        app.run(args);
        System.out.println("==== care-evaluation-service 服务启动成功，端口：9006 ====");
    }
}
