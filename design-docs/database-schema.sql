-- 社区智慧养老服务平台 — MySQL 8.0 数据库设计
-- 字符集：utf8mb4，引擎：InnoDB
-- 表前缀：care_

CREATE DATABASE IF NOT EXISTS `care_community` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `care_community`;

-- 1. 社区
CREATE TABLE `care_community` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '社区ID',
  `name` VARCHAR(100) NOT NULL COMMENT '社区名称',
  `district` VARCHAR(100) DEFAULT NULL COMMENT '所属区域/街道',
  `address` VARCHAR(255) DEFAULT NULL COMMENT '社区地址',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_community_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='社区表';

-- 种子数据：社区
INSERT INTO `care_community` (`name`, `district`, `address`) VALUES
('阳光花园社区', '朝阳区', '朝阳区阳光花园小区1号楼'),
('幸福里社区', '海淀区', '海淀区幸福里小区中心广场'),
('和平社区', '西城区', '西城区和平街12号院');

-- 2. 用户与权限
CREATE TABLE `care_user` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '用户ID',
  `phone` VARCHAR(20) NOT NULL COMMENT '手机号（登录账号）',
  `password_hash` VARCHAR(255) NOT NULL COMMENT '登录密码',
  `real_name` VARCHAR(50) DEFAULT NULL COMMENT '真实姓名',
  `avatar` VARCHAR(500) DEFAULT NULL COMMENT '头像URL',
  `id_card` VARCHAR(18) DEFAULT NULL COMMENT '身份证号',
  `gender` TINYINT NOT NULL DEFAULT 0 COMMENT '性别：0未填写 1男 2女',
  `role` TINYINT NOT NULL DEFAULT 1 COMMENT '角色：1老人 2家属 3服务商管理员 4服务人员 9平台管理员',
  `status` TINYINT NOT NULL DEFAULT 1 COMMENT '状态：0禁用 1正常 2待认证',
  `community_id` INT UNSIGNED DEFAULT NULL COMMENT '所属社区ID',
  `provider_id` BIGINT UNSIGNED DEFAULT NULL COMMENT '关联服务商ID（角色3时）',
  `address` VARCHAR(255) DEFAULT NULL COMMENT '详细地址（楼栋单元门牌）',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_user_phone` (`phone`),
  UNIQUE KEY `uk_user_id_card` (`id_card`),
  KEY `idx_user_role_status` (`role`, `status`),
  KEY `idx_user_community` (`community_id`),
  KEY `idx_user_provider` (`provider_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户表';

-- 种子数据：平台管理员 & 服务商管理员
INSERT INTO `care_user` (`phone`, `password_hash`, `real_name`, `role`, `status`) VALUES
  ('admin',    '123456', '平台管理员', 9, 1),
  ('provider', '123456', '乐享养老服务有限公司', 3, 1);

-- 3. 家属绑定关系
CREATE TABLE `care_family_bind` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `elderly_user_id` BIGINT UNSIGNED NOT NULL COMMENT '老人用户ID',
  `family_user_id` BIGINT UNSIGNED NOT NULL COMMENT '家属用户ID',
  `relation` VARCHAR(20) DEFAULT NULL COMMENT '关系：子女、配偶等',
  `is_primary` TINYINT NOT NULL DEFAULT 0 COMMENT '是否主联系人',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_bind` (`elderly_user_id`, `family_user_id`),
  KEY `idx_family_user` (`family_user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='家属绑定关系';

-- 4. 服务商/机构
CREATE TABLE `care_provider` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `org_name` VARCHAR(100) NOT NULL COMMENT '机构名称',
  `org_code` VARCHAR(50) DEFAULT NULL COMMENT '统一社会信用代码',
  `contact_name` VARCHAR(50) DEFAULT NULL COMMENT '联系人',
  `contact_phone` VARCHAR(20) DEFAULT NULL COMMENT '联系电话',
  `address` VARCHAR(255) DEFAULT NULL COMMENT '机构地址',
  `service_area` VARCHAR(255) DEFAULT NULL COMMENT '服务覆盖区域（社区名称，逗号分隔）',
  `status` TINYINT NOT NULL DEFAULT 0 COMMENT '0待审核 1已通过 2已拒绝 3补充材料',
  `audit_remark` VARCHAR(500) DEFAULT NULL COMMENT '审核备注',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_provider_code` (`org_code`),
  KEY `idx_provider_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='服务商表';

-- 5. 服务人员
CREATE TABLE `care_provider_staff` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `provider_id` BIGINT UNSIGNED NOT NULL COMMENT '所属服务商',
  `user_id` BIGINT UNSIGNED DEFAULT NULL COMMENT '关联用户ID',
  `name` VARCHAR(50) DEFAULT NULL COMMENT '姓名',
  `job_title` VARCHAR(50) DEFAULT NULL COMMENT '岗位：护理员、配送员等',
  `work_phone` VARCHAR(20) DEFAULT NULL COMMENT '工作电话',
  `status` TINYINT NOT NULL DEFAULT 1 COMMENT '0离职 1在岗 2休息',
  `community_id` VARCHAR(100) DEFAULT NULL COMMENT '服务社区ID，多个用逗号分隔',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_staff_provider` (`provider_id`),
  KEY `idx_staff_user` (`user_id`),
  KEY `idx_staff_community` (`community_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='服务人员表';

-- 6. 服务分类
CREATE TABLE `care_service_category` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(50) NOT NULL COMMENT '分类名称：助餐、助浴、助医、家政等',
  `icon` VARCHAR(100) DEFAULT NULL COMMENT '图标',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_category_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='服务分类';

-- 7. 平台服务项
CREATE TABLE `care_service_item` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `category_id` INT UNSIGNED NOT NULL COMMENT '分类ID',
  `name` VARCHAR(100) NOT NULL COMMENT '服务名称',
  `description` VARCHAR(500) DEFAULT NULL COMMENT '服务说明',
  `unit` VARCHAR(20) DEFAULT '次' COMMENT '计价单位',
  `status` TINYINT NOT NULL DEFAULT 1 COMMENT '0下架 1上架',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_item_category` (`category_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='平台服务项';

-- 8. 服务商提供的服务及定价
CREATE TABLE `care_provider_service` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `provider_id` BIGINT UNSIGNED NOT NULL,
  `item_id` INT UNSIGNED NOT NULL,
  `price` DECIMAL(10,2) NOT NULL COMMENT '售价',
  `status` TINYINT NOT NULL DEFAULT 1 COMMENT '0下架 1上架',
  `audit_remark` VARCHAR(500) DEFAULT NULL COMMENT '审核备注',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `images` VARCHAR(2000) DEFAULT NULL COMMENT '服务照片相对路径JSON数组，如["/upload/service/2026/09/x.jpg"]',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_provider_item` (`provider_id`, `item_id`),
  KEY `idx_provider_service_item` (`item_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='服务商服务定价';

-- 9. 工单/订单
CREATE TABLE `care_work_order` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_no` VARCHAR(32) NOT NULL COMMENT '工单编号',
  `elderly_user_id` BIGINT UNSIGNED NOT NULL COMMENT '老人用户ID',
  `provider_id` BIGINT UNSIGNED DEFAULT NULL COMMENT '分配服务商',
  `item_id` INT UNSIGNED NOT NULL COMMENT '服务项ID',
  `staff_id` BIGINT UNSIGNED DEFAULT NULL COMMENT '分配服务人员',
  `appointment_date` DATE NOT NULL COMMENT '预约日期',
  `appointment_time` VARCHAR(20) DEFAULT NULL COMMENT '预约时段',
  `address` VARCHAR(255) DEFAULT NULL COMMENT '服务地址',
  `amount` DECIMAL(10,2) DEFAULT NULL COMMENT '订单金额',
  `status` TINYINT NOT NULL DEFAULT 0 COMMENT '0待分配 1待接单 2已接单 3服务中 4待评价 5已完成 6已取消',
  `assigned_at` DATETIME DEFAULT NULL COMMENT '平台派单给服务商的时间（NULL=平台尚未派单，服务商端不可见）',
  `remark` VARCHAR(500) DEFAULT NULL COMMENT '备注',
  `community_id` INT UNSIGNED DEFAULT NULL COMMENT '社区ID',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_order_no` (`order_no`),
  KEY `idx_order_elderly_created` (`elderly_user_id`, `created_at`),
  KEY `idx_order_provider_status` (`provider_id`, `status`),
  KEY `idx_order_status` (`status`),
  KEY `idx_order_appointment` (`appointment_date`),
  KEY `idx_order_community_status_date` (`community_id`, `status`, `appointment_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='工单/订单表';

-- 10. 工单状态流转日志
CREATE TABLE `care_work_order_log` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` BIGINT UNSIGNED NOT NULL,
  `old_status` TINYINT DEFAULT NULL,
  `new_status` TINYINT NOT NULL,
  `operator_id` BIGINT UNSIGNED DEFAULT NULL COMMENT '操作人',
  `operator_type` TINYINT DEFAULT 1 COMMENT '1平台 2服务商 3老人/家属',
  `note` VARCHAR(500) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_log_order_id` (`order_id`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='工单状态日志';

-- 11. 健康档案
CREATE TABLE `care_health_record` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL COMMENT '老人用户ID',
  `record_date` DATETIME NOT NULL COMMENT '记录日期',
  `height` DECIMAL(5,2) DEFAULT NULL COMMENT '身高cm',
  `weight` DECIMAL(5,2) DEFAULT NULL COMMENT '体重kg',
  `blood_pressure` VARCHAR(20) DEFAULT NULL COMMENT '血压 收缩压/舒张压',
  `blood_sugar` DECIMAL(4,2) DEFAULT NULL COMMENT '血糖',
  `heart_rate` INT DEFAULT NULL COMMENT '心率',
  `notes` VARCHAR(500) DEFAULT NULL COMMENT '备注',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_health_user_date` (`user_id`, `record_date`),
  KEY `idx_health_date` (`record_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='健康档案';

-- 12. 紧急求助事件
CREATE TABLE `care_emergency_event` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL COMMENT '触发用户',
  `location` VARCHAR(255) DEFAULT NULL COMMENT '位置',
  `status` TINYINT NOT NULL DEFAULT 0 COMMENT '0待处理 1处理中 2已处理 3误报',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_emergency_user_time` (`user_id`, `created_at`),
  KEY `idx_emergency_status_time` (`status`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='紧急求助事件';

-- 12.1 紧急联系人（小程序「我的紧急联系人」页：手机号直接绑定，可改可删，SOS 页展示）
CREATE TABLE `care_emergency_contact` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL COMMENT '绑定人（老人）',
  `name` VARCHAR(50) DEFAULT NULL COMMENT '联系人称呼',
  `phone` VARCHAR(20) NOT NULL COMMENT '联系人手机号',
  `relation` VARCHAR(20) DEFAULT NULL COMMENT '与本人关系',
  `sort_order` INT NOT NULL DEFAULT 0 COMMENT '展示顺序',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_emg_contact_user_phone` (`user_id`, `phone`),
  KEY `idx_emg_contact_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='紧急联系人';

-- 13. 评价与投诉
CREATE TABLE `care_evaluation` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` BIGINT UNSIGNED NOT NULL COMMENT '关联工单',
  `from_user_id` BIGINT UNSIGNED NOT NULL COMMENT '评价人',
  `to_provider_id` BIGINT UNSIGNED NOT NULL COMMENT '被评价服务商',
  `rating` TINYINT NOT NULL COMMENT '评分 1-5',
  `content` VARCHAR(500) DEFAULT NULL COMMENT '评价内容',
  `tags` VARCHAR(255) DEFAULT NULL COMMENT '标签：准时、态度好等',
  `reply` VARCHAR(500) DEFAULT NULL COMMENT '商家回复',
  `is_complaint` TINYINT NOT NULL DEFAULT 0 COMMENT '是否投诉',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_eval_order` (`order_id`),
  KEY `idx_eval_provider` (`to_provider_id`),
  KEY `idx_eval_rating` (`rating`),
  KEY `idx_eval_from` (`from_user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='评价与投诉';

-- 14. 通知消息
CREATE TABLE `care_notification` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL COMMENT '接收用户',
  `type` TINYINT NOT NULL DEFAULT 1 COMMENT '1系统 2订单 3紧急 4评价',
  `title` VARCHAR(100) NOT NULL,
  `content` VARCHAR(500) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_notice_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='通知消息';

-- 15. 系统配置
CREATE TABLE `care_system_config` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `config_key` VARCHAR(100) NOT NULL COMMENT '配置键',
  `config_value` VARCHAR(1000) DEFAULT NULL COMMENT '配置值',
  `description` VARCHAR(255) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_config_key` (`config_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='系统配置';

-- 16. 社区公告（平台运营/服务商提交，平台审核通过后小程序展示）
CREATE TABLE `care_announcement` (
  `id` BIGINT NOT NULL AUTO_INCREMENT COMMENT '主键ID',
  `title` VARCHAR(200) NOT NULL COMMENT '公告标题',
  `content` TEXT COMMENT '公告内容',
  `image` VARCHAR(255) DEFAULT NULL COMMENT '公告封面图相对路径，如 /upload/notice/2026/12/x.jpg',
  `type` VARCHAR(20) NOT NULL DEFAULT '通知' COMMENT '公告类型：通知/活动/提醒',
  `publisher_id` BIGINT DEFAULT NULL COMMENT '发布人用户ID',
  `publisher_name` VARCHAR(50) DEFAULT NULL COMMENT '发布人姓名',
  `publisher_role` TINYINT DEFAULT NULL COMMENT '发布人角色：9平台 3服务商',
  `community_id` BIGINT DEFAULT NULL COMMENT '目标社区ID，NULL=全部社区',
  `status` TINYINT NOT NULL DEFAULT 0 COMMENT '0待审核 1已发布 2已拒绝',
  `audit_remark` VARCHAR(200) DEFAULT NULL COMMENT '审核意见',
  `publish_time` DATETIME DEFAULT NULL COMMENT '发布/通过时间',
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '提交时间',
  `update_time` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  KEY `idx_status_publish` (`status`, `publish_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='社区公告';

-- 初始化示例数据
INSERT INTO `care_service_category` (`name`, `icon`) VALUES
('助餐服务', 'utensils'),
('助浴服务', 'droplet'),
('助医陪诊', 'stethoscope'),
('家政清洁', 'sparkles'),
('康复护理', 'heart-pulse'),
('助行服务', 'walking');

INSERT INTO `care_system_config` (`config_key`, `config_value`, `description`) VALUES
('platform_name', '社区智慧养老服务平台', '平台名称'),
('customer_hotline', '400-123-4567', '客服电话'),
('emergency_timeout_seconds', '30', '紧急呼叫超时时间'),
('sms_enabled', '1', '是否启用短信通知');

-- 种子数据：老人用户（带所属社区）
INSERT INTO `care_user` (`phone`, `password_hash`, `real_name`, `id_card`, `role`, `status`, `community_id`) VALUES
('13800000001', '123456', '王大爷', '110105194803150012', 1, 1, 1),
('13800000002', '123456', '李奶奶', '110108195006220034', 1, 1, 1),
('13800000003', '123456', '张大爷', '110102194511100056', 1, 1, 2),
('13800000004', '123456', '赵奶奶', '110105195207180078', 1, 1, 3);

-- 种子数据：家属（绑定老人）
INSERT INTO `care_user` (`phone`, `password_hash`, `real_name`, `role`, `status`, `community_id`) VALUES
('13800000005', '123456', '王小明', 2, 1, 1),
('13800000006', '123456', '张丽', 2, 1, 2);

INSERT INTO `care_family_bind` (`elderly_user_id`, `family_user_id`, `relation`, `is_primary`) VALUES
(3, 5, '子女', 1),
(4, 6, '子女', 1),
(5, 6, '配偶', 0);

-- 种子数据：服务项
INSERT INTO `care_service_item` (`category_id`, `name`, `description`, `unit`, `status`) VALUES
(1, '社区助餐配送', '为社区老人提供营养餐配送服务', '次', 1),
(1, '上门做饭', '专业护理员上门为老人烹饪', '次', 1),
(2, '上门助浴', '协助行动不便老人完成洗浴', '次', 1),
(3, '医院陪诊', '陪同老人就医并协助挂号取药', '次', 1),
(4, '日常家政保洁', '居家清洁、衣物清洗等家政服务', '次', 1),
(5, '康复理疗', '专业康复师上门理疗按摩', '次', 1);

-- 种子数据：服务商（带服务覆盖区域）
INSERT INTO `care_provider` (`org_name`, `org_code`, `contact_name`, `contact_phone`, `address`, `service_area`, `status`, `audit_remark`) VALUES
('乐享养老服务有限公司', '91110105MA01ABC123', '王经理', '010-88880001', '朝阳区阳光花园社区2号楼', '阳光花园社区,幸福里社区', 1, '资质齐全，审核通过'),
('康护家政服务中心', '91110108MA02DEF456', '李经理', '010-88880002', '海淀区幸福里社区3号楼', '幸福里社区,和平社区', 1, '资质齐全，审核通过'),
('夕阳红助医服务社', '91110102MA03GHI789', '张经理', '010-88880003', '西城区和平街10号', '和平社区', 0, NULL);

-- 种子数据：服务人员（带服务社区）
INSERT INTO `care_provider_staff` (`provider_id`, `user_id`, `job_title`, `work_phone`, `status`, `community_id`) VALUES
(1, 2, '护理员', '13900000001', 1, 1),
(1, NULL, '配送员', '13900000002', 1, 1),
(2, NULL, '家政员', '13900000003', 1, 2),
(2, NULL, '护理员', '13900000004', 2, 3),
(3, NULL, '陪诊员', '13900000005', 1, 3);

-- 种子数据：工单（带社区ID）
INSERT INTO `care_work_order` (`order_no`, `elderly_user_id`, `provider_id`, `item_id`, `staff_id`, `appointment_date`, `appointment_time`, `address`, `amount`, `status`, `remark`, `community_id`) VALUES
('WO20260915001', 3, 1, 1, 1, '2026-09-16', '11:00-12:00', '朝阳区阳光花园小区1号楼101', 25.00, 2, '老人糖尿病饮食注意少糖', 1),
('WO20260915002', 4, 1, 3, 2, '2026-09-16', '09:00-10:00', '朝阳区阳光花园小区1号楼102', 80.00, 1, '协助老人洗浴，注意防滑', 1),
('WO20260915003', 5, 2, 5, 3, '2026-09-17', '14:00-16:00', '海淀区幸福里小区中心广场5栋203', 120.00, 0, '日常保洁2小时', 2),
('WO20260914001', 6, 3, 4, 5, '2026-09-15', '08:30-12:00', '西城区和平街12号院2单元401', 150.00, 2, '陪同前往宣武医院心内科复查', 3);

-- 种子数据：工单状态日志
INSERT INTO `care_work_order_log` (`order_id`, `old_status`, `new_status`, `operator_id`, `operator_type`, `note`) VALUES
(1, 0, 1, 1, 1, '平台分配服务商'),
(1, 1, 2, 2, 2, '派单给员工ID:1'),
(2, 0, 1, 1, 1, '平台分配服务商'),
(3, NULL, 0, 3, 3, '老人发布服务需求'),
(4, 0, 1, 1, 1, '平台分配服务商'),
(4, 1, 2, 2, 2, '派单给员工ID:5');

-- 种子数据：健康档案
INSERT INTO `care_health_record` (`user_id`, `record_date`, `height`, `weight`, `blood_pressure`, `blood_sugar`, `heart_rate`, `notes`) VALUES
(3, '2026-09-01', 170.0, 68.5, '135/85', 6.8, 76, '血压略偏高，建议低盐饮食'),
(3, '2026-09-10', 170.0, 67.8, '130/82', 6.5, 72, '血压血糖均有改善，继续保持'),
(4, '2026-09-05', 158.0, 55.0, '125/80', 5.6, 80, '各项指标正常'),
(5, '2026-09-08', 172.0, 70.2, '128/78', 5.9, 68, '健康状态良好'),
(6, '2026-09-12', 160.0, 58.0, '140/90', 7.2, 85, '血压血糖偏高，已建议就医复查');
