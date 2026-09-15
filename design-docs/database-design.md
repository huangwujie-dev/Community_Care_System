# 社区智慧养老服务平台 — 数据库设计

## 1. 设计目标

- 支持老人端/家属端微信小程序、PC 管理端、服务商工作台三端业务。
- 覆盖用户、服务、工单、健康、评价、通知等核心数据。
- 使用 MySQL 8.0，字符集 `utf8mb4`，引擎 `InnoDB`。

## 2. ER 关系图

```mermaid
erDiagram
    care_user ||--o{ care_family_bind : "被家属绑定"
    care_user ||--o{ care_work_order : "下单"
    care_user ||--o{ care_health_record : "拥有"
    care_user ||--o{ care_emergency_event : "触发"
    care_user ||--o{ care_notification : "接收"
    care_provider ||--o{ care_provider_staff : "雇佣"
    care_provider ||--o{ care_provider_service : "提供服务"
    care_provider ||--o{ care_work_order : "承接工单"
    care_service_category ||--o{ care_service_item : "包含"
    care_service_item ||--o{ care_provider_service : "被定价"
    care_service_item ||--o{ care_work_order : "被预约"
    care_work_order ||--|| care_evaluation : "被评价"
    care_work_order ||--o{ care_work_order_log : "状态流转"
```

## 3. 表清单

| 序号 | 表名 | 说明 | 核心字段 |
| --- | --- | --- | --- |
| 1 | `care_user` | 用户表 | `phone`, `role`, `status`, `real_name` |
| 2 | `care_family_bind` | 家属绑定关系 | `elderly_user_id`, `family_user_id`, `relation` |
| 3 | `care_provider` | 服务商/机构 | `org_name`, `org_code`, `status` |
| 4 | `care_provider_staff` | 服务人员 | `provider_id`, `user_id`, `job_title`, `status` |
| 5 | `care_service_category` | 服务分类 | `name`, `icon`, `sort_order` |
| 6 | `care_service_item` | 平台服务项 | `category_id`, `name`, `unit`, `status` |
| 7 | `care_provider_service` | 服务商定价 | `provider_id`, `item_id`, `price`, `status` |
| 8 | `care_work_order` | 工单/订单 | `order_no`, `elderly_user_id`, `provider_id`, `item_id`, `status` |
| 9 | `care_work_order_log` | 工单状态日志 | `order_id`, `old_status`, `new_status`, `operator_id` |
| 10 | `care_health_record` | 健康档案 | `user_id`, `record_date`, `blood_pressure`, `blood_sugar` |
| 11 | `care_emergency_event` | 紧急求助事件 | `user_id`, `event_type`, `location`, `status` |
| 12 | `care_evaluation` | 评价与投诉 | `order_id`, `to_provider_id`, `rating`, `is_complaint` |
| 13 | `care_notification` | 通知消息 | `user_id`, `type`, `channel`, `is_read` |
| 14 | `care_system_config` | 系统配置 | `config_key`, `config_value` |

## 4. 关键设计说明

### 4.1 角色设计

`care_user.role` 使用单字段区分角色，简化登录与权限入口：

- `1` 老人
- `2` 家属
- `3` 服务商管理员
- `4` 服务人员
- `9` 平台管理员

家属通过 `care_family_bind` 与老人绑定，支持一个老人对应多个家属。

### 4.2 工单状态机

`care_work_order.status`：

```
0 待分配 → 1 待接单 → 2 已接单 → 3 服务中 → 4 待评价 → 5 已完成
            ↘ 6 已取消
```

每次状态变更写入 `care_work_order_log`，便于监管与审计。

### 4.3 服务定价

`care_service_item` 维护平台统一的服务项；
`care_provider_service` 维护各服务商对服务项的售价与上下架状态，实现“平台统一、服务商自治”。

### 4.4 评价与投诉

`care_evaluation` 同时承载评价与投诉，通过 `is_complaint` 区分。平台管理员可在 PC 端进行质量监管与整改跟进。

### 4.5 紧急事件

`care_emergency_event` 记录一键呼叫、跌倒检测等事件，支持位置、处理人、处理时间，便于平台应急响应。

## 5. 文件位置

- SQL 建表脚本：`design-docs/database-schema.sql`
