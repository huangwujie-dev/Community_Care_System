# 社区智慧养老服务平台

基于 Spring Cloud 微服务架构的社区智慧养老服务平台，包含 PC 管理后台（平台运营 / 服务商工作台）和微信小程序移动端（老人端 / 家属端）。

## 项目简介

本项目是一个面向社区养老场景的综合性服务平台，旨在通过信息化手段提升社区养老服务的效率和质量。平台涵盖服务预约、工单全流程管理、健康档案、服务商管理、服务上架审核、评价体系、亲属绑定、社区公告、SOS 紧急求助等核心业务模块。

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
| MySQL | 8.0 | 关系型数据库（端口 **3307**） |
| Redis | 3.2 | 缓存与 Token 存储 |

### 前端
| 技术 | 版本 | 说明 |
|------|------|------|
| Vue | 3.4 | PC 端框架 |
| Vite | 5.0 | 构建工具 |
| Element Plus | 2.5 | UI 组件库 |
| 微信小程序（Skyline + glass-easel） | - | 移动端框架 |

## 项目结构

```
.
├── server/                     # 后端微服务
│   ├── care-common/            # 公共模块（工具类、异常处理、统一响应）
│   ├── care-gateway/           # API 网关（端口 8080，统一鉴权）
│   ├── care-user-service/      # 用户服务 9001（登录/注册/亲属绑定）
│   ├── care-provider-service/  # 服务商服务 9002（入驻审核/服务人员/服务定价）
│   ├── care-service-product-service/ # 服务产品服务 9003（分类/服务项）
│   ├── care-order-service/     # 订单/工单服务 9004（派单/完成/评价流转）
│   ├── care-health-service/    # 健康档案服务 9005（健康记录/SOS）
│   ├── care-evaluation-service/# 评价服务 9006
│   ├── care-notice-service/    # 通知公告服务 9007（社区公告发布/审核）
│   ├── start-all.bat           # 一键启动全部服务
│   └── start-product.bat       # 单独启动服务商服务
├── pc/                         # PC 管理后台
│   └── src/
│       ├── views/              # 页面组件（运营看板、审核、工单、评价、公告等）
│       ├── layouts/            # 布局组件（AdminLayout / ProviderLayout）
│       ├── router/             # 路由配置
│       └── api.js              # 接口封装
├── mobile/                     # 微信小程序
│   ├── pages/                  # 页面（首页/服务/订单/健康/亲属绑定/紧急联系人/评价/公告等）
│   ├── components/             # 组件（navigation-bar / tab-bar）
│   └── utils/                  # 工具（api.js / family.js 亲属视角解析）
└── design-docs/                # 设计文档
```

## 功能模块

### 微信小程序（老人 / 家属）
- **验证码登录 / 密码登录 / 注册**，忘记密码凭短信验证码重置
- **服务预约**：按分类浏览上架服务 → 详情 → 下单
- **我的订单**：按状态分组（待服务/进行中/待评价/已完成/已取消），按下单时间倒序，待评价订单可直接去评价
- **服务评价**：星级 + 快捷标签 + 文字评价，写入数据库并推进工单状态；订单详情页顶部展示本单「我的评价」，服务详情页底部展示该服务商所有用户的评价（含平均分与条数）
- **健康档案**：健康指标记录，年龄/性别自动从身份证号计算；家属可代看
- **亲属绑定**：老人绑定家属（姓名/身份证/关系/验证码/密码），家属账号可查看绑定老人的档案与订单、代为预约
- **我的紧急联系人**：输入手机号即可绑定（无需对方注册），支持修改/删除/一键拨号
- **社区公告**：首页板块展示最近 2 条公告（上下滑动可看更多），首页快捷入口「社区公告」进入列表页查看全部已发布公告；支持类型标签（通知/活动/提醒）、下拉刷新与详情页
- **SOS 一键求助**（仅老人端显示）：进入即自动上报紧急事件（带定位），提供「呼叫 120」「通知社区」两个大按钮、呼叫家属、取消，页面下方展示已绑定的紧急联系人（点击直接拨号），无联系时可一键跳去添加
- 家属端自动隐藏 SOS、显示"正在查看 XX 的档案与订单"横幅

### PC 平台运营端
- 运营看板：真实数据统计（注册老人、今日工单、待审核服务商、平均评分）+ 可点击待办（待分配工单/待审核服务商/待上架服务/待审核公告/差评跟进）
- 用户管理、服务商入驻审核、服务上架审核、服务项目管理
- 工单管理（派单/完成/删除）、人员排班、评价管理、公告管理与审核

### PC 服务商工作台
- 今日任务（今日/明日切换、直接派单/完成、老人与服务人员电话）、收入看板实时统计
- 服务定价管理（修改后进入平台待审核）、服务人员管理、我的评价（实时）、公告发布（需平台审核）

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

推荐使用一键启动脚本（`start` 创建独立进程，不受终端会话影响）：

```bat
:: 双击运行，按依赖顺序拉起网关与全部微服务
server\start-all.bat
```

或手动启动（注意：必须显式指定 `--server.port`，防止环境变量劫持端口）：

```bash
cd server
mvn clean install
java -jar care-gateway/target/care-gateway-1.0.0-SNAPSHOT.jar --server.port=8080
java -jar care-user-service/target/care-user-service-1.0.0-SNAPSHOT.jar --server.port=9001
# ... 其余服务见下表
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

> 真机调试时需把 `mobile/utils/api.js`（及 `pages` 中引用处）的 `BASE_URL` 改为电脑的局域网 IP（如 `http://192.168.x.x:8080/api`），`localhost` 在手机上指向手机自身，会报网络错误。

## 服务端口

| 服务 | 端口 |
|------|------|
| care-gateway（唯一入口） | 8080 |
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
| PC 前端 dev server | 5173 |

## 网关路由与鉴权

- 所有请求经网关统一入口：`http://localhost:8080/api/<服务名>/**`（StripPrefix=1 转发，如 `/api/user/login` → user 服务 `/user/login`）
- **免登录白名单**：`/api/user/login`、`/api/user/send-code`、`/api/user/mobile-login`、`/api/user/app-login`、`/api/user/set-password`、`/api/user/register`、`/api/provider/register`；其余接口需携带 `Authorization: Bearer <token>`
- Token 存 Redis（`auth:token:<token>`，value = `userId:role:realName`），网关校验后向下游注入 `X-User-Id` / `X-User-Role` / `X-User-Name`（中文姓名经 URL 编码传输）
- **新增免登录接口时必须同步修改网关 `AuthGlobalFilter` 的 WHITELIST 并重打包重启网关**，否则前端拿到 401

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

## 测试账号

| 端 | 账号 | 密码 | 角色 |
|------|------|------|------|
| PC | admin | 123456 | 平台管理员（role 9） |
| PC | provider | 123456 | 服务商管理员（role 3，providerId=1） |
| 小程序 | 15766739862 | 123456 | 老人（王爷爷，role 1） |
| 小程序 | 13680160450 | 123456 | 老人（李爷爷，role 1） |

开发环境验证码由 `/user/send-code` 直接返回。

## 角色说明

| 角色 | role 值 | 说明 |
|------|---------|------|
| 老人用户 | 1 | 小程序端，完整功能（含 SOS） |
| 家属用户 | 2 | 小程序端，查看绑定老人档案/订单、代约服务，无 SOS |
| 服务商管理员 | 3 | PC 服务商工作台 |
| 服务人员 | 4 | 被派单执行服务 |
| 平台管理员 | 9 | PC 平台运营端 |

## 关键状态码约定

| 表 / 字段 | 取值 |
|------|------|
| `care_provider_service.status`（服务上架） | 0 下架 / 1 上架 / 2 待审核 / 3 审核拒绝 |
| `care_provider.status`（服务商资质） | 0 待审核 / 1 通过 / 2 拒绝 / 3 补充材料 |
| `care_announcement.status`（公告） | 0 待审核 / 1 已发布 / 2 已拒绝 |
| `care_work_order.status`（工单） | 0 待分配 / 1 待接单 / 2 已派单 / 3 服务中 / 4 待评价 / 5 已完成 / 6 已取消 |

> 注意：服务上架审核的"2=待审核"与服务商资质的"2=拒绝"含义不同，勿混淆。服务商新增/修改定价一律强制进入待审核，由平台运营审核，未过审服务对小程序用户不可见。

## API 接口

所有 API 通过网关统一入口访问：`http://localhost:8080/api/`

| 模块 | 路径前缀 | 说明 |
|------|---------|------|
| 用户 | /api/user | 登录、注册、亲属绑定、用户管理 |
| 服务商 | /api/provider | 服务商入驻、审核、服务人员管理 |
| 服务产品 | /api/service | 服务分类、服务项、上架服务 |
| 订单 | /api/order | 工单创建、查询、派单、处理 |
| 健康 | /api/health | 健康档案、紧急事件、紧急联系人 |
| 评价 | /api/evaluation | 服务评价（一单一评价）；`listByOrder?orderId=`、`listByProvider?providerId=[&itemId=]` 联表返回评价人姓名/服务商名/服务名 |
| 通知 | /api/notice | 社区公告（发布/审核/查询） |

## 开发注意事项

- PC 登录接口 `/user/login` 仅放行 role 9/3；小程序老人/家属用 `/user/app-login`（密码）或 `/user/mobile-login`（验证码）
- `care_evaluation.order_id` 唯一（一单一评价）；小程序提交评价后需把工单 status 推进 4→5
- `care_provider_staff` 的手机号字段是 `work_phone`（实体 `workPhone`），联表 SQL 注意别写错
- 微信小程序使用 Skyline 渲染引擎：**竖向/横向滚动的 scroll-view 必须显式设置高度**，高度算成 0 时整块内容不渲染
- 小程序 `utils/api.js` 的 request 返回统一响应体 `{code, data}`，取列表数据需 `res.data.data`
- 重新打包后端服务前必须先停掉对应进程（jar 被占用会报 rename 失败）；Maven 打包需带 `-am` 以联动重新编译 care-common

## 许可证

本项目为内部项目，未经授权不得外传。
