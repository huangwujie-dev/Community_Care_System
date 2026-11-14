<template>
  <div class="evaluation-management-page">
    <el-card shadow="hover">
      <template #header>
        <div class="card-header">
          <span>用户评价</span>
          <div class="header-actions">
            <span class="stat">共 {{ evaluations.length }} 条 · 平均 {{ avgScore || '--' }} 分</span>
            <el-button :icon="Refresh" circle size="small" :loading="loading" @click="loadEvaluations" />
          </div>
        </div>
      </template>
      <el-table v-loading="loading" :data="evaluations" stripe>
        <el-table-column label="评价用户" width="140">
          <template #default="{ row }">
            <div class="user-cell">
              <el-avatar :size="28" class="user-avatar">{{ row.name[0] }}</el-avatar>
              <span>{{ row.name }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="评分" width="150" align="center">
          <template #default="{ row }">
            <el-icon v-for="n in 5" :key="n" :size="15" :color="n <= row.score ? '#d97706' : '#e7e5e4'">
              <StarFilled />
            </el-icon>
          </template>
        </el-table-column>
        <el-table-column label="服务标签" min-width="200">
          <template #default="{ row }">
            <template v-if="row.tags.length">
              <el-tag v-for="t in row.tags" :key="t" size="small" effect="light" round class="tag-chip">{{ t }}</el-tag>
            </template>
            <span v-else class="muted">-</span>
          </template>
        </el-table-column>
        <el-table-column prop="content" label="评价内容" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">{{ row.content || '-' }}</template>
        </el-table-column>
        <el-table-column prop="time" label="评价时间" width="160" align="center" />
      </el-table>
      <el-empty v-if="!loading && !evaluations.length" description="暂无评价数据" />
    </el-card>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { StarFilled, Refresh } from '@element-plus/icons-vue'
import { getEvaluations, getUserList } from '../api'

const loading = ref(false)
const evaluations = ref([])

const avgScore = computed(() => {
  if (!evaluations.value.length) return ''
  const sum = evaluations.value.reduce((s, e) => s + (e.score || 0), 0)
  return (sum / evaluations.value.length).toFixed(1)
})

async function loadEvaluations() {
  loading.value = true
  try {
    // 用户名映射（评价表只存 fromUserId）
    let nameMap = {}
    try {
      const uRes = await getUserList()
      if (uRes.data.code === 200) {
        nameMap = (uRes.data.data || []).reduce((m, u) => { m[u.id] = u.realName || ('用户' + u.id); return m }, {})
      }
    } catch (e) { /* 用户列表失败不阻塞评价展示 */ }
    const res = await getEvaluations()
    if (res.data.code === 200) {
      evaluations.value = (res.data.data || []).map(e => ({
        id: e.id,
        name: nameMap[e.fromUserId] || (e.fromUserId ? '用户#' + e.fromUserId : '匿名'),
        time: e.createdAt ? String(e.createdAt).replace('T', ' ').slice(0, 16) : '-',
        content: e.content || '',
        tags: e.tags ? String(e.tags).split('、').filter(Boolean) : [],
        score: e.rating || 0
      }))
    }
  } catch (e) { /* ignore */ } finally {
    loading.value = false
  }
}

onMounted(loadEvaluations)
</script>

<style scoped>
.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-weight: 600;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  font-weight: 400;
}

.stat {
  font-size: 13px;
  color: var(--care-text-secondary);
}

.user-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.user-avatar {
  background-color: #f5f5f4;
  color: var(--care-text-secondary);
}

.tag-chip {
  margin-right: 6px;
}

.muted {
  color: #bbb;
}
</style>
