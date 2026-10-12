<template>
  <div class="staff-schedule-page">
    <div class="schedule-header">
      <h3 class="section-title">本周排班</h3>
      <el-radio-group v-model="weekRange" size="small">
        <el-radio-button value="last">上周</el-radio-button>
        <el-radio-button value="current">本周</el-radio-button>
        <el-radio-button value="next">下周</el-radio-button>
      </el-radio-group>
    </div>

    <el-card shadow="hover">
      <template #header>
        <div class="card-header">
          <span>人员调度</span>
        </div>
      </template>
      <div class="schedule-calendar">
        <div v-for="day in weekDays" :key="day.label" class="day-header">
          <p class="day-name">{{ day.label }}</p>
          <p class="day-date">{{ day.date }}</p>
        </div>
        <div v-for="(tasks, index) in weekTasks" :key="index" class="day-cell">
          <div v-for="task in tasks" :key="task.id" class="task-tag" :style="taskStyle(task.type)">
            {{ task.name }} {{ task.time }}
          </div>
        </div>
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
// import axios from 'axios'

const weekRange = ref('current')

const weekDays = ref([
  { label: '周一', date: '09-01' },
  { label: '周二', date: '09-02' },
  { label: '周三', date: '09-03' },
  { label: '周四', date: '09-04' },
  { label: '周五', date: '09-05' },
  { label: '周六', date: '09-06' },
  { label: '周日', date: '09-07' }
])

const weekTasks = ref([
  [{ id: 1, name: '助餐配送', time: '08:00', type: 'meal' }, { id: 2, name: '家政清洁', time: '14:00', type: 'clean' }],
  [{ id: 3, name: '助餐配送', time: '08:00', type: 'meal' }, { id: 4, name: '家政清洁', time: '14:00', type: 'clean' }],
  [{ id: 5, name: '助餐配送', time: '08:00', type: 'meal' }, { id: 6, name: '家政清洁', time: '14:00', type: 'clean' }],
  [{ id: 7, name: '助餐配送', time: '08:00', type: 'meal' }, { id: 8, name: '家政清洁', time: '14:00', type: 'clean' }],
  [{ id: 9, name: '助餐配送', time: '08:00', type: 'meal' }, { id: 10, name: '家政清洁', time: '14:00', type: 'clean' }],
  [{ id: 11, name: '助餐配送', time: '08:00', type: 'meal' }, { id: 12, name: '家政清洁', time: '14:00', type: 'clean' }],
  [{ id: 13, name: '助餐配送', time: '08:00', type: 'meal' }, { id: 14, name: '家政清洁', time: '14:00', type: 'clean' }]
])

const taskStyle = (type) => {
  const map = {
    meal: { backgroundColor: '#f0fdfa', color: '#0d9488' },
    clean: { backgroundColor: '#ccfbf1', color: '#0f766e' }
  }
  return map[type]
}

onMounted(() => {
  // TODO: 加载排班数据
  // const res = await axios.get('/api/admin/staff-schedule')
})
</script>

<style scoped>
.schedule-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24px;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
  margin: 0;
}

.card-header {
  font-weight: 600;
}

.schedule-calendar {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 16px;
}

.day-header {
  background-color: #f5f5f4;
  border-radius: 8px;
  padding: 12px;
  text-align: center;
}

.day-name {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}

.day-date {
  font-size: 12px;
  color: var(--care-text-secondary);
  margin: 0;
}

.day-cell {
  border: 1px solid var(--care-border);
  border-radius: 8px;
  padding: 12px;
  min-height: 120px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.task-tag {
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 12px;
}

@media (max-width: 768px) {
  .schedule-calendar {
    grid-template-columns: repeat(3, 1fr);
  }
}

/* 手机端：周历 7 列放不下 → 改为固定列宽横向滑动 */
@media (max-width: 768px) {
  .schedule-calendar {
    grid-template-columns: repeat(7, minmax(120px, 1fr));
    overflow-x: auto;
    padding-bottom: 8px;
  }
}
</style>
