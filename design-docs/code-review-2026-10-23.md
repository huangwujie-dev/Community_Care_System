# 代码质量审查报告

> 审查日期：2026-10-23 ｜ 范围：`server/`（18 个 Controller / 119 个端点）、`pc/src`、`mobile`
> 方式：静态分析 + 分层抽样（服务未启动，未做运行时验证；文末附复现命令）
> 规模：后端 Java 111 文件 / ≈3.5k 行，PC 6.5k 行，小程序 15.4k 行

## 结论先行

**工程化底子明显好于一般毕设**：统一响应体、网关身份注入与防伪造、BCrypt + 明文迁移、验证码限流、上传类型三级兜底、异常兜底——这些通常不会出现在课程项目里。

**但授权模型是"逐点打补丁"式的**：`@RequireRole` 只在 15 个端点上标注（共 119 个端点），15 个 Controller 一个校验都没有。同一个 Service 里，`toggleOnShelf` 写了完整的角色 + 归属校验，紧挨着的 `saveOrUpdateRecord` 却什么都没有。**这不是零散的疏忽，而是"默认放行 + 事后补标"这个模型本身的缺陷**——漏标一个就等于新增一个洞。

| 维度 | 评分 | 说明 |
|---|---|---|
| 正确性 | 中 | 业务规则（状态机、审核流、派单可见性）设计扎实，但可被旁路 |
| 可读性 | 良 | 注释质量高、命名清晰；扣分在状态魔法数字与 God class |
| 架构 | 良 | 分层清晰、网关统一入口；扣分在通用 CRUD 暴露过宽 |
| 安全 | **不合格** | 越权（IDOR）成体系，见下 |
| 性能 | 中 | 零分页，数据量上来后线性劣化 |

---

## Critical（必修，否则不能对外）

### C1. 授权默认放行：119 个端点只有 15 个受控

```
Controller 18 个 / 端点 119 个 / @RequireRole 15 处 / 有校验的 Controller 仅 3 个
```

无任何角色校验的 15 个 Controller：`Evaluation / EmergencyContact / EmergencyEvent / HealthRecord / Announcement / Notification / SystemConfig / WorkOrderLog / ProviderStaff / ProviderService / ServiceCategory / ServiceItem / Community / FamilyBind / File`

根因在 `care-common/security/RoleGuardInterceptor.java:26`：

```java
RequireRole anno = ((HandlerMethod) handler).getMethodAnnotation(RequireRole.class);
if (anno == null) {
    return true; // 未声明角色的接口不做限制
}
```

白名单式拦截 = **漏标即放行**。举证三个最直接的：

| 端点 | 后果 |
|---|---|
| `PUT /service/providerService/audit/{id}?status=1`（`ProviderServiceController.java:61`） | 任何登录用户（含小程序老人 token）可把任意服务审核通过并上架，**平台审核完全失效** |
| `POST /order/workOrder/complete/{orderId}`（`WorkOrderController.java:146`，注意周边兄弟方法都有注解，只这个漏了） | 任何角色可把任意工单推进到"待评价" |
| `SystemConfigController` 全部 5 个端点 | 任何人可增删改系统配置 |

**修法**（按代价从小到大）：
1. 立刻：给所有非 GET 的写接口补 `@RequireRole`，并在 CI 里加一条断言——新增写接口未标注即构建失败；
2. 正解：`RoleGuardInterceptor` 改为**默认拒绝**，白名单显式声明公开路径（如 `/login`、`/list` 只读接口）；
3. 配套：通用 CRUD 五件套根本不该直接对外暴露（见 M4），去掉后攻击面自然收敛。

### C2. 归属校验缺失：四类核心数据任何人都能读写

对比样板：`ProviderServiceService.java:133-166` 的 `checkOnShelfPermission` 是**正确写法**——角色从网关注入头取、服务商只能操作自己机构的数据、注释里写着"不信任 body"。问题是这套写法只用在了一个方法上。

| 位置 | 缺失 | 影响 |
|---|---|---|
| `HealthRecordController` 全部方法 + `HealthRecordService` 纯 MP 透传 | 无任何归属校验 | `GET /list?userId=任意`、`GET /{id}`、`PUT /update`、`DELETE /{id}` → **健康档案（医疗敏感数据）可任意读改删** |
| `POST /user/familyBind/save`（`FamilyBindController.java:54`） | 直接 `saveOrUpdateRecord`，绕过 `bindRegister` 的验证码校验 | **提权链**：任意登录用户插一条绑定关系绑到任意老人 → 立刻可看该老人的健康档案与订单 |
| `ProviderServiceService.saveOrUpdateRecord:22` / `removeRecordById:41` | 无归属校验（同文件 `toggleOnShelf` 有） | 服务商可改、可删**别家机构**的服务与价格 |
| `DELETE /evaluation/{id}`（`EvaluationController.java:78`） | 无条件删除 | 差评可被对家或服务商删掉 |

### C3. 订单金额与归属由客户端决定

`WorkOrderService.createOrder:150-157`：

```java
if (record.getProviderId() != null && record.getItemId() != null && record.getAmount() == null) {
    BigDecimal price = this.baseMapper.getPrice(...);
    if (price != null) record.setAmount(price);
}
```

- **只在客户端没传金额时才查价** → 传 `amount: 0.01` 即生效，价格形同虚设。
- `record.getElderlyUserId()` 同样来自请求体，不校验是否等于当前登录用户 → 可替他人下单、伪造订单归属。
- 另有 `POST /order/workOrder/save`（`WorkOrderController.java:45`，无注解）直接 `saveOrUpdate` 整行 → 连 `orderNo`、初始状态、金额全部可自定，绕过 `createOrder` 的所有规则。

**修法**：金额一律后端算（前端传的 amount 直接丢弃）；`elderlyUserId` 取 `X-User-Id`；`/save` 对客户端关闭（内部需要就改成 service 方法）。

---

## High

### H1. 审计日志可伪造
`dispatch/start/complete/cancel` 的操作人来自查询参数 `?operatorId=`（`WorkOrderController.java:73,88,101,135,147`），客户端随便填。工单流转日志因此不能作为追责依据。应改用网关注入的 `X-User-Id`。

### H2. 派单不校验员工归属
`WorkOrderService.dispatch:72` 拿到 `staffId` 直接写入，不校验该员工属于当前服务商 → A 机构可把工单派给 B 机构的员工。

### H3. 质量监管页是假数据
`pc/src/views/QualitySupervision.vue:60-79`：满意度 96.5%、投诉 3 单、已整改 12、三条事件、两家服务商评分全部硬编码，`onMounted` 里只有一个 `// TODO: 获取质量监管数据`。演示时被问"这个数据哪来的"会很难答。

---

## Medium

### M1. 零分页
全后端 grep 不到 `IPage / Page<> / PageHelper`。`EvaluationController.list`、`FamilyBindController.list` 直接 `service.list()` 全表返回。现在数据量小（127 张工单）看不出问题，一旦上千条，列表页会明显变慢且内存占用线性上升。建议：列表端点统一加 `page/size`（MyBatis-Plus 分页插件，改动量不大）。

### M2. 状态魔法数字散落
工单状态 0~6 在 `WorkOrderService` 内 20+ 处硬编码（`setStatus(1)`、`getStatus() != 2`、`status >= 2 && status <= 5`）。更危险的是同名数字在不同表里语义相反：服务上架 `2 = 待审核`，服务商资质 `2 = 拒绝`。建议提 `WorkOrderStatus / ShelfStatus / ProviderAuditStatus` 枚举，`switch` 上类型后不可达分支会编译期暴露。

### M3. God class：`UserService` 452 行
一个类里混了：登录、注册、验证码下发、限流（分钟/小时/IP/失败次数四套计数）、密码策略校验、明文密码迁移、登录响应组装。建议拆 `SmsCodeService`（验证码 + 限流）与 `AuthService`（登录 + 密码），`UserService` 只留用户资料。

### M4. 通用 CRUD 模板重复
16 个 Controller 中 **8 个**是标准五件套（`list / {id} / save / update / delete`，一字不差），Service 层同样三个方法复制 N 份。这份重复不只是"看着烦"——**它正是 C1 的攻击面来源**：每个 Service 的 `saveOrUpdateRecord` 都是无校验的裸写。建议：不对外暴露通用 CRUD，只留业务语义端点（`createOrder`、`audit`、`toggleStatus` 这类），重复和漏洞一起消失。

### M5. 异常处理双轨
已经有 `GlobalExceptionHandler`（`@RestControllerAdvice`），但 Controller 里仍大量手写：

```java
try { ... } catch (RuntimeException e) { return R.error(400, e.getMessage()); }
```

两层兜底同时存在，新代码不知道该跟随哪一套。建议统一抛 `BusinessException`，Controller 不再 catch。

---

## Low / Nit

- **零单元测试**（`src/test` 下 0 个文件）。至少给 `WorkOrderService` 的状态流转（0→1→2→3→4→5，非法跳转拒绝）和 `PasswordCodec` 补测试，这是最容易被改坏的两处。
- HTTP 恒为 200、错误码放 body 里的约定（`RoleGuardInterceptor` 甚至刻意这么做）。前端每处都要判断 `data.code` 而不是 `catch`，容易漏判——已是既定约定，仅供记录。
- `mobile/utils/api.js:5` `DEFAULT_SERVER_IP = '192.168.0.2'` 硬编码（有动态探测兜底，可接受）。
- `pc/src/views/ProviderServices.vue` 669 行（照片上传 + 表单 + 列表 + 状态映射混在一个组件），可拆 `ServiceFormDialog` / `ServicePhotoUploader`。

---

## 做对了的地方（避免只批评）

1. **网关单次 mutate**：`AuthGlobalFilter.applyIdentity` 把"剥离伪造头 + 注入身份头"放在同一次 mutate 内，注释里写明二次 mutate 会让带 body 的请求失效——这个坑很多人踩，且注释解释了原因。
2. **密码**：BCrypt + 历史明文透明迁移，明文分支用 `MessageDigest.isEqual` 做恒定时间比较。
3. **验证码**：不下发前端、`SecureRandom`、5 分钟过期、分钟/小时/IP/失败次数四重限流。
4. **上传**：类型判定三级兜底（后缀 → MIME → 文件头魔数）解决了真机 `wx.uploadFile` 无扩展名的老坑；落盘后 `dest.startsWith(root)` 防路径穿越。
5. **SQL**：手写 `@Select` 全部 `#{}` 参数化，无一处字符串拼接，无注入面。
6. **前端**：无 `v-html` / `innerHTML`，XSS 面很小；无遗留 `console.log`。
7. **tab-pane 生成器**：`scripts/gen-tab-panes.cjs` 从 `pages/*` 生成 `components/tab-pages/*`，单一真源 + `--check` 校验漂移，避免了两套代码不同步。

---

## 建议的修复顺序

| 优先级 | 动作 | 预估 | 收益 |
|---|---|---|---|
| 1 | 拦截器改默认拒绝，或给全部写接口补注解 + CI 断言 | 半天 | 消掉 80% 攻击面（C1） |
| 2 | 订单链路：金额只认后端、`elderlyUserId` 取 header、`/save` 与 `/complete` 收口 | 半天 | 堵住价格篡改与状态机旁路（C3/H1） |
| 3 | 健康档案 / 家属绑定 / 服务定价 / 评价补归属校验 | 1 天 | 照 `checkOnShelfPermission` 抄，模板现成（C2） |
| 4 | 列表端点加分页 + 状态枚举 + 拆分 `UserService` | 1~2 天 | 可维护性（M1/M2/M3） |
| 5 | 质量监管页接真实数据 | 半天 | 演示风险（H3） |

---

## 复现命令（服务启动后）

```bash
# 1) 用老人账号登录，拿 token
curl -s -X POST http://127.0.0.1:8080/api/user/app-login \
  -H "Content-Type: application/json" \
  -d '{"phone":"15766739862","password":"123456"}'

# 2) 越权读：任意 userId 的健康档案（应 403，实际 200 且返回数据）
curl -s "http://127.0.0.1:8080/api/health/healthRecord/list?userId=2" \
  -H "Authorization: Bearer <老人 token>"

# 3) 越权写：把某个待审核服务直接审核通过（应 403，实际 200 并上架）
curl -s -X PUT "http://127.0.0.1:8080/api/service/providerService/audit/1?status=1&remark=" \
  -H "Authorization: Bearer <老人 token>"

# 4) 越权读全表：全部家属绑定关系
curl -s "http://127.0.0.1:8080/api/user/familyBind/list" \
  -H "Authorization: Bearer <老人 token>"
```

> 提醒：第 3 条会真的改数据，验证前先备份 `care_provider_service` 对应行。
