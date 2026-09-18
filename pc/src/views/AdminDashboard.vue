<template>
  <div class="dashboard-page">
    <!-- 顶部统计卡片 -->
    <el-row :gutter="24" class="stat-row">
      <el-col :xs="24" :sm="12" :lg="6" v-for="item in statCards" :key="item.label">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-header">
            <div class="stat-icon" :style="{ backgroundColor: item.iconBg, color: item.iconColor }">
              <el-icon size="20"><component :is="item.icon" /></el-icon>
            </div>
            <span class="stat-trend" :style="{ color: item.trendColor }">{{ item.trend }}</span>
          </div>
          <div class="stat-value">{{ item.value }}</div>
          <div class="stat-label">{{ item.label }}</div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 最近工单与待办事项 -->
    <el-row :gutter="24" class="content-row">
      <el-col :xs="24" :lg="16">
        <el-card shadow="hover">
          <template #header>
            <div class="card-header">
              <span>最近工单</span>
            </div>
          </template>
          <el-table :data="recentWorkorders" stripe style="width: 100%">
            <el-table-column prop="id" label="工单号" />
            <el-table-column prop="service" label="服务" />
            <el-table-column prop="elder" label="老人" />
            <el-table-column prop="status" label="状态">
              <template #default="{ row }">
                <el-tag :type="statusType(row.status)" effect="light" round>
                  {{ row.status }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="time" label="时间" />
          </el-table>
        </el-card>
      </el-col>

      <el-col :xs="24" :lg="8">
        <el-card shadow="hover">
          <template #header>
            <div class="card-header">
              <span>待办事项</span>
            </div>
          </template>
          <ul class="todo-list">
            <li v-for="todo in todoList" :key="todo.id" class="todo-item">
              <span class="todo-dot" :style="{ backgroundColor: todo.color }"></span>
              <div class="todo-body">
                <p class="todo-title">{{ todo.title }}</p>
                <p class="todo-time">{{ todo.time }}</p>
              </div>
            </li>
          </ul>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, markRaw, onMounted } from 'vue'
import { UserFilled, DocumentCopy, User, Star } from '@element-plus/icons-vue'

// Mock 统计数据，后续可替换为 axios 请求
// import axios from 'axios'
// 图标是组件对象，必须 markRaw，否则放进 ref 会产生 "Component that was made a reactive object" 告警
const statCards = ref([
  { label: '注册老人', value: '1,248', trend: '+12%', icon: markRaw(UserFilled), iconBg: '#ccfbf1', iconColor: '#0d9488', trendColor: '#16a34a' },
  { label: '今日工单', value: '86', trend: '+5%', icon: markRaw(DocumentCopy), iconBg: '#e0f2fe', iconColor: '#0891b2', trendColor: '#16a34a' },
  { label: '待审核服务商', value: '7', trend: '-2', icon: markRaw(User), iconBg: '#fef3c7', iconColor: '#d97706', trendColor: '#16a34a' },
  { label: '平均评分', value: '4.8', trend: '+0.1', icon: markRaw(Star), iconBg: '#dcfce7', iconColor: '#16a34a', trendColor: '#16a34a' }
])

const recentWorkorders = ref([
  { id: 'WO-2026090801', service: '助餐服务', elder: '王大爷', status: '待分配', time: '09:30' },
  { id: 'WO-2026090802', service: '家政清洁', elder: '李奶奶', status: '进行中', time: '10:15' },
  { id: 'WO-2026090803', service: '助医陪诊', elder: '张阿姨', status: '已完成', time: '08:50' }
])

const todoList = ref([
  { id: 1, title: '3 条紧急求助未处理', time: '2 分钟前', color: '#dc2626' },
  { id: 2, title: '5 家服务商资质待审核', time: '1 小时前', color: '#d97706' },
  { id: 3, title: '今日 2 条差评需跟进', time: '3 小时前', color: '#0d9488' }
])

const statusType = (status) => {
  const map = { '待分配': 'warning', '进行中': 'primary', '已完成': 'success' }
  return map[status] || 'info'
}

onMounted(() => {
  // TODO: 接入后端接口获取仪表盘数据
  // const res = await axios.get('/api/admin/dashboard')
  // statCards.value = res.data.statCards
  // recentWorkorders.value = res.data.recentWorkorders
})
</script>

<style scoped>
.stat-row {
  margin-bottom: 24px;
}

.stat-card {
  border-radius: 12px;
}

.stat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.stat-icon {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stat-trend {
  font-size: 12px;
  font-weight: 600;
}

.stat-value {
  font-size: 28px;
  font-weight: 700;
  line-height: 1;
  margin-bottom: 8px;
}

.stat-label {
  font-size: 14px;
  color: var(--care-text-secondary);
}

.content-row .el-col {
  margin-bottom: 24px;
}

.card-header {
  font-weight: 600;
}

.todo-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.todo-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--care-border);
}

.todo-item:last-child {
  border-bottom: none;
}

.todo-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-top: 6px;
  flex-shrink: 0;
}

.todo-title {
  font-size: 14px;
  font-weight: 500;
  margin: 0 0 4px;
}

.todo-time {
  font-size: 12px;
  color: var(--care-text-secondary);
  margin: 0;
}
</style>
