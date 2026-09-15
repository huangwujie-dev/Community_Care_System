<template>
  <div class="provider-evaluations-page">
    <el-card shadow="hover">
      <template #header>
        <div class="card-header">
          <span>评价概览</span>
        </div>
      </template>
      <div class="overview">
        <div class="score-total">
          <p class="score-label">综合评分</p>
          <p class="score-value">{{ overview.score }}</p>
        </div>
        <div class="score-bars">
          <div v-for="item in overview.distribution" :key="item.star" class="score-bar">
            <span class="bar-label">{{ item.star }}星</span>
            <el-progress :percentage="item.percent" :color="item.color" :show-text="false" />
          </div>
        </div>
      </div>
      <el-divider />
      <div class="latest-review">
        <p class="review-content">{{ overview.latestReview.content }}</p>
        <p class="review-time">{{ overview.latestReview.time }}</p>
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
// import axios from 'axios'

const overview = ref({
  score: 4.8,
  distribution: [
    { star: 5, percent: 80, color: '#16a34a' },
    { star: 4, percent: 15, color: '#16a34a' },
    { star: 3, percent: 5, color: '#d97706' }
  ],
  latestReview: {
    content: '王建国：助餐准时、饭菜可口，非常满意。',
    time: '2026-09-08'
  }
})

onMounted(() => {
  // TODO: 加载服务商评价数据
  // const res = await axios.get('/api/provider/evaluations')
})
</script>

<style scoped>
.card-header {
  font-weight: 600;
}

.overview {
  display: flex;
  align-items: center;
  gap: 40px;
  flex-wrap: wrap;
}

.score-total {
  text-align: center;
  min-width: 120px;
}

.score-label {
  font-size: 14px;
  color: var(--care-text-secondary);
  margin: 0 0 8px;
}

.score-value {
  font-size: 48px;
  font-weight: 700;
  color: #16a34a;
  margin: 0;
}

.score-bars {
  flex: 1;
  min-width: 260px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.score-bar {
  display: flex;
  align-items: center;
  gap: 12px;
}

.bar-label {
  font-size: 14px;
  width: 40px;
}

.latest-review {
  padding-top: 8px;
}

.review-content {
  font-size: 14px;
  margin: 0 0 6px;
}

.review-time {
  font-size: 12px;
  color: var(--care-text-secondary);
  margin: 0;
}
</style>
