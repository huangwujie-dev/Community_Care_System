# 社区智慧养老服务平台

基于 Spring Cloud 微服务架构的社区智慧养老服务平台，包含 PC 管理后台（平台运营 / 服务商工作台）和微信小程序移动端（老人端 / 家属端）。

## 项目简介

本项目是一个面向社区养老场景的综合性服务平台，旨在通过信息化手段提升社区养老服务的效率和质量。平台涵盖服务预约、工单全流程管理（平台派单）、健康档案、服务商管理、服务上下架与审核、服务照片展示、评价体系、亲属绑定、社区管理与服务覆盖、实时天气、社区公告、紧急联系人与 SOS 紧急求助等核心业务模块。

## 最近更新（2026-10-10）

### 整套环境 Docker 化

- 新增 `docker-compose.yml`（环境名 **Graduation_Project**，Compose 项目名 `graduation_project`）+ `docker/` 构建文件，**一条命令**拉起 MySQL / Redis / Nacos / 网关 / 7 个微服务 / PC 管理后台
- 后端 8 个服务**共用同一个镜像** `care-community/server:1.0.0`，由 `SERVICE_JAR` 环境变量决定各容器启动哪个 jar；微服务 9001~9007 仅在容器网络内，统一经网关 8080 访问
- MySQL 容器首次启动自动导入 `docker/mysql/init/01-care_community.sql`（17 张表 + 全部业务数据）
- `upload/` 以 volume 挂载进 user-service 容器，头像/服务照片持久化仍在项目根目录
- 一键脚本：`docker-up.bat`（构建并启动）、`docker-down.bat`（停止）
- 顺带修掉旧有的「直跑 java 注册到 VMware 虚拟网卡 IP 导致网关 503」问题——容器网络内以服务名互访，无此隐患

## 最近更新（2026-09-30）

### 社区体系与服务覆盖

- **平台运营新增「社区管理」**：维护服务小区（增删改查，被用户引用的社区不可删除）；用户可在小程序自助添加缺失的小区（同名幂等返回已有社区）
- **服务商工作台新增「可服务社区」**：勾选本机构可服务的小区（存 `care_provider.service_area`，逗号分隔），平台可代管
- **服务预约按社区优先**：小程序选择所在小区后，覆盖该社区的服务商服务排在最前（仍展示其他服务）；无任何服务商覆盖时显示「你所在社区暂无服务内容，请等待后续扩张」
- 小程序新&#x589E;**「我的地址」**（老人端，选择/添加小区）；**家属端为「家人地址」**，管理绑定老人的所在社区
- 登录接口回带 `communityId/communityName`，重新登录不丢小区归属

### 首页实时天气与信息展示

- 首页按定位显示**实时温度与城市名**（Open-Meteo 天气 + BigDataCloud 逆地理，免 API key）
- 定位失败显示「点击定位」可重试，授权被拒引导去设置开启
- 问候卡左侧显示用户头像；导航栏显示当前小区（点击切换）
- 首页支持下拉刷新（公告 + 服务分类 + 天气一起刷新）

### 头像与服务照片

- **头像上传**：我的页点击头像 → 拍照/相册上传（≤5MB，png/jpg/webp/gif），数据库存相对路径 `/upload/avatar/yyyy/MM/uuid.ext`，上线切云存储只需改 `FILE_BASE_URL`
- **服务商上架服务支持多张照片**（≤6 张）：PC 服务管理多图上传（封面标记），小程序服务卡片显示封面大图、详情页顶部轮播；平台运营审核页可查看照片大图
- 图片统一存项目根 `upload/` 目录按内容分目录；图片访问走 `/api/upload/**` 免 token 白名单

### 小程序真机适配

- **动态服务器 IP**：小程序自动探测电脑 IP（当前 → 默认 → localhost），请求失败自动重探测重试；登录页底部与我的页均可手动修改服务器地址；换网络后运行 `node server/update-ip.cjs` 一键同步默认 IP
- **修复所有页面被手机状态栏遮挡**：真机 Skyline 上 `env(safe-area-inset-*)` 不可靠、导航栏行内 `calc(var())` 可能整条解析失败 → 新增 `utils/safe-area.js` 统一 JS 取值注入纯像素行内样式，导航栏组件改纯像素写法，`app.json` 加 `viewportFit: cover`
- 修复亲属端头像上传失败不重试（正则 `/request:fail/` → `/:fail/`）
- 修复我的地址页空白（Skyline 竖向 scroll-view 显式高度）、首页天气不显示温度/城市等问题

### PC 端与其它

- PC 两端布局的用户头像/姓名/退出登录从侧边栏移到**顶栏右上角**（消息图标左侧）
- 老人端首页快捷导航精简为 4 项（健康档案/亲属绑定/发布需求/社区公告），大小与家属端一致；家属端为 5 项（含服务预约/订单查询）
- 「我的紧急联系人」统一改名「紧急联系人」；我的页头像去掉相机角标、边框改白色

> 2026-09-20 及更早更新（工单平台先派单、自主上下架、销量与评价、小程序体验修复等）见下文「功能模块」与「核心业务约定」，已并入正式文档。

## 技术栈

### 后端

| 技术                   | 版本         | 说明                  |
| -------------------- | ---------- | ------------------- |
| Java                 | 17         | 开发语言                |
| Spring Boot          | 3.2.12     | 应用框架                |
| Spring Cloud         | 2023.0.3   | 微服务框架               |
| Spring Cloud Alibaba | 2023.0.1.2 | 微服务组件               |
| Nacos                | 2.3.2      | 服务注册与发现             |
| MyBatis-Plus         | 3.5.7      | ORM 框架              |
| MySQL                | 8.0        | 关系型数据库（端口 **3307**） |
| Redis                | 3.2        | 缓存与 Token 存储        |

### 前端

| 技术                           | 版本  | 说明     |
| ---------------------------- | --- | ------ |
| Vue                          | 3.4 | PC 端框架 |
| Vite                         | 5.0 | 构建工具   |
| Element Plus                 | 2.5 | UI 组件库 |
| 微信小程序（Skyline + glass-easel） | -   | 移动端框架  |

## 项目结构

```
.
├── server/                          # 后端微服务
│   ├── care-common/                 # 公共模块（工具类、异常处理、统一响应、Token 工具）
│   ├── care-gateway/                # API 网关（8080，统一路由 + 鉴权 + 注入用户头）
│   ├── care-user-service/           # 用户服务 9001（登录/注册/亲属绑定/用户管理/社区管理/文件上传）
│   ├── care-provider-service/       # 服务商服务 9002（入驻审核/服务人员/社区联系电话/可服务社区）
│   ├── care-service-product-service/# 服务产品服务 9003（分类/服务项/定价与上下架审核/服务照片）
│   ├── care-order-service/          # 订单/工单服务 9004（下单/平台派单/派遣/完成/取消）
│   ├── care-health-service/         # 健康服务 9005（健康档案/紧急事件/紧急联系人）
│   ├── care-evaluation-service/     # 评价服务 9006（一单一评价）
│   ├── care-notice-service/         # 通知公告服务 9007（社区公告发布/审核）
│   ├── start-all.bat                # 一键启动全部服务（含 Redis/Nacos/8 jar/PC 前端）
│   ├── stop-all.bat                 # 按端口一键停止
│   └── update-ip.cjs                # 电脑换网络后同步小程序默认服务器 IP
├── pc/                              # PC 管理后台（Vue3 + Vite + Element Plus）
│   └── src/
│       ├── views/                   # 页面：运营看板、用户/服务商/服务审核（含照片查看）、工单管理、
│       │                            #   社区管理、可服务社区、服务管理（多图上传）、我的工单、
│       │                            #   评价、公告、排班、设置等
│       ├── layouts/                 # 布局（AdminLayout / ProviderLayout，用户区在顶栏右上角）
│       ├── router/                  # 路由配置（按角色分为 /admin/* 与 /provider/*）
│       ├── api.js                   # 接口封装（统一带 token、错误提示、图片上传）
│       └── auth.js                  # 登录态读写
├── mobile/                          # 微信小程序（Skyline + glass-easel）
│   ├── pages/                       # 首页（天气/头像/小区切换）、服务列表/详情/预约、我的订单/订单详情、
│   │                                #   评价、健康档案、亲属绑定、家属首页/家属健康、社区公告列表/详情、
│   │                                #   我的地址（家属端=家人地址）、SOS 紧急求助、紧急联系人、
│   │                                #   发布需求、我的、登录
│   ├── components/                  # navigation-bar（自定义导航栏，纯像素状态栏适配）/ tab-bar（底部 tab）
│   ├── images/                      # 图标与默认头像
│   ├── utils/
│   │   ├── api.js                   # 请求封装（返回 { code, data }；动态服务器 IP + 自动重试；FILE_BASE_URL 文件拼接）
│   │   ├── family.js                # 家属视角解析（当前查看哪位老人）
│   │   ├── nav.js                   # 统一跳转入口（防连点锁 + 返回后立刻可点）
│   │   ├── weather.js               # 实时天气（定位 → Open-Meteo + BigDataCloud 逆地理）
│   │   └── safe-area.js             # 状态栏/底部安全区高度（真机 Skyline env() 不可靠的 JS 替代）
│   ├── app.json                     # 全局配置（Skyline 渲染、viewportFit cover、页面注册、tabBar）
│   └── app.wxss                     # 全局样式
├── upload/                          # 运行时上传文件（avatar/service 按内容分 yyyy/MM 目录，git 忽略）
├── design-docs/                     # 设计文档（数据库设计、建表脚本、微服务架构说明）
├── design-pc-prototype/             # PC 端原型稿
├── design-mobile-prototype/         # 小程序端原型稿
└── README.md
```

## 功能模块

### 微信小程序（老人 / 家属）

- **登录与注册**：验证码登录 / 密码登录 / 注册，忘记密码凭短信验证码重置；老人为 role 1、家属为 role 2；登录页底部可手动修改服务器地址
- **首页**：定位实时天气（温度 + 城市名，失败可点击重试）、问候语与日期、用户头像、当前小区（点击切换）、服务分类快捷入口、最近 2 条社区公告（上滑看更多）、下拉刷新；快捷导航老人端 4 项（健康档案/亲属绑定/发布需求/社区公告）、家属端 5 项（含服务预约/订单查询），老人端另含「一键 SOS」
- **服务预约**：按分类浏览上架服务（卡片显示服务商、价格、真实销量与服务照片封面）；覆盖本小区的服务商排在最前，无覆盖时提示等待扩张 → 服务详情（照片轮播、简介、服务商信息、本服务项的评价列表与平均分）→ 选择日期时间下单
- **我的订单**：按状态分组（全部 / 待服务 / 进行中 / 待评价 / 已完成 / 已取消），按下单时间倒序，支持下拉刷新；待评价订单可直接去评价，已完成订单可再次预约
- **服务评价**：星级 + 快捷标签 + 文字评价，写入数据库并把工单推进到已完成；订单详情展示本单「我的评价」
- **健康档案**：记录血压/血糖/心率/体温等指标，年龄性别可由身份证号自动推算；家属可代看绑定老人的档案
- **亲属绑定**：老人绑定家属（姓名/身份证/关系/验证码/密码），家属账号可查看绑定老人的档案与订单并代为预约
- **我的地址**（老人端）：选择平台维护的服务社区；列表没有时可自助添加小区；家属端为**家人地址**，展示并管理绑定老人所在社区
- **紧急联系人**（仅老人端）：输入手机号即可绑定（无需对方注册），支持修改/删除/一键拨号
- **SOS 一键求助**（仅老人端显示）：进入页面即自动上报紧急事件（带定位），提供「呼叫 120」「呼叫社区」两个大按钮、呼叫家属与取消；「呼叫社区」直接拨打数据库中的社区服务商电话，页面下方列出紧急联系人可直接拨号，未添加时一键跳去添加
- **发布需求**：提交个性化服务需求，供平台与社区参考
- **社区公告**：列表页展示全部已发布公告，支持类型标签（通知/活动/提醒）、下拉刷新与详情页
- **我的**：头像上传（拍照/相册）、我的地址/家人地址、服务器地址设置；家属端自动隐藏 SOS 与紧急联系人入口，顶部显示「正在查看 XX 的档案与订单」横幅

### PC 平台运营端

- **运营看板**：注册老人数、今日工单、待审核服务商、平均评分等真实数据；待办可点击跳转（待分配工单 / 待审核服务商 / 待上架服务 / 待审核公告 / 差评跟进）
- **用户管理**：用户列表与角色、社区归属维护
- **服务商审核**：入驻资质审核（通过 / 拒绝 / 要求补充材料）
- **社区管理**：维护服务小区（搜索/新增/编辑/删除，显示归属用户数）
- **服务上架审核**：审核服务商提交或调价后的服务（通过后方对小程序用户可见，并同步更新定价）；可查看服务照片（缩略图 + 点击大图轮播）
- **服务项目管理**：服务分类与服务项维护
- **工单管理**：小程序下单后工单先进入此处；支持按状态筛选、**分配/改派服务商**、删除已完结或已取消的工单；列表展示下单时间、派单时间与服务商（未派单会标注意向服务商）
- **质量监管 / 评价管理 / 人员调度 / 公告管理与审核 / 系统设置**
- 布局：用户头像/姓名/退出登录位于顶栏右上角（消息图标左侧）

### PC 服务商工作台

- **工作台首页**：今日/明日任务、收入统计、待处理工单，可从详情直接跳转工单处理
- **我的工单**：只显示平台**已派单**给本机构的工单；支持给工单指派服务人员（派单）与标记完成；列表含下单时间、派单时间
- **服务管理**：维护本机构服务（新增/编辑/删除，支持上传多张服务照片并标记封面，≤6 张），新增或调价后自动进入平台待审核；已上架服务可**自主下架/重新上架**，待审核与审核拒绝的服务不可上架
- **可服务社区**：勾选本机构覆盖的小区，被勾选的服务在该小区用户的服务预约页优先展示
- **服务人员管理 / 排班**：服务人员信息、岗位与排班
- **我的评价**：本机构服务评价与平均分
- **公告发布**：提交公告后需平台运营审核通过才会在小程序展示
- 布局：用户头像/姓名/退出登录位于顶栏右上角（消息图标左侧）

## 快速开始

### 方式 A：Docker 一键启动（推荐）

> 环境名称 `graduation_project`。  
> 前置：安装并启动 Docker Desktop。

```bash
# 1) 构建镜像并启动全部服务（首次约 3~5 分钟）
docker compose up -d --build

# 2) 查看容器状态（首次需等 1 分钟左右让各服务注册到 Nacos）
docker compose ps

# 3) 跟踪日志
docker compose logs -f gateway
docker compose logs -f user-service

# 4) 停止 / 清理
docker compose stop        # 停止容器（保留数据卷）
docker compose down        # 删除容器（保留数据卷）
docker compose down -v     # 连数据卷一起删除（会清空数据库！）
```

Windows 下也可直接双击根目录的 `docker-up.bat` / `docker-down.bat`。

启动后的入口：

| 入口         | 地址                            | 说明                               |
| ---------- | ----------------------------- | -------------------------------- |
| 网关（唯一接口入口） | <http://localhost:8080>       | 小程序 / PC 都请求它                    |
| PC 管理后台    | <http://localhost:5173>       | Nginx 托管构建产物                     |
| Nacos 控制台  | <http://localhost:8848/nacos> | 查看服务注册                           |
| MySQL      | localhost:13307               | root / 123456（容器内是 `mysql:3306`） |
| Redis      | localhost:6379                |                                  |

编排要点：

- 镜像构建在 `user-service` 上声明一次，其余 7 个后端服务复用同一镜像
- `docker/server.Dockerfile` 直接打包 `server/*/target/*.jar`（快，需先本地 `mvn -DskipTests package`）
- 想完全从源码构建（无需本地 jar，首次较慢）：`docker build -f docker/server-build.Dockerfile -t care-community/server:1.0.0 .`
- 端口需要调整时改根目录 `.env`
- **端口冲突**：本机若已装原生 MySQL 服务（占用 3307），`.env` 默认把容器 MySQL 映射到 **13307**；如已停掉原生服务（管理员 CMD 执行 `net stop MySQL8.0.4`）可改回 3307
- 数据持久化：命名卷 `mysql-data` / `redis-data` / `nacos-data`，以及 bind 挂载的 `./upload`

镜像与配置要点：

- **后端运行镜像**基座为 `amazoncorretto:17-alpine`（OpenJDK 17）。如需更换，改 `docker/server.Dockerfile` 的 `FROM` 即可（若换成 `eclipse-temurin:17-jre-jammy` 这类 Debian 系基础镜像，可去掉其中 `apk add tzdata` 一行）
- **前端镜像**两阶段构建：`node:20-alpine` 编译 Vue3 产物 → `nginx:1.27-alpine` 托管静态资源，并把 `/api` 反向代理到网关容器
- **Redis 连接（重要）**：Spring Boot 3.x 的 Redis 属性前缀已改为 `spring.data.redis.*`，旧写法 `spring.redis.*` 不再生效。因此 compose 注入的是 `SPRING_DATA_REDIS_HOST=redis`；源码 `application.yml` 里那行 `spring.redis.host` 实际是被忽略的（本地运行恰好靠默认 `localhost` 兜底才没暴露问题）
- Nacos 容器为单机模式（内嵌 Derby，无需额外数据库），仅承担服务发现
- 首次执行会拉取基础镜像（mysql / redis / nacos / nginx / node 等，约 3GB）

> 不想用 Docker？下面是**方式 B：本地原生启动**。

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

> 沿用旧库需补充的字段：
>
> ```sql
> ALTER TABLE care_work_order ADD COLUMN assigned_at DATETIME NULL COMMENT '平台派单给服务商的时间' AFTER status;
> UPDATE care_work_order SET assigned_at = updated_at WHERE status BETWEEN 1 AND 5 AND assigned_at IS NULL;
> ALTER TABLE care_provider_service ADD COLUMN images VARCHAR(2000) NULL COMMENT '服务照片相对路径 JSON 数组';
> ```
>
> `care_provider.service_area`（逗号分隔的社区名，可服务社区）与 `care_user.community_id`（用户所在社区）为既有字段。

### 3. 启动后端服务

推荐使用一键启动脚本（`start` 创建独立进程，不受终端会话影响）：

```bat
:: 双击运行，按依赖顺序拉起 Redis、Nacos、网关与全部微服务、PC 前端
server\start-all.bat
```


或手动启动（注意：必须显式指定 `--server.port`，防止环境变量劫持端口；user 服务需从项目根目录启动，否则 upload/ 落到模块目录）：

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

访问 <http://localhost:5173>

### 5. 启动微信小程序

使用微信开发者工具导入 `mobile` 目录。

> **真机调试**：小程序会**自动探测**电脑局域网 IP（当前已保存地址 → 默认值 → localhost 依次尝试），请求失败自动重探测并重试；也可以在登录页底部或「我的 → 服务器地址」手动输入。电脑更换 Wi-Fi 后 IP 变化时，运行 `node server/update-ip.cjs` 一键同步代码里的默认 IP。手机与电脑须在同一 Wi-Fi，且开发版需在手机上「打开调试」跳过 https 域名校验。
>
> 正式发布前需在小程序后台把 `open-meteo.com`、`api.bigdatacloud.net`（天气与逆地理）加入 request 合法域名。

## 服务端口

| 服务                           | 端口                                       |
| ---------------------------- | ---------------------------------------- |
| care-gateway（唯一入口）           | 8080                                     |
| care-user-service            | 9001                                     |
| care-provider-service        | 9002                                     |
| care-service-product-service | 9003                                     |
| care-order-service           | 9004                                     |
| care-health-service          | 9005                                     |
| care-evaluation-service      | 9006                                     |
| care-notice-service          | 9007                                     |
| Nacos                        | 8848                                     |
| Redis                        | 6379                                     |
| MySQL                        | 3307（Docker 映射到宿主机 13307）                |
| PC 前端                        | 5173（本地为 Vite dev server；Docker 为 Nginx） |

> Docker 环境下，9001~9007 的微服务端口**不对外暴露**，只存在于容器网络 `care-net` 中，外部一律通过网关 8080 访问，与生产部署一致。

## 网关路由与鉴权

- 所有请求经网关统一入口：`http://localhost:8080/api/<服务名>/**`（StripPrefix=1 转发，如 `/api/user/login` → user 服务 `/user/login`）
- **免登录白名单**：`/api/user/login`、`/api/user/send-code`、`/api/user/mobile-login`、`/api/user/app-login`、`/api/user/set-password`、`/api/user/register`、`/api/provider/register`、`/api/upload/**`（上传的图片免 token 直读）；其余接口需携带 `Authorization: Bearer <token>`
- Token 存 Redis（`auth:token:<token>`，value = `userId:role:realName`），网关校验后向下游注入 `X-User-Id` / `X-User-Role` / `X-User-Name`（中文姓名经 URL 编码传输）
- **新增免登录接口时必须同步修改网关 `AuthGlobalFilter` 的 WHITELIST 并重打包重启网关**，否则前端拿到 401
- 涉及"谁能操作"的写接口（如工单派单、服务上下架）一律以网关注入的 `X-User-*` 为准做归属校验，不信任请求体中的身份字段

## 核心业务约定

### 工单状态与派单可见性

| 表 / 字段                                | 取值                                                    |
| ------------------------------------- | ----------------------------------------------------- |
| `care_work_order.status`（工单）          | 0 待分配 / 1 待接单 / 2 已派单 / 3 服务中 / 4 待评价 / 5 已完成 / 6 已取消 |
| `care_work_order.assigned_at`（平台派单时间） | `NULL` = 平台未派单（**服务商端不可见**）；非空 = 已派单时间                |

- 服务商端「我的工单」仅返回 `assigned_at` 非空的工单；平台运营端看到全部工单
- 平台分配/改派服务商时写入首次派单时间并把状态由 0 置为 1；状态 ≥ 2 或已取消的工单拒绝派单
- 工单列表统一按下单时间倒序（`ORDER BY created_at DESC, id DESC`）

### 服务上架与服务商资质

| 表 / 字段                               | 取值                                                   |
| ------------------------------------ | ---------------------------------------------------- |
| `care_provider_service.status`（服务上架） | 0 下架 / 1 上架 / 2 待审核 / 3 审核拒绝                         |
| `care_provider.status`（服务商资质）        | 0 待审核 / 1 通过 / 2 拒绝 / 3 补充材料                         |
| `care_announcement.status`（公告）       | 0 待审核 / 1 已发布 / 2 已拒绝                                |
| `care_provider.service_area`（可服务社区）  | 逗号分隔的社区名，SQL 用 `FIND_IN_SET(社区名, service_area)` 判断覆盖 |

- 服务商新增服务或修改定价一律强制进入「待审核」(2)，由平台运营在「服务上架审核」通过后才对小程序用户可见
- 自主上下架只能在 1 ⇄ 0 之间切换；状态为 2/3 的服务不能直接上架（分别提示"正在平台审核中"/"请修改后重新提交审核"）；重新上架前校验服务商资质必须为「已通过」
- 小程序服务列表只返回「服务上架 = 1 且服务商资质 = 1」的数据，按服务分类过滤；携带 `communityName` 参数时返回 `nearby` 标记（该服务商是否覆盖此社区）并把覆盖的排在最前（优先 ≠ 过滤）
- 同一服务商同一服务项唯一，重复添加应改为编辑

> 注意：服务上架审核的「2 = 待审核」与服务商资质的「2 = 拒绝」含义不同，勿混淆。

### 文件上传

- 头像：`POST /api/user/avatar/upload`（role 1/2 改自己，role 9 可代改；png/jpg/webp/gif，≤5MB）
- 服务照片：`POST /api/user/serviceImage/upload`（role 3/9；仅落盘不入库）
- 数据库一律存**相对路径** `/upload/{avatar|service}/yyyy/MM/uuid.ext`，前端经 `resolveFileUrl`（`FILE_BASE_URL`）拼完整 URL；上线切云存储只改 `FILE_BASE_URL`，数据无需迁移
- 图片读取走 `/api/upload/**` 免 token 白名单（网关路由到 user 服务静态资源映射）

## API 接口

所有 API 通过网关统一入口访问：`http://localhost:8080/api/`

| 模块   | 路径前缀                  | 说明                                                                                                                                                                                                                                                                                       |
| ---- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 用户   | `/api/user`           | 登录（回带 communityId/Name）、注册、验证码、重置密码、亲属绑定、用户管理                                                                                                                                                                                                                                            |
| 社区   | `/api/user/community` | `GET /list`、`POST /save`、`PUT /update`、`DELETE /delete/{id}`（role 9，被引用拒删）、`POST /userAdd`（用户自助添加，同名幂等）、`POST /updateCommunity`（更新用户所在社区）                                                                                                                                                |
| 服务商  | `/api/provider`       | 入驻与审核、服务人员管理；`GET/PUT /serviceArea`（可服务社区读写）；`GET /communityContact?userId=` 取该用户所在社区的服务商联系电话（SOS「呼叫社区」用）                                                                                                                                                                                |
| 服务产品 | `/api/service`        | 服务分类、服务项；`GET /providerService/list`（小程序可见的上架服务，含销量、照片、nearby）、`PUT /providerService/toggleStatus/{id}?status=0\|1`（自主上下架）、`PUT /providerService/audit/{id}`（平台审核）                                                                                                                       |
| 订单   | `/api/order`          | `POST /workOrder/createOrder` 下单、`GET /workOrder/list`（平台全部）、`GET /workOrder/listByProvider/{providerId}`（仅已派单）、`POST /workOrder/assignProvider/{orderId}`（平台派单）、`POST /workOrder/dispatch/{orderId}`（服务商指派服务人员）、`POST /workOrder/complete/{orderId}`、`POST /workOrder/cancel/{orderId}` |
| 健康   | `/api/health`         | 健康档案、紧急事件上报；`/emergencyContact/list`、`/save`、`/update`、`/delete` 紧急联系人                                                                                                                                                                                                                   |
| 评价   | `/api/evaluation`     | `GET /listByOrder?orderId=`、`GET /listByProvider?providerId=[&itemId=]`（服务详情必须传 `itemId` 以只显示该服务项评价），联表返回评价人姓名与头像、服务商名、服务名                                                                                                                                                               |
| 通知   | `/api/notice`         | 社区公告：`GET /announcement/listPublished`（小程序）、`GET /announcement/listMine`（服务商自己）、`POST /announcement/save`、`PUT /announcement/audit/{id}`                                                                                                                                                 |
| 文件   | `/api/upload`         | 头像与服务照片上传（见上「文件上传」）；`/api/upload/**` 图片直读免 token                                                                                                                                                                                                                                         |

## 测试账号

| 端   | 账号          | 密码     | 角色                          |
| --- | ----------- | ------ | --------------------------- |
| PC  | admin       | 123456 | 平台管理员（role 9）               |
| PC  | provider    | 123456 | 服务商管理员（role 3，providerId=1） |
| 小程序 | 15766739862 | 123456 | 老人（王爷爷，role 1）              |
| 小程序 | 13680160450 | 123456 | 老人（李爷爷，role 1）              |
| 小程序 | 15766739632 | 123456 | 家属（role 2）                  |

开发环境验证码由 `/user/send-code` 直接返回。

## 角色说明

| 角色     | role 值 | 说明                               |
| ------ | ------ | -------------------------------- |
| 老人用户   | 1      | 小程序端，完整功能（含 SOS、紧急联系人、我的地址）      |
| 家属用户   | 2      | 小程序端，查看绑定老人档案/订单、代约服务、家人地址，无 SOS |
| 服务商管理员 | 3      | PC 服务商工作台                        |
| 服务人员   | 4      | 被派单执行服务                          |
| 平台管理员  | 9      | PC 平台运营端                         |

## 开发注意事项

- PC 登录接口 `/user/login` 仅放行 role 9/3；小程序老人/家属用 `/user/app-login`（密码）或 `/user/mobile-login`（验证码）；注册时未设置密码的账号走密码登录会提示改用验证码登录
- `care_evaluation.order_id` 唯一（一单一评价）；小程序提交评价后需把工单 status 推进 4→5
- `care_provider_staff` 的手机号字段是 `work_phone`（实体 `workPhone`），联表 SQL 注意别写错
- 微信小程序使用 Skyline 渲染引擎，三条铁律：
  - **竖向/横向滚动的 scroll-view 必须显式设置高度**，高度算成 0 时整块内容不渲染（连"暂无数据"都看不到）
  - **真机上 `env(safe-area-inset-*)` 不可靠**（常返回 0）、导航栏行内样式里 `calc(var())` 组合可能整条解析失败 → 状态栏/安全区一律用 `utils/safe-area.js` 取值写**纯像素行内样式**，勿在 WXSS 里用 env() 计算关键高度
  - WXSS 的 background-image 不能引本地图片，用 `<image>` 组件
- 小程序 `utils/api.js` 的 request 返回统一响应体 `{code, data}`，取列表数据需 `res.data.data`
- 小程序页面跳转统一使用 `utils/nav.js` 的 `nav.open()`，并在页面 `onShow` 首行调用 `nav.reset()`，否则**从二级页返回后立刻点击另一张卡片会失效**（返回转场吞掉点击 + onShow 重建节点）
- PC 表格列宽之和需控制在内容区可用宽度内（1366 屏幕约 1020px）：超出时 Element Plus 不会出现滚动条，而是**右侧列被裁切**；长文本列配 `show-overflow-tooltip`
- 重新打包后端服务前必须先停掉对应进程（jar 被占用会报 rename 失败）；Maven 打包需带 `-am` 以联动重新编译 care-common
- 后台服务进程会随终端会话回收，长期运行用 `server/start-all.bat`（停止用 `stop-all.bat`）；MySQL 需自行先启动

## 许可证

本项目为内部项目，未经授权不得外传。
