# 社区智慧养老服务平台

基于 Spring Cloud 微服务架构的社区智慧养老服务平台，包含 PC 管理后台和微信小程序移动端。

## 项目简介

本项目是一个面向社区养老场景的综合性服务平台，旨在通过信息化手段提升社区养老服务的效率和质量。平台涵盖服务预约、订单管理、健康档案、服务商管理、质量监督等核心业务模块。

## 技术栈

### 后端
| 技术 | 版本 | 说明 |
|------|------|------|
| Java | 17 | 开发语言 |
| Spring Boot | 3.2.12 | 应用框架 |
| Spring Cloud | 2023.0.3 | 微服务框架 |
| Spring Cloud Alibaba | 2023.0.1.2 | 微服务组件 |
| Nacos | 2.3.2 | 服务注册与发现 |
| MyBatis-Plus | 3.5.7 | ORM 框架 |
| MySQL | 8.0 | 关系型数据库 |
| Redis | 3.2 | 缓存与 Token 存储 |

### 前端
| 技术 | 版本 | 说明 |
|------|------|------|
| Vue | 3.4 | PC 端框架 |
| Vite | 5.0 | 构建工具 |
| Element Plus | 2.5 | UI 组件库 |
| 微信小程序 | - | 移动端框架 |

## 项目结构

```
.
├── server/                     # 后端微服务
│   ├── care-common/            # 公共模块（工具类、异常处理、统一响应）
│   ├── care-gateway/           # API 网关（端口 8080）
│   ├── care-user-service/      # 用户服务（端口 9001）
│   ├── care-provider-service/  # 服务商服务
│   ├── care-service-product-service/ # 服务产品服务
│   ├── care-order-service/     # 订单/工单服务
│   ├── care-health-service/    # 健康档案服务
│   ├── care-evaluation-service/# 评价服务
│   └── care-notice-service/    # 通知公告服务
├── pc/                         # PC 管理后台
│   └── src/
│       ├── views/              # 页面组件
│       ├── layouts/            # 布局组件
│       └── router/             # 路由配置
├── mobile/                     # 微信小程序
│   ├── pages/                  # 页面
│   ├── components/             # 组件
│   └── utils/                  # 工具函数
└── design-docs/                # 设计文档
    ├── database-design.md      # 数据库设计
    ├── database-schema.sql     # 数据库脚本
    └── microservices-architecture.md # 微服务架构
```

## 快速开始

### 环境要求
- JDK 17+
- Maven 3.6+
- MySQL 8.0（端口 3307）
- Redis 3.2（端口 6379）
- Nacos 2.3.2（端口 8848）
- Node.js 16+（PC 前端）
- 微信开发者工具（移动端）

### 1. 启动依赖服务

```bash
# 启动 Redis
D:\Redis\redis-server.exe

# 启动 Nacos（单机模式）
D:\nacos\bin\startup.cmd -m standalone
```

### 2. 初始化数据库

```bash
# 创建数据库
mysql -u root -p < design-docs/database-schema.sql
```

### 3. 启动后端服务

按以下顺序启动各微服务（可在 IDEA 中运行各服务的启动类，或使用 Maven）：

```bash
cd server
mvn clean install
# 依次启动各服务
# care-user-service → care-gateway → 其他服务
```

### 4. 启动 PC 管理后台

```bash
cd pc
npm install
npm run dev
```

访问 http://localhost:5173

### 5. 启动微信小程序

使用微信开发者工具导入 `mobile` 目录。

## 服务端口

| 服务 | 端口 |
|------|------|
| care-gateway | 8080 |
| care-user-service | 9001 |
| care-provider-service | 9002 |
| care-service-product-service | 9003 |
| care-order-service | 9004 |
| care-health-service | 9005 |
| care-evaluation-service | 9006 |
| care-notice-service | 9007 |
| Nacos | 8848 |
| Redis | 6379 |
| MySQL | 3307 |

## 配置说明

### 数据库密码

各服务的 `application.yml` 中数据库密码使用环境变量方式配置：

```yaml
spring:
  datasource:
    password: ${DB_PASSWORD:123456}
```

本地开发默认使用 `123456`，生产环境通过设置 `DB_PASSWORD` 环境变量覆盖。

### 微信小程序 AppID

`mobile/project.config.json` 中的 AppID 已替换为占位符 `your-appid-here`，使用前请替换为实际的 AppID。

## 角色说明

| 角色 | role 值 | 说明 |
|------|---------|------|
| 平台管理员 | 9 | PC 平台管理权限 |
| 服务商管理员 | 3 | PC 服务商管理权限 |
| 老人用户 | - | 微信小程序用户 |
| 家属用户 | - | 微信小程序家属端 |

## API 接口

所有 API 通过网关统一入口访问：`http://localhost:8080/api/`

| 模块 | 路径前缀 | 说明 |
|------|---------|------|
| 用户 | /api/user | 登录、注册、用户管理 |
| 服务商 | /api/provider | 服务商、服务人员管理 |
| 服务产品 | /api/service | 服务分类、服务项 |
| 订单 | /api/order | 工单创建、查询、处理 |
| 健康 | /api/health | 健康档案、紧急事件 |
| 评价 | /api/evaluation | 服务评价 |
| 通知 | /api/notice | 公告、系统配置 |

## 许可证

本项目为内部项目，未经授权不得外传。
