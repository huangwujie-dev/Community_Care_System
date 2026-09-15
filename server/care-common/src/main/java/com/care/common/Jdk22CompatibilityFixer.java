package com.care.common;

import org.springframework.beans.BeansException;
import org.springframework.beans.factory.config.BeanDefinition;
import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.beans.factory.config.ConfigurableListableBeanFactory;
import org.springframework.beans.factory.support.BeanDefinitionRegistry;
import org.springframework.beans.factory.support.DefaultListableBeanFactory;

/**
 * JDK 22+ 兼容性修复器
 * 将 MyBatis-Plus Mapper 上 String 类型的 factoryBeanObjectType 转换为 Class<?> 类型，
 * 并清除合并 Bean 定义缓存，确保 Spring 类型扫描时不会抛出异常。
 */
public class Jdk22CompatibilityFixer implements BeanFactoryPostProcessor {

    @Override
    public void postProcessBeanFactory(ConfigurableListableBeanFactory beanFactory) throws BeansException {
        if (!(beanFactory instanceof BeanDefinitionRegistry)) {
            return;
        }
        BeanDefinitionRegistry registry = (BeanDefinitionRegistry) beanFactory;
        String[] beanNames = registry.getBeanDefinitionNames();
        int fixedCount = 0;
        for (String beanName : beanNames) {
            try {
                BeanDefinition bd = registry.getBeanDefinition(beanName);
                Object attr = bd.getAttribute("factoryBeanObjectType");
                if (attr instanceof String) {
                    String className = (String) attr;
                    try {
                        Class<?> clazz = Class.forName(className);
                        bd.setAttribute("factoryBeanObjectType", clazz);
                        fixedCount++;
                    } catch (ClassNotFoundException e) {
                        bd.removeAttribute("factoryBeanObjectType");
                    }
                }
            } catch (Exception e) {
                // ignore
            }
        }
        // 清除合并 Bean 定义缓存，确保后续类型扫描使用修复后的属性
        if (fixedCount > 0 && beanFactory instanceof DefaultListableBeanFactory) {
            ((DefaultListableBeanFactory) beanFactory).clearMetadataCache();
        }
    }
}