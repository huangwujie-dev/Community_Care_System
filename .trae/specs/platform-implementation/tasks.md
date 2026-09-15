# Tasks

- [ ] Task 1: 数据库种子数据完善与验证
  - [ ] SubTask 1.1: 确认 care_user 表种子数据已写入（admin/role=9, provider/role=3）
  - [ ] SubTask 1.2: 确认 care_service_category 初始分类数据存在
  - [ ] SubTask 1.3: 确认 care_system_config 系统配置数据存在

- [ ] Task 2: PC 端角色分流登录验证
  - [ ] SubTask 2.1: 验证登录页 Login.vue 表单校验与 API 调用正常
  - [ ] SubTask 2.2: 验证 role=9 登录后跳转 /admin/dashboard
  - [ ] SubTask 2.3: 验证 role=3 登录后跳转 /provider/dashboard
  - [ ] SubTask 2.4: 验证路由守卫拦截未授权访问

- [ ] Task 3: 后端用户登录接口完善
  - [ ] SubTask 3.1: 确认 UserController PC 登录接口正常工作（/user/login）
  - [ ] SubTask 3.2: 确认登录返回 token + 用户角色信息
  - [ ] SubTask 3.3: 确认密码校验逻辑正确

- [ ] Task 4: 老人端功能完善（微信小程序）
  - [ ] SubTask 4.1: 服务需求发布 — 选择分类、查看定价、提交工单
  - [ ] SubTask 4.2: 紧急求助一键呼叫 — 创建紧急事件、上报位置
  - [ ] SubTask 4.3: 健康档案查看 — 健康指标列表与历史趋势
  - [ ] SubTask 4.4: 服务预约 — 预约日期选择、地址填写、工单创建

- [ ] Task 5: 家属端功能完善（微信小程序）
  - [ ] SubTask 5.1: 家属绑定老人关系（care_family_bind）
  - [ ] SubTask 5.2: 查看老人服务记录（工单列表）
  - [ ] SubTask 5.3: 查看老人健康数据
  - [ ] SubTask 5.4: 查看费用明细

- [ ] Task 6: 服务商工作台功能完善（PC 端）
  - [ ] SubTask 6.1: 工单接收与处理 — 接单、状态流转、工单日志
  - [ ] SubTask 6.2: 服务人员调度 — 排班管理、人员分配
  - [ ] SubTask 6.3: 服务质量反馈 — 评价查看与回复

- [ ] Task 7: 平台管理端功能完善（PC 端）
  - [ ] SubTask 7.1: 服务商入驻审核 — 审核通过/拒绝/补充材料
  - [ ] SubTask 7.2: 质量评价监管 — 评价管理、投诉处理
  - [ ] SubTask 7.3: 数据统计分析 — 数据看板（用户数、工单数、服务商数、评价统计）

- [ ] Task 8: 微服务基础设施补齐
  - [ ] SubTask 8.1: Nacos 服务注册与发现 — 各微服务注册到 Nacos，网关通过服务名路由
  - [ ] SubTask 8.2: Redis 缓存集成 — Token 缓存、热点数据缓存
  - [ ] SubTask 8.3: 网关路由验证 — 确认各 /api/** 路由正确转发到对应微服务

# Task Dependencies
- [Task 2] depends on [Task 1] — 登录需要数据库中有种子账号
- [Task 3] depends on [Task 1] — 后端登录接口需要数据库用户数据
- [Task 4] depends on [Task 3] — 小程序登录依赖后端登录接口
- [Task 5] depends on [Task 4] — 家属端功能依赖老人端基础功能
- [Task 6] depends on [Task 2] — 服务商工作台依赖 PC 登录分流
- [Task 7] depends on [Task 2] — 平台管理端依赖 PC 登录分流
- [Task 8] 可与 [Task 4]-[Task 7] 并行推进
