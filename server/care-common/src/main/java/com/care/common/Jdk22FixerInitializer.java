package com.care.common;

import org.springframework.context.ApplicationContextInitializer;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.support.AbstractApplicationContext;

/**
 * JDK 22 兼容性初始化器
 * 在 Spring 容器刷新前注册 BeanFactoryPostProcessor，
 * 清除 MyBatis-Plus Mapper 上不兼容的 factoryBeanObjectType 属性
 */
public class Jdk22FixerInitializer implements ApplicationContextInitializer<ConfigurableApplicationContext> {

    @Override
    public void initialize(ConfigurableApplicationContext context) {
        if (context instanceof AbstractApplicationContext) {
            ((AbstractApplicationContext) context).addBeanFactoryPostProcessor(new Jdk22CompatibilityFixer());
        }
    }
}