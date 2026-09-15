# Checklist

## 数据库与种子数据
- [ ] care_user 表存在 admin 账号（phone=admin, role=9, status=1）
- [ ] care_user 表存在 provider 账号（phone=provider, role=3, status=1）
- [ ] care_service_category 表存在 5 个初始服务分类
- [ ] care_system_config 表存在平台名称、客服电话等配置项
- [ ] 14 张数据库表全部创建成功

## PC 端角色分流登录
- [ ] Login.vue 登录表单包含手机号和密码输入
- [ ] 登录调用后端 /api/user/login 接口
- [ ] 登录成功后 auth 信息（token + role）保存到 localStorage
- [ ] role=9 登录后自动跳转 /admin/dashboard
- [ ] role=3 登录后自动跳转 /provider/dashboard
- [ ] 路由守卫拦截未登录用户访问 /admin/** 和 /provider/**
- [ ] 路由守卫角色不匹配时跳转到对应首页

## 后端微服务
- [ ] care-user-service 登录接口返回 token 和用户信息（含 role）
- [ ] care-gateway 路由配置覆盖全部 7 个业务服务
- [ ] 各微服务可通过网关路由独立访问
- [ ] care-common 公共组件（R、PageParam、GlobalExceptionHandler）正常工作

## 老人端功能（小程序）
- [ ] 服务列表页展示分类和服务项
- [ ] 服务预约可创建工单（order-service）
- [ ] 紧急求助可创建紧急事件（health-service）
- [ ] 健康档案可查看历史记录

## 家属端功能（小程序）
- [ ] 家属可绑定老人（care_family_bind）
- [ ] 家属可查看绑定老人的工单记录
- [ ] 家属可查看老人健康数据

## 服务商工作台功能（PC）
- [ ] 服务商可查看待接单工单列表
- [ ] 服务商可接单并更新工单状态
- [ ] 服务商可管理服务人员排班
- [ ] 服务商可查看评价并回复

## 平台管理端功能（PC）
- [ ] 管理员可查看服务商审核列表
- [ ] 管理员可审核服务商（通过/拒绝）
- [ ] 管理员可查看评价与投诉
- [ ] 数据看板展示核心统计指标

## 微服务基础设施
- [ ] Nacos 服务注册中心可用
- [ ] 各微服务注册到 Nacos
- [ ] 网关通过服务名路由（lb://）
- [ ] Redis 可用于 Token 缓存
