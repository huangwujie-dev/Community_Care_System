<template>
  <div class="quality-supervision-page">
    <!-- 核心指标 -->
    <el-row :gutter="24" class="stat-row">
      <el-col :xs="24" :md="8" v-for="item in qualityStats" :key="item.label">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-label">{{ item.label }}</div>
          <div class="stat-value" :style="{ color: item.color }">{{ item.value }}</div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 质量事件与评分 -->
    <el-row :gutter="24">
      <el-col :xs="24" :lg="12">
        <el-card shadow="hover">
          <template #header>
            <div class="card-header">
              <span>质量事件</span>
            </div>
          </template>
          <div class="event-list">
            <div v-for="event in qualityEvents" :key="event.id" class="event-item">
              <span class="event-dot" :style="{ backgroundColor: event.color }"></span>
              <div class="event-body">
                <p class="event-title">{{ event.title }}</p>
                <p class="event-meta">{{ event.time }} · {{ event.handleStatus }}</p>
              </div>
            </div>
          </div>
        </el-card>
      </el-col>
      <el-col :xs="24" :lg="12">
        <el-card shadow="hover">
          <template #header>
            <div class="card-header">
              <span>服务商评分</span>
            </div>
          </template>
          <div class="score-list">
            <div v-for="score in providerScores" :key="score.name" class="score-item">
              <div class="score-info">
                <span>{{ score.name }}</span>
                <span class="score-value" :style="{ color: score.color }">{{ score.score }}</span>
              </div>
              <el-progress :percentage="score.percent" :color="score.color" :show-text="false" />
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
// import axios from 'axios'

const qualityStats = ref([
  { label: '本月服务满意度', value: '96.5%', color: '#16a34a' },
  { label: '投诉工单', value: '3', color: '#d97706' },
  { label: '已整改', value: '12', color: '#0d9488' }
])

const qualityEvents = ref([
  { id: 1, title: '助餐服务出现配送延迟', time: '2026-09-08 11:20', handleStatus: '已通知服务商整改', color: '#dc2626' },
  { id: 2, title: '家政清洁反馈服务态度一般', time: '2026-09-07 16:45', handleStatus: '跟进中', color: '#d97706' },
  { id: 3, title: '助医陪诊服务获好评', time: '2026-09-06 09:10', handleStatus: '已归档', color: '#16a34a' }
])

const providerScores = ref([
  { name: '孝心陪诊', score: 4.9, percent: 98, color: '#16a34a' },
  { name: '安心助餐', score: 4.2, percent: 84, color: '#d97706' }
])

onMounted(() => {
  // TODO: 获取质量监管数据
  // const res = await axios.get('/api/admin/quality')
})
</script>

<style scoped>
.stat-row {
  margin-bottom: 24px;
}

.stat-card {
  border-radius: 12px;
  text-align: center;
}

.stat-label {
  font-size: 14px;
  color: var(--care-text-secondary);
  margin-bottom: 12px;
}

.stat-value {
  font-size: 32px;
  font-weight: 700;
}

.event-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.event-item {
  display: flex;
  gap: 12px;
}

.event-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-top: 6px;
  flex-shrink: 0;
}

.event-title {
  font-size: 14px;
  font-weight: 500;
  margin: 0 0 4px;
}

.event-meta {
  font-size: 12px;
  color: var(--care-text-secondary);
  margin: 0;
}

.score-list {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.score-info {
  display: flex;
  justify-content: space-between;
  font-size: 14px;
  margin-bottom: 6px;
}

.score-value {
  font-weight: 600;
}

.card-header {
  font-weight: 600;
}
</style>
