# 社区智慧养老服务平台

基于 Spring Cloud 微服务架构的社区智慧养老服务平台，包含 PC 管理后台（平台运营 / 服务商工作台）和微信小程序移动端（老人端 / 家属端）。

## 项目简介

本项目是一个面向社区养老场景的综合性服务平台，旨在通过信息化手段提升社区养老服务的效率和质量。平台涵盖服务预约、工单全流程管理（平台派单）、健康档案、服务商管理、服务上下架与审核、服务照片展示、评价体系、亲属绑定、社区管理与服务覆盖、实时天气、社区公告、紧急联系人与 SOS 紧急求助等核心业务模块。

## 最近更新（2026-11-05）

### 新增智能助手服务（Python Agent，9010）

- 新增 `elder_agent/`：**FastAPI 服务（9010）**，网关按 `/api/agent/**` → `127.0.0.1:9010` 转发（StripPrefix=1），与前 8 个 Java 服务并列
- **LangGraph Supervisor 多 Agent**：`advisor`（档案/服务/订单查询）+ `order_agent`（下单与取消）+ `supervisor`（意图分派与汇总）；所有工具都走**网关既有业务接口**，Agent 不连数据库、不持写权限
- **写操作二次确认**：`create_service_order` / `cancel_service_order` 用 `interrupt()` 产出待确认草稿，小程序点「确认下单」后调 `/agent/approve` 才真正提交，`interrupt` 前不产生任何业务数据
- **身份透传**：Agent 只认网关注入的 `X-User-Id` / `X-User-Role`（网关已剥离客户端伪造的同名头后再按 token 覆写）；请求体/查询串里的 `userId`、`role` 仅做交叉校验，与注入身份不一致直接 403；`threadId` 也必须归属当前登录用户（`elder-<uid>` / `elder-<uid>-*` / `agent_thread_<uid>`），不能靠猜别人的会话 ID 读历史；小程序把登录 token 原样带给 Agent，Agent 再原样转发给网关做业务归属校验
- 会话存档：langgraph `SqliteSaver` → `elder_agent/data/checkpoints.sqlite`（不进仓库）
- 模型与语音配置都在 `elder_agent/.model_config.json`（**不进仓库**，模板见 `.model_config.example.json`）：`profiles` 是对话模型，`asr` 段是阿里云「一句话识别」（项目 AppKey + RAM 子账号 AccessKey）；也可退回 `ASR_API_KEY` / `ASR_BASE_URL` / `ASR_MODEL` 环境变量走 OpenAI 兼容接口
- 无模型回归脚本：`python harness_order_table.py`（28 项）、`harness_service_table.py`（33 项）、`harness_final_text.py`（19 项）、`harness_voice_asr.py`（52 项，含签名/Token 缓存/重试/去尾标点的假网络测试）、`harness_identity.py`（44 项，身份头/交叉校验/会话归属，含越权读他人历史用例）
- 效果评测：`python eval_agent.py --dry-run` 校验自建 200 条标注会话集 `eval/sessions.jsonl`（service_advisor 100 / order_agent 65 / direct 35）；`python eval_agent.py --phone 15766739862 --password 123456 --asr-probe <真实录音>` 经网关实测意图路由准确率与端到端时延（文本链路 = LLM，传 `--asr-probe` 后叠加实测 ASR 得到含 ASR+LLM 的端到端），报告写 `eval/reports/`（不入库）。`/agent/chat` 响应中的 `route` 由本轮真实 handoff 工具调用计算（`care_agent.route_of`）

### 小程序智能助手界面与交互

- **悬浮入口**：玻璃质感圆球，可自由拖动（行内 `left/top` 定位 + 6px 位移阈值区分点击与拖动 + 边界钳制，落点存 `storage.agent_fab_pos_v1`）
- **导航栏**：标题居中保持，「···」（清屏 / 新建会话）绝对定位贴在标题左侧；导航栏底色随页面改为白色
- **输入区**：整条白色工具栏 + 白色胶囊 + 浅灰描边。⚠️ Skyline 下 textarea 的 `background: transparent` 等同未设置，必须显式写 `#ffffff`
- **键盘**：`adjust-position={{false}}` + `bindkeyboardheightchange` 自算 `bodyHeight`，键盘弹起时导航栏与消息位置完全不动
- **语音**：按住说话、上滑取消浮动提示条、松手识别后直接发送；失败弹「先用打字」并自动切回文字模式（识别服务未配置时返回 501）
- **卡片圆角/无阴影**：与全站 `20rpx + 纯白无阴影` 一致，仅 SOS 保留红色阴影

### 表格渲染（Markdown → 原生视图）

- 答复中的 Markdown 表格解析为**普通 `view` 而非 `scroll-view`**：Skyline 下横向 scroll-view 在「按内容收缩」的容器里拿不到确定宽度会整块塌成 0 宽（表现为「有文字、没表格」）；带表格的气泡改用 `.msg__bubble--wide` 吃满剩余宽度
- 列宽按**表型**分配而非列序号：服务表（编号/服务名称/价格/服务商）与订单表（服务/服务日期/状态/金额）都是 4 列但语义完全不同
- 订单表「服务」列固定 **3 个汉字宽**（长名按 3 字一行折行），换来「2026-11-05 09:00」这种带时段的日期单行

### 本轮修复

- **下单时把上一轮回答又贴了一遍**：`care_agent.final_text` 原来在**全量**历史里倒找「最后一条无 `tool_calls` 的 AI 消息」，而下单要等用户确认、图在 `interrupt` 处挂起，本轮根本没有汇总消息，于是回退到**上一轮**那句，再被拼上「--- 下面是预约单」。改为只看本轮（`agent_service._run` 按调用前 `get_state` 的消息条数切片），本轮为空则走「我整理好了预约信息，请确认：」固定话术
- **「这个月」查不到订单**：`query_orders` 原先只认 `today/yesterday/tomorrow/YYYY-MM-DD`，问「这个月我下过哪些单」直接报无法识别日期 → 新增 `这个月/本月/当月/上个月/下个月`（返回 `YYYY-MM` 前缀做 `startswith` 匹配，带时间的 datetime 字符串同样成立）
- **服务名整句匹配不上**：`_match_service` 的噪声词清洗补上时间词，「明天早上帮我预约外出陪同服务」现在能命中「外出陪同出行」
- 清理演示版遗留：删除 `advanced_agent.py`、`web_app.py`（后者依赖的 `static/index.html` 早已不存在），只保留 `agent_service.py → care_agent.py → backend.py` 主链路

> ⚠️ 智能助手三个坑：
>
> 1. **改完 `elder_agent/*.py` 必须重启 9010**——uvicorn 未开 reload，进程不会热加载，改了像没改
> 2. **凡是「从 messages 里倒找答复 / 表格」的逻辑都必须限定本轮**，`interrupt` 场景会把上一轮内容带出来
> 3. **语音识别不能指望 DeepSeek**（无 audio 接口），要单独接一个 ASR 服务——当前用阿里云一句话识别（配 `.model_config.json` 的 `asr` 段），没配则 `/agent/voice` 恒返回 501

## 最近更新（2026-10-28）

### MyBatis-Plus 升级到 3.5.9，移除 JDK 兼容补丁

- 依赖由 `mybatis-plus-boot-starter` 换成 **`mybatis-plus-spring-boot3-starter`**（版本统一由父 pom `mybatis-plus.version` = **3.5.9** 管理），它自带 **mybatis-spring 3.0.4**，满足 Spring Framework 6.1 对 `factoryBeanObjectType` 必须是 `Class` 的严格校验
- **删除**两个历史兼容类：`care-common` 下的 `Jdk22CompatibilityFixer.java`、`Jdk22FixerInitializer.java`，7 个 `*Application.java` 中的 `app.addInitializers(new Jdk22FixerInitializer())` 一并移除，启动流程回归标准写法
- 显式引入 **`mybatis-plus-jsqlparser`**（3.5.9 起 jsqlparser 从 extension 拆出，缺少它 `PaginationInnerInterceptor` 分页会失效），父 pom 同时显式钉住 `org.mybatis:mybatis-spring:3.0.4`
- 已在 7 个服务上验证（临时端口 + `register-enabled=false`）：全部正常启动、无 `factoryBeanObjectType` 报错；`/user/list?pageNum=1&pageSize=2` 返回 `records/total` 分页正常

> ⚠️ 两个坑别再踩：
>
> 1. **只把版本号改成 3.5.9 而 starter 不变是不能删 fixer 的**——`mybatis-plus-boot-starter` 内部仍是 mybatis-spring 2.1.2，启动会报 `Invalid bean definition ... factoryBeanObjectType: java.lang.String`。
> 2. **父 pom 里不要用 `<exclusions>` 排除 `mybatis-spring`**——exclusion 按 groupId:artifactId 生效，会把正确的 3.0.4 一起排掉，导致 `org.mybatis.spring.annotation` 包不存在编译失败。用 dependencyManagement 显式钉版本即可。

### Service 层去重：收口分页模板，删掉 30 个纯转发方法

- **`care-common` 新增 `PageSupport`**：项目里 4 处 `listPage`（`UserService` / `ProviderService` / `EvaluationService` / `AnnouncementService`）是 12 行逐字复制，统一收口为 `PageSupport.listOrPage(...)`，保留「不传分页参数返数组、传了返 `PageResult`」的对外契约（含页码/页大小归一化与 `MAX_PAGE_SIZE` 截断），前端解析方式不变
- **删除 30 个纯转发壳方法**：`getDetailById` / `saveOrUpdateRecord` / `removeRecordById` 这类函数体只有一行 `return this.getById(...)` 的别名，12 个 Controller 改为直接调 MyBatis-Plus 自带的 `getById / saveOrUpdate / removeById`
- **带校验的方法一律保留**：`HealthRecordService`、`ProviderStaffService`、`ProviderServiceService`、`EvaluationService.removeRecordById`（仅管理员可删）、`WorkOrderService.saveOrUpdateRecord`（补 `assignedAt` 兜底）等内含归属/权限校验或业务规则，不能套通用基类，否则会把安全校验抹掉
- 顺带删除 3 处 0 调用的死代码（`UserService.getDetailById`、`WorkOrderService.getDetailById`、`ProviderServiceService.getDetailById`，实际用的是 `getProfile` / `getDetailVO`）
- 验证：9 模块 `mvn clean compile` 全绿；临时实例冒烟 4 种返回形态（数组 / 分页对象 / role 过滤 / `pageSize=999` 截断为 500）与重构前完全一致

> 说明：`ServiceImpl<M,T>` 本身已是 MyBatis-Plus 提供的通用 CRUD 基类，再抽一层 `BaseService` 封装 CRUD 属于抽象错位（只多一层调用链）。真正有收益的是收口分页模板 + 删掉别名壳。

### 小程序：底栏图标图片化、主题换冷灰、紧急求助改为容器内覆盖层

- **底栏图标由 emoji 改为 PNG**：新增 `mobile/images/tab/`（`tab-<key>.png` + `tab-<key>_z.png`，`_z` = 选中态，规格 81×81 透明底）。`utils/tabs.js` 的 `TABS` 改配 `icon` / `iconActive`，`tab-bar.wxml` 由 `<text>` 换成 `<image>`；底栏背景改为**白色**
- **SOS 由凸起红钮改为普通 tab**：与其余 4 项外观完全一致（电话图标 + 文字），删除 `.tabbar-sos__circle` 等凸起样式与 `isFamily` 相关分支（家属端"点了直接拨社区电话"的判定仍在 `tabs.go()`，行为不变）
- **主题底色统一**：`#F9F7F4`（暖米白）→ **`#F6F7F8`（冷灰）**，卡片去掉中性淡阴影改为纯白无阴影（`--color-bg` 同步；`.card` 圆角对齐全站 20rpx）。⚠️ 换主题色要同时扫 **`*.wxss`、`*.wxml`（`navigation-bar` 的行内 `background`）、`scripts/gen-tab-panes.cjs` 的 `rootExtra`**，只改一类会留下色差
- **紧急求助页重写**：红底大圆钮 → 冷灰底白卡的拨号页（「遇到紧急情况」说明卡 + 绿色「呼叫社区」按钮 + 紧急联系人列表点行拨号 + 位置信息），移除 SOS 大字/脉冲动画、「取消求助」按钮与左上角返回箭头，出口统一为底部常驻底栏
- **SOS 改为容器页内的覆盖层**（不再 `nav.open` 跳独立页）：`scripts/gen-tab-panes.cjs` 的 MAP 增加 `emergency`，生成 `components/tab-pages/emergency`；`pages/main/index` 用 `.sos-layer` 从下方滑入（280ms），**底栏不重建**（消除"点呼叫时底栏刷新一下"），覆盖层组件常驻不销毁（来回切换不卡、也不会重复上报）
- 修复两个导致「快速来回切换卡住、切不动」的 bug：
  1. `switchTo()` 因页码未变早退时**没有恢复 `currentKey`** → 底栏高亮卡在「呼叫」，再点同一个 tab 永远走早退分支
  2. `closeSos()` 的 `if (!sosOpen) return` 早退 → 首次展开那一帧 `sosOpen` 仍是 false，收起被跳过，30ms 后覆盖层又被拉回来
  另外 swiper 不再用 `hidden="{{sosOpen}}"` 瞬间隐藏（Skyline 下 swiper 从 `display:none` 恢复后会丢掉对 `current` 变化的响应），改为覆盖层**稳定展开后**才隐藏
- 新增回归脚本 **`scripts/harness-sos-toggle.cjs`**（mock `Page` + 定时器直跑容器页状态机，20 项）：覆盖「点呼叫后 5ms 内改点订单」「连切 5 个来回」「稳定展开后切回」「连点同一 tab」等场景

### 其它近期修复

- **服务商工作台「我的评价」看不到评论**：旧实现调管理端 `/evaluation/list`（策略仅 role 9），服务商拿到 `{code:403}` 被前端 catch 吞掉表现为全空 → 新增 `GET /evaluation/mine`（PROVIDER_ADMIN），`providerId` 由服务端用 `X-User-Id` 反查 `care_user.provider_id`，不接受前端传参
- **小程序详细地址**：新增「我的地址」保存详细门牌（`PUT /user/address`，JSON body），预约弹窗默认带出并写入工单 `care_work_order.address`，下单成功后回写用户档案；PC 端用户管理新增「详细地址」列
- **看板图表化**：抽取公共组件 `web/src/components/ChartBox.vue`（ECharts 6 按需注册 + ResizeObserver），平台运营看板与服务商首页新增趋势双轴、状态环、TOP5、评分分布等图表；`vite.config.js` 已 manualChunks 拆分 echarts / element-plus
- **服务商「服务管理」卡片**：卡片右下角显示服务封面图（取 `images` 首张），收紧间距并让占位卡与真实卡等高

## 最近更新（2026-10-22）

### 运行方式：改为 IDEA 直接运行（推荐）

- 新增 `server/start-middleware.bat` / `stop-middleware.bat`，只拉起 Redis + Nacos 两个中间件，不再连带启动 8 个 jar（避免与 IDEA 抢 8080 / 9001~9007 端口）
- `.idea/runConfigurations/` 提供 8 个 Spring Boot 启动配置 + `All Backend (IDEA)` 复合配置，Services 面板可多选或一键全启
- 各服务 `application.yml` 内置 `discovery.ip: ${SPRING_CLOUD_NACOS_DISCOVERY_IP:127.0.0.1}`，避免本机多网卡（WSL / VMware）把服务注册成不可达 IP，导致网关转发 503

### PC 端平台运营 / 服务商支持上传头像

- 顶栏头像可点击更换（悬停浮出相机蒙层），上传后即时回显并写入登录态，刷新页面后仍是新头像
- 后端 `/user/avatar/upload` 的角色放行由 1/2/9 扩展到 **1/2/3/9**，服务商管理员（role 3）现在也能上传
- 抽出公共组件 `web/src/components/UserAvatar.vue`，平台运营端与服务商端共用

### 数据库瘦身

- 清理 7 个无任何业务读写的冗余字段：`care_emergency_event.event_type/handled_by/handled_at`、`care_notification.channel/is_read`、`care_provider.license_url`、`care_service_category.sort_order`
- 本机库 `ALTER`、`design-docs/database-schema.sql`、对应实体类字段三处同步；顺带修掉初始化脚本里 `care_user` 列数与 INSERT 值数不一致的问题

## 最近更新（2026-09-30）

### 社区体系与服务覆盖

- **平台运营新增「社区管理」**：维护服务小区（增删改查，被用户引用的社区不可删除）；用户可在小程序自助添加缺失的小区（同名幂等返回已有社区）
- **服务商工作台新增「可服务社区」**：勾选本机构可服务的小区（存 `care_provider.service_area`，逗号分隔），平台可代管
- **服务预约按社区优先**：小程序选择所在小区后，覆盖该社区的服务商服务排在最前（仍展示其他服务）；无任何服务商覆盖时显示「你所在社区暂无服务内容，请等待后续扩张」
- 小程序新增**「我的地址」**（老人端，选择/添加小区）；**家属端为「家人地址」**，管理绑定老人的所在社区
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
| MyBatis-Plus         | 3.5.9      | ORM 框架（spring-boot3-starter） |
| MySQL                | 8.0        | 关系型数据库（端口 **3307**） |
| Redis                | 3.2        | 缓存与 Token 存储        |

### 前端

| 技术                           | 版本  | 说明     |
| ---------------------------- | --- | ------ |
| Vue                          | 3.4 | PC 端框架 |
| Vite                         | 5.0 | 构建工具   |
| Element Plus                 | 2.5 | UI 组件库 |
| ECharts                        | 6.1  | 看板图表      |

### 智能助手（Python）

| 技术                          | 版本    | 说明                                  |
| --------------------------- | ----- | ----------------------------------- |
| Python                      | 3.11+ | 运行环境                                |
| FastAPI                     | 0.162 | HTTP 服务（9010），`/agent/**`           |
| Uvicorn                     | 0.54  | ASGI 服务器                            |
| LangGraph                   | 1.2   | 状态图 / `interrupt` 人工确认              |
| langgraph-supervisor        | 0.0.31 | Supervisor 多 Agent 编排               |
| langchain-core              | 1.7   | 工具定义与消息模型                           |
| langgraph-checkpoint-sqlite | 2.x   | 会话存档（`data/checkpoints.sqlite`）      |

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
│   ├── start-middleware.bat         # 只启动 Redis + Nacos（推荐，后端交给 IDEA）
│   ├── stop-middleware.bat          # 停止 Redis + Nacos
│   ├── start-all.bat / stop-all.bat # 命令行一键启停全部（与 IDEA 同时开会抢端口，二选一）
│   └── update-ip.cjs                # 电脑换网络后同步小程序默认服务器 IP
├── elder_agent/                     # 智能助手（Python + LangGraph，9010，独立于 Java 微服务）
│   ├── agent_service.py             # FastAPI 入口：/agent/chat · approve · voice · history · reset
│   ├── care_agent.py                # Supervisor 多 Agent、工具定义、表格格式化与兜底
│   ├── backend.py                   # 网关业务接口客户端（原样转发 token，不直连数据库）
│   ├── harness_order_table.py       # 回归：订单表格与取消定位（28 项，不需要模型）
│   ├── harness_service_table.py     # 回归：服务表格完整性（33 项）
│   ├── harness_final_text.py        # 回归：本轮答复不串轮（19 项）
│   ├── data/                        # 会话存档 checkpoints.sqlite（git 忽略）
│   ├── .model_config.example.json   # 模型配置模板（复制为 .model_config.json 填 api_key）
│   ├── requirements.txt             # Python 依赖
│   └── start-agent.bat              # 启动脚本（9010）
├── web/                             # PC 管理后台（Vue3 + Vite + Element Plus）
│   └── src/
│       ├── views/                   # 页面：运营看板、用户/服务商/服务审核（含照片查看）、工单管理、
│       │                            #   社区管理、可服务社区、服务管理（多图上传）、我的工单、
│       │                            #   评价、公告、排班、设置等
│       ├── layouts/                 # 布局（AdminLayout / ProviderLayout，用户区在顶栏右上角）
│       ├── components/              # 公共组件（ChartBox 图表容器、UserAvatar 头像上传）
│       ├── router/                  # 路由配置（按角色分为 /admin/* 与 /provider/*）
│       ├── api.js                   # 接口封装（统一带 token、错误提示、图片上传）
│       └── auth.js                  # 登录态读写
├── mobile/                          # 微信小程序（Skyline + glass-easel）
│   ├── pages/                       # 首页（天气/头像/小区切换）、服务列表/详情/预约、我的订单/订单详情、
│   │                                #   评价、健康档案、亲属绑定、家属首页/家属健康、社区公告列表/详情、
│   │                                #   我的地址（家属端=家人地址）、SOS 紧急求助、紧急联系人、
│   │                                #   发布需求、我的、登录
│   ├── components/                  # navigation-bar（自定义导航栏，纯像素状态栏适配）/ tab-bar（底部 tab）
│   │                                #   / tab-pages/*（由 scripts/gen-tab-panes.cjs 从 pages/* 生成的 pane 组件，
│   │                                #   供容器页 swiper 与 SOS 覆盖层复用，勿手改）
│   ├── images/                      # 图标与默认头像；images/tab/ 为底栏图标（*_z.png 为选中态）
│   ├── utils/
│   │   ├── api.js                   # 请求封装（返回 { code, data }；动态服务器 IP + 自动重试；FILE_BASE_URL 文件拼接）
│   │   ├── family.js                # 家属视角解析（当前查看哪位老人）
│   │   ├── nav.js                   # 统一跳转入口（防连点锁 + 返回后立刻可点）
│   │   ├── tabs.js                  # 底栏 5 个入口配置 + 统一切页入口 go()（容器内原地切 / 容器外 reLaunch）
│   │   ├── tab-pane.js              # 把 Page 适配为 Component（embedded 时驱动 __paneShow/__paneHide）
│   │   ├── weather.js               # 实时天气（定位 → Open-Meteo + BigDataCloud 逆地理）
│   │   └── safe-area.js             # 状态栏/底部安全区高度（真机 Skyline env() 不可靠的 JS 替代）
│   ├── app.json                     # 全局配置（Skyline 渲染、viewportFit cover、页面注册）
│   └── app.wxss                     # 全局样式（主题变量：--color-bg #F6F7F8 等）
├── upload/                          # 运行时上传文件（avatar/service 按内容分 yyyy/MM 目录，git 忽略）
├── design-docs/                     # 设计文档（数据库设计、建表脚本、微服务架构说明）
├── design-pc-prototype/             # PC 端原型稿
├── design-mobile-prototype/         # 小程序端原型稿
└── README.md
```

## 功能模块

### 微信小程序（老人 / 家属）

- **登录与注册**：验证码登录 / 密码登录 / 注册，忘记密码凭短信验证码重置；老人为 role 1、家属为 role 2；登录页底部可手动修改服务器地址
- **首页**：定位实时天气（温度 + 城市名，失败可点击重试）、问候语与日期、用户头像、当前小区（点击切换）、服务分类快捷入口、最近 2 条社区公告（上滑看更多）、下拉刷新；顶部 5 宫格快捷导航为「我的社区 / 呼叫社区 / 亲属绑定 / 发布需求 / 健康档案」（呼叫社区直接拨打当前社区服务商电话；亲属绑定老人端进入绑定页、家属端仅提示仅对老人账号开放），老人端左上角另含「呼叫」图标（SOS）
- **服务预约**：按分类浏览上架服务（卡片显示服务商、价格、真实销量与服务照片封面）；覆盖本小区的服务商排在最前，无覆盖时提示等待扩张 → 服务详情（照片轮播、简介、服务商信息、本服务项的评价列表与平均分）→ 选择日期时间下单
- **我的订单**：按状态分组（全部 / 待服务 / 进行中 / 待评价 / 已完成 / 已取消），按下单时间倒序，支持下拉刷新；待评价订单可直接去评价，已完成订单可再次预约
- **服务评价**：星级 + 快捷标签 + 文字评价，写入数据库并把工单推进到已完成；订单详情展示本单「我的评价」
- **健康档案**：记录血压/血糖/心率/体温等指标，年龄性别可由身份证号自动推算；家属可代看绑定老人的档案
- **亲属绑定**：老人绑定家属（姓名/身份证/关系/验证码/密码），家属账号可查看绑定老人的档案与订单并代为预约
- **我的地址**（老人端）：选择/添加社区并填写详细门牌（保存到 `care_user.address`）；预约服务时自动带出「小区 + 门牌」并写入工单，下单成功后回写档案
- **紧急联系人**（仅老人端）：输入手机号即可绑定（无需对方注册），支持修改/删除/一键拨号
- **紧急求助（SOS，仅老人端显示）**：从首页左上角「呼叫」图标（或「我的 → 紧急联系人」）进入独立页；进入即自动上报紧急事件（带定位），主操作为绿色「呼叫社区」按钮（直接拨打数据库中的社区服务商电话），下方列出已绑定紧急联系人、点整行即可拨号，未添加时一键跳去添加；家属端底栏中间的「呼叫」按钮点一下直接拨社区电话
- **发布需求**：提交个性化服务需求，供平台与社区参考
- **社区公告**：列表页展示全部已发布公告，支持类型标签（通知/活动/提醒）、下拉刷新与详情页
- **智能助手**（底栏中间凸起的机器人按钮进入）：一句话查可预约服务、查订单、查档案地址；预约与取消会先弹**待确认卡片**（先不下单 / 改时间 / 确认下单），确认前不落库、不产生费用；答复中的服务与订单清单渲染成表格；支持按住说话（上滑取消）与「···」清屏重开会话。仅老人账号可用（家属端该位置是「呼叫」）
- **我的**：头像上传（拍照/相册）、我的地址/家人地址、服务器地址设置；家属端自动隐藏 SOS 与紧急联系人入口，顶部显示「正在查看 XX 的档案与订单」横幅
- **底部 tab 与返回**：首页 / 订单 / 助手 / 健康 / 我的 五个入口（自定义底栏，中间机器人/呼叫凸出栏沿），swiper 横向切页；在订单、健康、我的这三个 tab 触发系统返回（安卓返回键 / 侧滑手势）先回到首页 tab，再返回才退出小程序（容器页用不可见 `page-container` 作返回守卫；鸿蒙 OS 不支持该拦截）

### PC 平台运营端

- **运营看板**：注册老人数、今日工单、待审核服务商、平均评分等真实数据；ECharts 图表（订单趋势双轴、工单状态环、服务商 TOP5、评分分布，支持近 7 天 / 近 6 个月切换）；待办可点击跳转（待分配工单 / 待审核服务商 / 待上架服务 / 待审核公告 / 差评跟进）
- **用户管理**：用户列表与角色、社区归属与详细地址维护（取消角色下拉筛选，仅保留搜索 + 底部分页）
- **服务商管理**（服务管理菜单下）：账号信息（`/user/list?role=3`）与机构信息（`/provider/list`）按 `providerId` 合并展示（统一取消下拉筛选，仅保留翻页）
- **服务商审核**：入驻资质审核（通过 / 拒绝 / 要求补充材料）
- **社区管理**：维护服务小区（搜索/新增/编辑/删除，显示归属用户数）
- **服务上架审核**：审核服务商提交或调价后的服务（通过后方对小程序用户可见，并同步更新定价）；可查看服务照片（缩略图 + 点击大图轮播）
- **服务项目管理**：服务分类与服务项维护
- **工单管理**：小程序下单后工单先进入此处；支持按状态筛选、**分配/改派服务商**、删除已完结或已取消的工单；列表展示下单时间、派单时间与服务商（未派单会标注意向服务商）
- **质量监管 / 评价管理 / 人员调度 / 系统设置**
- **公告管理**：平台公告与审核（全部/待审核/已发布/已拒绝）；发布与编辑共用同一弹窗，**已发布公告可编辑**（标题/类型/内容/封面，保存后立即在小程序生效；发布人、发布时间、状态不变；待审核/已拒绝不可编辑）；支持查看、通过/拒绝、删除、封面上传（`PUT /notice/announcement/update/{id}`，仅平台运营）
- 布局：用户头像/姓名/退出登录位于顶栏右上角（消息图标左侧）

### PC 服务商工作台

- **工作台首页**：ECharts 图表（工单趋势、状态分布、服务 TOP5、评分趋势）+ KPI 卡，今日/明日任务、收入统计、待处理工单，可从详情直接跳转工单处理
- **我的工单**：只显示平台**已派单**给本机构的工单；支持给工单指派服务人员（派单）与标记完成；列表含下单时间、派单时间
- **服务管理**：维护本机构服务（新增/编辑/删除，支持上传多张服务照片并标记封面，≤6 张），新增或调价后自动进入平台待审核；已上架服务可**自主下架/重新上架**，待审核与审核拒绝的服务不可上架
- **可服务社区**：勾选本机构覆盖的小区，被勾选的服务在该小区用户的服务预约页优先展示
- **服务人员管理 / 排班**：服务人员信息、岗位与排班
- **我的评价**：本机构服务评价与平均分（走专用接口 `GET /evaluation/mine`，服务端按登录账号反查机构，避免越权也无需前端传 providerId），支持查看详情
- **公告发布**：提交公告后需平台运营审核通过才会在小程序展示
- 布局：用户头像/姓名/退出登录位于顶栏右上角（消息图标左侧）

## 快速开始

### 环境要求

- JDK 17+（本机实测 JDK 22 可正常运行）
- Maven 3.6+
- MySQL 8.0（端口 3307，以 Windows 服务方式运行）
- Redis 3.2（端口 6379）
- Nacos 2.3.2（端口 8848，单机模式）
- Node.js 16+（PC 前端）
- Python 3.11+（智能助手 `elder_agent/`，可选）
- IntelliJ IDEA（推荐，用于一键启动 8 个后端服务）
- 微信开发者工具（移动端）

### 1. 启动中间件（Redis + Nacos）

```bat
:: 双击运行，只启动 Redis + Nacos，不会启动任何 jar
server\start-middleware.bat

:: 停止
server\stop-middleware.bat
```

> Nacos 启动时必须带 `-Dnacos.home=D:\nacos --server.port=8848`。只给 `-Dnacos.standalone=true` 会回退到 `%USERPROFILE%\nacos`（无 conf 目录）并**随机取端口**，容易撞到已占用端口而启动失败。脚本里已处理。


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

**推荐用 IntelliJ IDEA**：`View → Tool Windows → Services` 里 Spring Boot 分组多选后 Run，或直接用复合配置 `All Backend (IDEA)`（配置已放在 `.idea/runConfigurations/`，一次性拉起网关 + 7 个微服务）。

VM 参数统一带 `-Dspring.cloud.nacos.discovery.ip=127.0.0.1`（本机有 WSL / VMware 虚拟网卡时，不钉死会注册到不可达 IP，网关转发直接 503）；`application.yml` 里已有同名兜底配置，所以 IDEA 直跑不手动设变量也可以。

> 下拉里看不到 `All Backend (IDEA)` 时，是 IDEA 没感知到外部新建的配置文件，完全退出重开即可。

命令行方式（备选，注意`start-all.bat` 会连 8 个 jar 一起起，**不要与 IDEA 同时开**，否则抢 8080 / 9001~9007 端口）：

```bat
:: 只启中间件，后端交给 IDEA
server\start-middleware.bat
```

或手动启动（必须显式指定 `--server.port`，防止环境变量劫持端口；user 服务需从项目根目录启动，否则 upload/ 落到模块目录）：

```bash
cd server
mvn clean install
java -jar care-gateway/target/care-gateway-1.0.0-SNAPSHOT.jar --server.port=8080
java -jar care-user-service/target/care-user-service-1.0.0-SNAPSHOT.jar --server.port=9001
# ... 其余服务见下表
```

### 4. 启动 PC 管理后台

```bash
cd web
npm install
npm run dev
```

访问 <http://localhost:5173>

### 5. 启动微信小程序

1. 生成工程配置并填入自己的 AppID（真实 `project.config.json` 含 AppID，不入库，仓库里只有模板）：

   ```bash
   cd mobile
   cp project.config.example.json project.config.json
   ```

   把 `project.config.json` 里的 `"appid": ""` 改成自己的小程序 AppID；没有正式 AppID 时，在开发者工具导入时选「测试号」或把值填成 `touristappid` 即可。

2. 使用微信开发者工具导入 `mobile` 目录。

> **真机调试**：小程序会**自动探测**电脑局域网 IP（当前已保存地址 → 默认值 → localhost 依次尝试），请求失败自动重探测并重试；也可以在登录页底部或「我的 → 服务器地址」手动输入。电脑更换 Wi-Fi 后 IP 变化时，运行 `node server/update-ip.cjs` 一键同步代码里的默认 IP。手机与电脑须在同一 Wi-Fi，且开发版需在手机上「打开调试」跳过 https 域名校验。
>
> 正式发布前需在小程序后台把 `open-meteo.com`、`api.bigdatacloud.net`（天气与逆地理）加入 request 合法域名。

### 6. 启动智能助手（可选，Python）

依赖网关 8080 已就绪 —— Agent 的所有业务读写都经网关转发，网关没起时会答「业务服务暂时不可用」。

```bat
cd elder_agent
pip install -r requirements.txt
copy .model_config.example.json .model_config.json
:: 编辑 .model_config.json，填 api_key / base_url / model
start-agent.bat
```

或直接跑：

```bash
cd elder_agent
python agent_service.py        # 监听 127.0.0.1:9010
```

- 未配 `.model_config.json` 时服务仍能启动，但对话回复会提示「智能助手还没配置好模型密钥」
- **语音识别配 `.model_config.json` 的 `asr` 段**（阿里云一句话识别）：`appkey` + `access_key_id` / `access_key_secret`（**RAM 子账号，不要用主账号 AK**）+ `region`（默认 `cn-shanghai`）。前置条件：控制台开通「智能语音交互」、建项目选普通话 16k 模型拿 AppKey、给 RAM 用户授 `AliyunNLSFullAccess`；缺任一条件 `/agent/voice` 返回 502 并提示「权限不足」
- 识别限制：单次音频 ≤ 60 秒、≤ 2 MB（`ASR_MAX_BYTES` 已按 2 MB 卡）；小程序录的是 16k 单声道 mp3，天然符合
- 不配 `asr` 时可用 `ASR_API_KEY`（可选 `ASR_BASE_URL` / `ASR_MODEL`）退回 OpenAI 兼容的 `/audio/transcriptions`；两者都没配则 `/agent/voice` 返回 501，前端提示「先用打字」
- 识别结果会**去掉句尾标点**（句中逗号、小数点不动），两条识别通道都收口在 `_transcribe()`；全是标点则按「没听清」处理
- 阿里云 Token 有效期 24 小时，服务内已做缓存并在到期前 5 分钟自动换新；Token 中途失效会自动重取重试一次
- 改完任何 `.py` 都要**重启进程**（uvicorn 未开 reload）
- 启动后自检：`curl http://127.0.0.1:9010/agent/health`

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
| elder_agent（智能助手，Python）    | 9010                                     |
| Nacos                        | 8848                                     |
| Redis                        | 6379                                     |
| MySQL                        | 3307                                     |
| PC 前端                        | 5173（Vite dev server）                    |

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

- 头像：`POST /api/user/avatar/upload`（role 1/2/3/9 改自己的，role 9 可代他人改；png/jpg/webp/gif，≤5MB；接口内部已写 `care_user.avatar`）
- 服务照片：`POST /api/user/serviceImage/upload`（role 3/9；仅落盘不入库）
- 数据库一律存**相对路径** `/upload/{avatar|service}/yyyy/MM/uuid.ext`，前端经 `resolveFileUrl`（`FILE_BASE_URL`）拼完整 URL；上线切云存储只改 `FILE_BASE_URL`，数据无需迁移
- 图片读取走 `/api/upload/**` 免 token 白名单（网关路由到 user 服务静态资源映射）

## API 接口

所有 API 通过网关统一入口访问：`http://localhost:8080/api/`

| 模块   | 路径前缀                  | 说明                                                                                                                                                                                                                                                                                       |
| ---- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 用户   | `/api/user`           | 登录（回带 communityId/Name）、注册、验证码、重置密码、亲属绑定、用户管理、`PUT /user/address`（保存详细地址，JSON body）                                                                                                                                                                                                                                            |
| 社区   | `/api/user/community` | `GET /list`、`POST /save`、`PUT /update`、`DELETE /delete/{id}`（role 9，被引用拒删）、`POST /userAdd`（用户自助添加，同名幂等）、`POST /updateCommunity`（更新用户所在社区）                                                                                                                                                |
| 服务商  | `/api/provider`       | 入驻与审核、服务人员管理；`GET/PUT /serviceArea`（可服务社区读写）；`GET /communityContact?userId=` 取该用户所在社区的服务商联系电话（SOS「呼叫社区」用）                                                                                                                                                                                |
| 服务产品 | `/api/service`        | 服务分类、服务项；`GET /providerService/list`（小程序可见的上架服务，含销量、照片、nearby）、`PUT /providerService/toggleStatus/{id}?status=0\|1`（自主上下架）、`PUT /providerService/audit/{id}`（平台审核）                                                                                                                       |
| 订单   | `/api/order`          | `POST /workOrder/createOrder` 下单、`GET /workOrder/list`（平台全部）、`GET /workOrder/listByProvider/{providerId}`（仅已派单）、`POST /workOrder/assignProvider/{orderId}`（平台派单）、`POST /workOrder/dispatch/{orderId}`（服务商指派服务人员）、`POST /workOrder/complete/{orderId}`、`POST /workOrder/cancel/{orderId}` |
| 健康   | `/api/health`         | 健康档案、紧急事件上报；`/emergencyContact/list`、`/save`、`/update`、`/delete` 紧急联系人                                                                                                                                                                                                                   |
| 评价   | `/api/evaluation`     | `GET /listByOrder?orderId=`、`GET /listByProvider?providerId=[&itemId=]`（服务详情必须传 `itemId` 以只显示该服务项评价），联表返回评价人姓名与头像、服务商名、服务名；`GET /mine`（role 3 看本机构评价，服务端按 `X-User-Id` 反查 providerId；`/list` 仅 role 9）                                                                                                                                                               |
| 通知   | `/api/notice`         | 社区公告：`GET /announcement/listPublished`（小程序）、`GET /announcement/listMine`（服务商自己）、`POST /announcement/save`、`PUT /announcement/audit/{id}`                                                                                                                                                 |
| 文件   | `/api/upload`         | 头像与服务照片上传（见上「文件上传」）；`/api/upload/**` 图片直读免 token                                                                                                                                                                                                                                         |
| 智能助手 | `/api/agent`          | `POST /chat`（发一句话，返回 `reply` + 待确认 `draft`）、`POST /approve`（确认/取消草稿并继续执行）、`POST /voice`（录音转文字，需 `ASR_API_KEY`）、`GET /history`（会话历史回显）、`POST /reset`（清屏/新建会话，只删聊天记录不动业务数据）；仅对老人账号（role 1）开放 |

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
  - **不要给 swiper 加瞬间切换的 `hidden`**：`display:none` 恢复后 swiper 会丢掉对 `current` 变化的响应（表现为切页卡住）
- 小程序容器页架构：`pages/main/index` 用 swiper 承载 4 个 pane（首页/订单/健康/我的）；底栏中间的「助手」是**凸出栏沿的机器人圆章**（`pane: false` + `raised: true`），点它 `nav.open` 智能助手二级页；紧急求助页是独立页（首页左上角「呼叫」进入）。`pages/*` 是唯一真源，改完必须 `node scripts/gen-tab-panes.cjs` 重新生成 `components/tab-pages/*`（`--check` 可校验漂移）
- 小程序换主题色要同时扫 `*.wxss`、`*.wxml`（`navigation-bar` 的行内 `background`）、`scripts/gen-tab-panes.cjs` 的 `rootExtra`，只改一类会留下「顶栏与页面底色不一致」的色差
- 回归脚本：`node scripts/harness-tab-agent.cjs`（底栏配置 / 助手与 SOS 分派 / 4 页滑动链 / 凸起圆章静态校验）、`node scripts/harness-home-feed.cjs`（首页公告图与服务封面）、`node scripts/harness-agent-table.cjs`、`node scripts/harness-agent-voice.cjs`、`node scripts/gen-tab-panes.cjs --check`（pane 副本漂移）
- 小程序 `utils/api.js` 的 request 返回统一响应体 `{code, data}`，取列表数据需 `res.data.data`
- 小程序页面跳转统一使用 `utils/nav.js` 的 `nav.open()`，并在页面 `onShow` 首行调用 `nav.reset()`，否则**从二级页返回后立刻点击另一张卡片会失效**（返回转场吞掉点击 + onShow 重建节点）
- PC 表格列宽之和需控制在内容区可用宽度内（1366 屏幕约 1020px）：超出时 Element Plus 不会出现滚动条，而是**右侧列被裁切**；长文本列配 `show-overflow-tooltip`
- MyBatis-Plus 依赖统一用 **`mybatis-plus-spring-boot3-starter`**（自带 mybatis-spring 3.0.4），并显式引入 **`mybatis-plus-jsqlparser`**（3.5.9 起分页必需）；父 pom 只做版本管理，**不要加 exclusion 排除 mybatis-spring**（会把正确版本一起排掉导致编译失败）
- 修改 `care-common` 后必须 `mvn -pl care-common install -DskipTests`（再必要时 `mvn -N install`），否则子模块从本地仓库解析到旧 jar，会表现为莫名其妙的依赖缺失或运行时 403
- 后台服务进程会随终端会话回收，日常开发用 IDEA 的 Services 面板（或 `All Backend (IDEA)` 复合配置）常驻；命令行方式用 `server/start-middleware.bat` 起中间件 + IDEA 起后端，**不要两套同时开**（会同时注册到 Nacos 导致网关轮询，且两边连的可能不是同一个库）
- 智能助手（`elder_agent/`）另有几条硬约定：
  - **改完任何 `.py` 必须重启 9010** —— uvicorn 没开 reload，进程不热加载，很容易「改了像没改」
  - 业务读写一律走 `backend.py` → 网关 8080，Agent **不连数据库、不持写权限**；新增工具不要绕过网关直查库
  - **凡是「从 messages 里倒找答复 / 表格」都必须限定本轮**（`_round_messages` / `_run` 返回的 `fresh`）：下单确认走 `interrupt`，本轮没有汇总消息，倒找全量就会把上一轮回答带出来
  - 表格口径：服务表 4 列（编号/服务名称/价格/服务商）、订单表 4 列（服务/服务日期/状态/金额），**订单表不放订单号**；取消订单靠「服务名 + 服务日期」定位，不要向老人索要订单号
  - `.model_config.json` 存真实 `api_key`，`.gitignore` 已按文件名全库忽略；只提交 `.model_config.example.json`
  - 语音识别依赖 `ASR_API_KEY`（DeepSeek 无 audio 接口，不能代用）；未配置时 `/agent/voice` 返回 501，前端会自动切回打字

## 许可证

本项目为内部项目，未经授权不得外传。
