# 社区智慧养老服务平台

基于 Spring Cloud 微服务架构的社区智慧养老服务平台，包含 PC 管理后台（平台运营 / 服务商工作台）和微信小程序移动端（老人端 / 家属端）。

## 项目简介

本项目是一个面向社区养老场景的综合性服务平台，旨在通过信息化手段提升社区养老服务的效率和质量。平台涵盖服务预约、工单全流程管理（平台派单）、健康档案、服务商管理、服务上下架与审核、评价体系、亲属绑定、社区公告、紧急联系人与 SOS 紧急求助等核心业务模块。

## 最近更新（2026-09-20）

### 工单流转：平台先派单，服务商后可见
- 小程序用户下单后，工单**先进平台运营「工单管理」**，服务商「我的工单」看不到；平台派单给服务商后，服务商端才出现该工单
- 以工单表新增字段 `care_work_order.assigned_at`（平台派单时间，`NULL` = 未派单）作为服务商端可见的唯一开关；平台列表不做过滤，仍可看到全部
- 平台支持改派（改派后原服务商立即不可见、原服务人员清空）；已接单/已完成/已取消的工单禁止再派单（返回 400）
- 两端工单列表统一**按下单时间倒序**，新增「下单时间」「派单时间」两列，便于对照哪些单还没派出去

### 服务商可自主上下架服务
- 服务商「服务管理」页每张卡片：已上架 → 「下架」，已下架 → 「上架」，均有二次确认；待审核/审核拒绝的卡片按钮置灰并说明原因
- 接口仅在 `1 上架 ⇄ 0 下架` 之间切换；上架前校验服务商资质，未过审机构不能上架；下架会清空旧的审核驳回意见

### 服务销量与评价
- 服务卡片显示真实销量（该服务项未取消工单数），列表与详情接口均返回
- 服务详情页评价只展示**该服务项**的评价（不再混入服务商其他服务的评价），评价人头像与账号头像同步

### 小程序体验修复
- 我的订单：新增下拉刷新，6 个状态 Tab 等分铺满整行，空状态也可下拉
- 「我的」页：列表图标改为与功能匹配的图标，头像为空时用默认头像兜底
- SOS 页：两个圆形按钮改为正圆（不再被压缩成椭圆）、内容居中且支持上下滑动；「呼叫社区」直接拨号，号码取数据库中该社区服务商的联系电话
- 家属端：首页快捷导航补上「社区公告」（共 5 项），隐藏仅老人使用的「我的紧急联系人」，并修复切回首页时 SOS 红按钮一闪而过的问题
- 修复「发布需求」页空白、进入二级页返回后立刻点击另一张卡片失效等问题

### PC 工单列表一屏适配
- 平台运营「工单管理」与服务商「我的工单」压缩列宽并收紧单元格内边距，时间列改为两行（日期 / 时间）显示，在 1366 宽度的笔记本上也能一屏放下全部列，不再需要左右滑动或被裁切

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
├── server/                          # 后端微服务
│   ├── care-common/                 # 公共模块（工具类、异常处理、统一响应、Token 工具）
│   ├── care-gateway/                # API 网关（8080，统一路由 + 鉴权 + 注入用户头）
│   ├── care-user-service/           # 用户服务 9001（登录/注册/亲属绑定/用户管理）
│   ├── care-provider-service/       # 服务商服务 9002（入驻审核/服务人员/社区联系电话）
│   ├── care-service-product-service/# 服务产品服务 9003（分类/服务项/定价与上下架审核）
│   ├── care-order-service/          # 订单/工单服务 9004（下单/平台派单/派遣/完成/取消）
│   ├── care-health-service/         # 健康服务 9005（健康档案/紧急事件/紧急联系人）
│   ├── care-evaluation-service/     # 评价服务 9006（一单一评价）
│   ├── care-notice-service/         # 通知公告服务 9007（社区公告发布/审核）
│   ├── start-all.bat                # 一键启动全部服务
│   └── start-product.bat            # 单独启动服务产品服务
├── pc/                              # PC 管理后台（Vue3 + Vite + Element Plus）
│   └── src/
│       ├── views/                   # 页面：运营看板、用户/服务商/服务审核、工单管理、
│       │                            #   服务管理、我的工单、评价、公告、排班、设置等
│       ├── layouts/                 # 布局（AdminLayout / ProviderLayout）
│       ├── router/                  # 路由配置（按角色分为 /admin/* 与 /provider/*）
│       ├── api.js                   # 接口封装（统一带 token、错误提示）
│       └── auth.js                  # 登录态读写
├── mobile/                          # 微信小程序（Skyline + glass-easel）
│   ├── pages/                       # 首页、服务列表/详情/预约、我的订单/订单详情、评价、
│   │                                #   健康档案、亲属绑定、家属首页/家属健康、社区公告列表/详情、
│   │                                #   SOS 紧急求助、紧急联系人、发布需求、我的、登录
│   ├── components/                  # navigation-bar（自定义导航栏）/ tab-bar（底部 tab）
│   ├── images/                      # 图标与默认头像
│   ├── utils/
│   │   ├── api.js                   # 请求封装（返回 { code, data }）
│   │   ├── family.js                # 家属视角解析（当前查看哪位老人）
│   │   └── nav.js                   # 统一跳转入口（防连点锁 + 返回后立刻可点）
│   ├── app.json                     # 全局配置（Skyline 渲染、页面注册、tabBar）
│   └── app.wxss                     # 全局样式
├── design-docs/                     # 设计文档（数据库设计、建表脚本、微服务架构说明）
├── design-pc-prototype/             # PC 端原型稿
├── design-mobile-prototype/         # 小程序端原型稿
└── README.md
```

## 功能模块

### 微信小程序（老人 / 家属）
- **登录与注册**：验证码登录 / 密码登录 / 注册，忘记密码凭短信验证码重置；老人为 role 1、家属为 role 2
- **首页**：问候语与日期、服务分类快捷入口、最近 2 条社区公告（上滑看更多）、快捷导航（老人端含「一键 SOS」；家属端为服务预约 / 订单查询 / 健康档案 / 发布需求 / 社区公告）
- **服务预约**：按分类浏览上架服务（卡片显示服务商、价格与**真实销量**）→ 服务详情（简介、服务商信息、本服务项的评价列表与平均分）→ 选择日期时间下单
- **我的订单**：按状态分组（全部 / 待服务 / 进行中 / 待评价 / 已完成 / 已取消），按下单时间倒序，支持下拉刷新；待评价订单可直接去评价，已完成订单可再次预约
- **服务评价**：星级 + 快捷标签 + 文字评价，写入数据库并把工单推进到已完成；订单详情展示本单「我的评价」
- **健康档案**：记录血压/血糖/心率/体温等指标，年龄性别可由身份证号自动推算；家属可代看绑定老人的档案
- **亲属绑定**：老人绑定家属（姓名/身份证/关系/验证码/密码），家属账号可查看绑定老人的档案与订单并代为预约
- **我的紧急联系人**（仅老人端）：输入手机号即可绑定（无需对方注册），支持修改/删除/一键拨号
- **SOS 一键求助**（仅老人端显示）：进入页面即自动上报紧急事件（带定位），提供「呼叫 120」「呼叫社区」两个大按钮、呼叫家属与取消；「呼叫社区」直接拨打数据库中的社区服务商电话，页面下方列出紧急联系人可直接拨号，未添加时一键跳去添加
- **发布需求**：提交个性化服务需求，供平台与社区参考
- **社区公告**：列表页展示全部已发布公告，支持类型标签（通知/活动/提醒）、下拉刷新与详情页
- 家属端自动隐藏 SOS 与紧急联系人入口，顶部显示「正在查看 XX 的档案与订单」横幅

### PC 平台运营端
- **运营看板**：注册老人数、今日工单、待审核服务商、平均评分等真实数据；待办可点击跳转（待分配工单 / 待审核服务商 / 待上架服务 / 待审核公告 / 差评跟进）
- **用户管理**：用户列表与角色、社区归属维护
- **服务商审核**：入驻资质审核（通过 / 拒绝 / 要求补充材料）
- **服务上架审核**：审核服务商提交或调价后的服务（通过后方对小程序用户可见，并同步更新定价）
- **服务项目管理**：服务分类与服务项维护
- **工单管理**：小程序下单后工单先进入此处；支持按状态筛选、**分配/改派服务商**、删除已完结或已取消的工单；列表展示下单时间、派单时间与服务商（未派单会标注意向服务商）
- **质量监管 / 评价管理 / 人员调度 / 公告管理与审核 / 系统设置**

### PC 服务商工作台
- **工作台首页**：今日/明日任务、收入统计、待处理工单，可从详情直接跳转工单处理
- **我的工单**：只显示平台**已派单**给本机构的工单；支持给工单指派服务人员（派单）与标记完成；列表含下单时间、派单时间
- **服务管理**：维护本机构服务（新增/编辑/删除），新增或调价后自动进入平台待审核；已上架服务可**自主下架/重新上架**，待审核与审核拒绝的服务不可上架
- **服务人员管理 / 排班**：服务人员信息、岗位与排班
- **我的评价**：本机构服务评价与平均分
- **公告发布**：提交公告后需平台运营审核通过才会在小程序展示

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
mysql -u root -p < design-docs/database-schema.sql
```

> 如果沿用旧库，需补充执行工单派单时间字段：
> `ALTER TABLE care_work_order ADD COLUMN assigned_at DATETIME NULL COMMENT '平台派单给服务商的时间' AFTER status;`
> 并对既有已派单工单回填 `UPDATE care_work_order SET assigned_at = updated_at WHERE status BETWEEN 1 AND 5 AND assigned_at IS NULL;`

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

> 真机调试时需把 `mobile/utils/api.js` 的 `BASE_URL` 改为电脑的局域网 IP（如 `http://192.168.x.x:8080/api`），`localhost` 在手机上指向手机自身，会报网络错误。更换 Wi-Fi 后 IP 变化需同步修改。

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
- 涉及"谁能操作"的写接口（如工单派单、服务上下架）一律以网关注入的 `X-User-*` 为准做归属校验，不信任请求体中的身份字段

## 核心业务约定

### 工单状态与派单可见性

| 表 / 字段 | 取值 |
|------|------|
| `care_work_order.status`（工单） | 0 待分配 / 1 待接单 / 2 已派单 / 3 服务中 / 4 待评价 / 5 已完成 / 6 已取消 |
| `care_work_order.assigned_at`（平台派单时间） | `NULL` = 平台未派单（**服务商端不可见**）；非空 = 已派单时间 |

- 服务商端「我的工单」仅返回 `assigned_at` 非空的工单；平台运营端看到全部工单
- 平台分配/改派服务商时写入首次派单时间并把状态由 0 置为 1；状态 ≥ 2 或已取消的工单拒绝派单
- 工单列表统一按下单时间倒序（`ORDER BY created_at DESC, id DESC`）

### 服务上架与服务商资质

| 表 / 字段 | 取值 |
|------|------|
| `care_provider_service.status`（服务上架） | 0 下架 / 1 上架 / 2 待审核 / 3 审核拒绝 |
| `care_provider.status`（服务商资质） | 0 待审核 / 1 通过 / 2 拒绝 / 3 补充材料 |
| `care_announcement.status`（公告） | 0 待审核 / 1 已发布 / 2 已拒绝 |

- 服务商新增服务或修改定价一律强制进入「待审核」(2)，由平台运营在「服务上架审核」通过后才对小程序用户可见
- 自主上下架只能在 1 ⇄ 0 之间切换；状态为 2/3 的服务不能直接上架（分别提示"正在平台审核中"/"请修改后重新提交审核"）；重新上架前校验服务商资质必须为「已通过」
- 小程序服务列表只返回「服务上架 = 1 且服务商资质 = 1」的数据，并按服务分类过滤
- 同一服务商同一服务项唯一，重复添加应改为编辑

> 注意：服务上架审核的「2 = 待审核」与服务商资质的「2 = 拒绝」含义不同，勿混淆。

## API 接口

所有 API 通过网关统一入口访问：`http://localhost:8080/api/`

| 模块 | 路径前缀 | 说明 |
|------|---------|------|
| 用户 | `/api/user` | 登录、注册、验证码、重置密码、亲属绑定、用户管理 |
| 服务商 | `/api/provider` | 入驻与审核、服务人员管理；`GET /communityContact?userId=` 取该用户所在社区的服务商联系电话（SOS「呼叫社区」用） |
| 服务产品 | `/api/service` | 服务分类、服务项；`GET /providerService/list`（小程序可见的上架服务，含销量）、`PUT /providerService/toggleStatus/{id}?status=0\|1`（自主上下架）、`PUT /providerService/audit/{id}`（平台审核） |
| 订单 | `/api/order` | `POST /workOrder/createOrder` 下单、`GET /workOrder/list`（平台全部）、`GET /workOrder/listByProvider/{providerId}`（仅已派单）、`POST /workOrder/assignProvider/{orderId}`（平台派单）、`POST /workOrder/dispatch/{orderId}`（服务商指派服务人员）、`POST /workOrder/complete/{orderId}`、`POST /workOrder/cancel/{orderId}` |
| 健康 | `/api/health` | 健康档案、紧急事件上报；`/emergencyContact/list`、`/save`、`/update`、`/delete` 紧急联系人 |
| 评价 | `/api/evaluation` | `GET /listByOrder?orderId=`、`GET /listByProvider?providerId=[&itemId=]`（服务详情必须传 `itemId` 以只显示该服务项评价），联表返回评价人姓名与头像、服务商名、服务名 |
| 通知 | `/api/notice` | 社区公告：`GET /announcement/listPublished`（小程序）、`GET /announcement/listMine`（服务商自己）、`POST /announcement/save`、`PUT /announcement/audit/{id}` |

## 测试账号

| 端 | 账号 | 密码 | 角色 |
|------|------|------|------|
| PC | admin | 123456 | 平台管理员（role 9） |
| PC | provider | 123456 | 服务商管理员（role 3，providerId=1） |
| 小程序 | 15766739862 | 123456 | 老人（王爷爷，role 1） |
| 小程序 | 13680160450 | 123456 | 老人（李爷爷，role 1） |
| 小程序 | 15766739632 | 123456 | 家属（role 2） |

开发环境验证码由 `/user/send-code` 直接返回。

## 角色说明

| 角色 | role 值 | 说明 |
|------|---------|------|
| 老人用户 | 1 | 小程序端，完整功能（含 SOS、紧急联系人） |
| 家属用户 | 2 | 小程序端，查看绑定老人档案/订单、代约服务，无 SOS |
| 服务商管理员 | 3 | PC 服务商工作台 |
| 服务人员 | 4 | 被派单执行服务 |
| 平台管理员 | 9 | PC 平台运营端 |

## 开发注意事项

- PC 登录接口 `/user/login` 仅放行 role 9/3；小程序老人/家属用 `/user/app-login`（密码）或 `/user/mobile-login`（验证码）；注册时未设置密码的账号走密码登录会提示改用验证码登录
- `care_evaluation.order_id` 唯一（一单一评价）；小程序提交评价后需把工单 status 推进 4→5
- `care_provider_staff` 的手机号字段是 `work_phone`（实体 `workPhone`），联表 SQL 注意别写错
- 微信小程序使用 Skyline 渲染引擎：**竖向/横向滚动的 scroll-view 必须显式设置高度**，高度算成 0 时整块内容不渲染（连"暂无数据"都看不到）
- 小程序 `utils/api.js` 的 request 返回统一响应体 `{code, data}`，取列表数据需 `res.data.data`
- 小程序页面跳转统一使用 `utils/nav.js` 的 `nav.open()`，并在页面 `onShow` 首行调用 `nav.reset()`，否则**从二级页返回后立刻点击另一张卡片会失效**（返回转场吞掉点击 + onShow 重建节点）
- PC 表格列宽之和需控制在内容区可用宽度内（1366 屏幕约 1020px）：超出时 Element Plus 不会出现滚动条，而是**右侧列被裁切**；长文本列配 `show-overflow-tooltip`
- 重新打包后端服务前必须先停掉对应进程（jar 被占用会报 rename 失败）；Maven 打包需带 `-am` 以联动重新编译 care-common

## 许可证

本项目为内部项目，未经授权不得外传。
