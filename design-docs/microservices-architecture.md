# 社区智慧养老服务平台 — 微服务架构设计

## 1. 总体架构

采用 **Spring Cloud Alibaba / Spring Boot + MySQL 8.0 + 微信小程序** 技术栈，按业务能力垂直拆分微服务，通过 API Gateway 统一接入，Nacos 做服务注册与配置中心，Sentinel 做限流熔断，RocketMQ/RabbitMQ 做异步事件。

```
┌─────────────────────────────────────────────────────────────┐
│                        客户端层                              │
│  微信小程序（老人/家属）        PC 管理后台（管理员/服务商）   │
└────────────────────┬────────────────────────────────────────┘
                     │ HTTPS
┌────────────────────▼────────────────────────────────────────┐
│                   API Gateway                                │
│  统一鉴权 / 限流 / 路由 / 日志 / 负载均衡                     │
└────────────────────┬────────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────────┐
│                   业务微服务层                               │
│  user-service  │  service-product-service  │  order-service │
│  health-service │  evaluation-service      │  notice-service│
│  provider-service                                              │
└────────────────────┬────────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────────┐
│                   基础设施层                                 │
│  Nacos  │  Sentinel  │  RocketMQ  │  Redis  │  MySQL 8.0   │
└─────────────────────────────────────────────────────────────┘
```

## 2. 服务拆分与职责

| 服务名 | 职责 | 对应数据库表（按服务独立 Schema 或逻辑隔离） |
| --- | --- | --- |
| `user-service` | 用户注册/登录、角色权限、家属绑定、账户安全 | `care_user`, `care_family_bind` |
| `provider-service` | 服务商入驻、资质审核、服务人员管理、账户信息 | `care_provider`, `care_provider_staff` |
| `service-product-service` | 服务分类、平台服务项、服务商定价上下架 | `care_service_category`, `care_service_item`, `care_provider_service` |
| `order-service` | 工单预约、分配、接单、状态流转、调度 | `care_work_order`, `care_work_order_log` |
| `health-service` | 健康档案、指标记录、紧急求助事件处理 | `care_health_record`, `care_emergency_event` |
| `evaluation-service` | 用户评价、投诉、商家回复、评分统计 | `care_evaluation` |
| `notice-service` | 站内消息、短信、微信订阅消息推送 | `care_notification`, `care_system_config` |

## 3. 服务间协作示例

### 3.1 预约服务流程

```
小程序下单
    │
    ▼
order-service 创建工单（状态：待分配）
    │
    ├── 调用 service-product-service 校验服务与价格
    ├── 异步发送 order_created 事件到 MQ
    │
    ▼
notice-service 消费事件 → 通知家属/服务商
    │
    ▼
PC 管理端/服务商工作台 展示待分配/待接单工单
```

### 3.2 紧急求助流程

```
小程序一键呼叫
    │
    ▼
health-service 创建紧急事件（状态：待处理）
    │
    ├── 异步发送 emergency_alert 事件到 MQ
    │
    ▼
notice-service 发送短信/微信订阅消息给家属与平台值班人员
    │
    ▼
PC 管理端质量监管/调度页面 实时刷新并处理
```

### 3.3 评价与投诉流程

```
小程序提交评价
    │
    ▼
evaluation-service 保存评价，更新服务商评分
    │
    ├── 若 is_complaint=1，发送 complaint_alert 事件
    │
    ▼
notice-service 通知平台管理员
    │
    ▼
PC 管理端质量监管模块跟进整改
```

## 4. 接口层规划

| 端 | 接入服务 | 说明 |
| --- | --- | --- |
| 微信小程序 | `api-gateway/mobile/**` | 老人/家属端接口，JWT 鉴权，区分 role=1/2 |
| PC 管理后台 | `api-gateway/admin/**` | 平台管理员接口，RBAC 权限 |
| 服务商工作台 | `api-gateway/provider/**` | 服务商管理员/服务人员接口，数据隔离按 provider_id |

## 5. 数据一致性策略

- **强一致性**：同一服务内部使用本地事务 `@Transactional`。
- **最终一致性**：跨服务调用使用 MQ 事件 + 本地消息表/事务消息，失败可重试。
- **关键状态机**：工单状态变更集中在 `order-service`，通过乐观锁防止并发修改。

## 6. 部署建议

- 每个微服务独立打包为 Docker 镜像，使用 Kubernetes 或 Docker Compose 部署。
- MySQL 可按服务拆分为独立 Schema，便于独立演进；初期共用实例即可。
- Redis 用于会话、热点数据缓存和分布式锁。
- MQ 用于削峰填谷，尤其适合紧急通知和订单状态广播。

## 7. 文件位置

- 数据库设计：`design-docs/database-schema.sql`、`design-docs/database-design.md`
- 本架构文档：`design-docs/microservices-architecture.md`
