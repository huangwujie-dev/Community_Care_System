<template>
  <div class="provider-dashboard-page">
    <!-- 统计卡片 -->
    <el-row :gutter="24" class="stat-row">
      <el-col :xs="24" :sm="12" :lg="6" v-for="item in statCards" :key="item.label">
        <el-card shadow="hover" class="stat-card">
          <p class="stat-label">{{ item.label }}</p>
          <p class="stat-value" :style="{ color: item.color }">{{ item.value }}</p>
        </el-card>
      </el-col>
    </el-row>

    <!-- 今日任务 -->
    <el-card shadow="hover">
      <template #header>
        <div class="card-header">
          <span>今日任务</span>
        </div>
      </template>
      <el-table :data="todayTasks" stripe style="width: 100%">
        <el-table-column prop="time" label="时间" />
        <el-table-column prop="service" label="服务" />
        <el-table-column prop="elder" label="老人" />
        <el-table-column prop="address" label="地址" />
        <el-table-column prop="status" label="状态">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" effect="light" round>
              {{ statusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
// import axios from 'axios'

const statCards = ref([
  { label: '今日订单', value: '24', color: '#1c1917' },
  { label: '待服务', value: '6', color: '#1c1917' },
  { label: '本月收入', value: '¥18,500', color: '#1c1917' },
  { label: '综合评分', value: '4.8', color: '#16a34a' }
])

const todayTasks = ref([
  { time: '09:00', service: '助餐配送', elder: '王建国', address: '阳光小区 3-101', status: 'waiting' },
  { time: '14:00', service: '家政清洁', elder: '李秀兰', address: '幸福里 5-202', status: 'serving' }
])

const statusType = (status) => {
  const map = { waiting: 'warning', serving: 'primary', completed: 'success' }
  return map[status]
}

const statusText = (status) => {
  const map = { waiting: '待上门', serving: '服务中', completed: '已完成' }
  return map[status]
}

onMounted(() => {
  // TODO: 加载服务商首页数据
  // const res = await axios.get('/api/provider/dashboard')
})
</script>

<style scoped>
.stat-row {
  margin-bottom: 24px;
}

.stat-card {
  border-radius: 12px;
}

.stat-label {
  font-size: 14px;
  color: var(--care-text-secondary);
  margin: 0 0 12px;
}

.stat-value {
  font-size: 28px;
  font-weight: 700;
  margin: 0;
}

.card-header {
  font-weight: 600;
}
</style>
