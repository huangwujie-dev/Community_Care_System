<template>
  <div class="workorder-list-page">
    <!-- 状态筛选 -->
    <div class="status-tabs">
      <el-radio-group v-model="activeStatus" @change="handleStatusChange">
        <el-radio-button label="all">全部</el-radio-button>
        <el-radio-button label="pending">待分配</el-radio-button>
        <el-radio-button label="processing">进行中</el-radio-button>
        <el-radio-button label="completed">已完成</el-radio-button>
      </el-radio-group>
    </div>

    <!-- 工单列表 -->
    <el-card shadow="hover">
      <template #header>
        <div class="card-header">
          <span>工单列表</span>
        </div>
      </template>
      <el-table :data="filteredWorkorders" stripe style="width: 100%">
        <el-table-column prop="id" label="工单号" />
        <el-table-column prop="serviceType" label="服务类型" />
        <el-table-column prop="elder" label="老人" />
        <el-table-column prop="provider" label="服务商" />
        <el-table-column prop="status" label="状态">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" effect="light" round>
              {{ statusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120">
          <template #default="{ row }">
            <el-button link type="primary" @click="handleAction(row)">
              {{ actionText(row.status) }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
// import axios from 'axios'

const activeStatus = ref('all')

const workorders = ref([
  { id: 'WO-2026090801', serviceType: '助餐服务', elder: '王建国', provider: '安心助餐', status: 'pending' },
  { id: 'WO-2026090802', serviceType: '家政清洁', elder: '李秀兰', provider: '康乐家政', status: 'processing' },
  { id: 'WO-2026090803', serviceType: '助医陪诊', elder: '张德顺', provider: '孝心陪诊', status: 'completed' }
])

const filteredWorkorders = computed(() => {
  if (activeStatus.value === 'all') return workorders.value
  return workorders.value.filter(item => item.status === activeStatus.value)
})

const statusType = (status) => {
  const map = { pending: 'warning', processing: 'primary', completed: 'success' }
  return map[status]
}

const statusText = (status) => {
  const map = { pending: '待分配', processing: '进行中', completed: '已完成' }
  return map[status]
}

const actionText = (status) => {
  const map = { pending: '分配', processing: '跟踪', completed: '回访' }
  return map[status]
}

const handleStatusChange = () => {
  // TODO: 根据状态筛选请求后端数据
  // const res = await axios.get('/api/admin/workorders', { params: { status: activeStatus.value } })
}

const handleAction = (row) => {
  // TODO: 根据状态执行分配/跟踪/回访
  console.log('操作工单', row)
}

onMounted(() => {
  // TODO: 加载工单列表
  // const res = await axios.get('/api/admin/workorders')
})
</script>

<style scoped>
.status-tabs {
  margin-bottom: 24px;
}

.card-header {
  font-weight: 600;
}
</style>
