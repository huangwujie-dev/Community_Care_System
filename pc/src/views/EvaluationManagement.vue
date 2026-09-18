<template>
  <div class="evaluation-management-page">
    <el-card shadow="hover">
      <template #header>
        <div class="card-header">
          <span>用户评价</span>
        </div>
      </template>
      <div class="evaluation-list">
        <div v-for="evaluation in evaluations" :key="evaluation.id" class="evaluation-item">
          <div class="evaluation-header">
            <div class="user-info">
              <el-avatar :size="32" class="user-avatar">{{ evaluation.name[0] }}</el-avatar>
              <span class="user-name">{{ evaluation.name }}</span>
            </div>
            <span class="evaluation-time">{{ evaluation.time }}</span>
          </div>
          <p class="evaluation-content">{{ evaluation.content }}</p>
          <div class="evaluation-stars">
            <el-icon v-for="n in 5" :key="n" :size="16" :color="n <= evaluation.score ? '#d97706' : '#e7e5e4'">
              <StarFilled />
            </el-icon>
          </div>
        </div>
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { StarFilled } from '@element-plus/icons-vue'
import { getEvaluations } from '../api'

const evaluations = ref([])

async function loadEvaluations() {
  try {
    const res = await getEvaluations()
    if (res.data.code === 200) {
      evaluations.value = (res.data.data || []).map(e => ({
        id: e.id,
        name: e.fromUserId ? ('用户#' + e.fromUserId) : '匿名',
        time: e.createdAt ? String(e.createdAt).replace('T', ' ').slice(0, 16) : '',
        content: e.content || '',
        score: e.rating || 0
      }))
    }
  } catch (e) { /* ignore */ }
}

onMounted(loadEvaluations)
</script>

<style scoped>
.card-header {
  font-weight: 600;
}

.evaluation-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.evaluation-item {
  padding-bottom: 16px;
  border-bottom: 1px solid var(--care-border);
}

.evaluation-item:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.evaluation-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 10px;
}

.user-avatar {
  background-color: #f5f5f4;
  color: var(--care-text-secondary);
}

.user-name {
  font-size: 14px;
  font-weight: 500;
}

.evaluation-time {
  font-size: 12px;
  color: var(--care-text-secondary);
}

.evaluation-content {
  font-size: 14px;
  line-height: 1.6;
  margin: 0 0 8px;
}

.evaluation-stars {
  display: flex;
  gap: 4px;
}
</style>
