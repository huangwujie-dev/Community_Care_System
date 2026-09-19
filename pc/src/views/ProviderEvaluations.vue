<template>
  <div class="provider-evaluations-page">
    <el-card shadow="hover">
      <template #header>
        <div class="card-header">
          <span>评价概览</span>
          <el-button :icon="Refresh" circle size="small" :loading="loading" @click="loadData" />
        </div>
      </template>

      <div class="overview">
        <div class="score-total">
          <p class="score-label">综合评分</p>
          <p class="score-value">{{ overview.score }}</p>
          <p class="score-count">共 {{ evaluations.length }} 条评价</p>
        </div>
        <div class="score-bars">
          <div v-for="item in overview.distribution" :key="item.star" class="score-bar">
            <span class="bar-label">{{ item.star }}星</span>
            <el-progress :percentage="item.percent" :color="item.color" :show-text="false" />
            <span class="bar-count">{{ item.count }}条</span>
          </div>
        </div>
      </div>
    </el-card>

    <el-card shadow="hover" class="list-card">
      <template #header>
        <span>评价明细</span>
      </template>
      <el-table v-loading="loading" :data="evaluations" stripe>
        <el-table-column label="评价用户" width="130">
          <template #default="{ row }">{{ row.name }}</template>
        </el-table-column>
        <el-table-column label="评分" width="140" align="center">
          <template #default="{ row }">
            <el-icon v-for="n in 5" :key="n" :size="15" :color="n <= row.score ? '#d97706' : '#e7e5e4'">
              <StarFilled />
            </el-icon>
          </template>
        </el-table-column>
        <el-table-column label="服务标签" min-width="180">
          <template #default="{ row }">
            <template v-if="row.tags.length">
              <el-tag v-for="t in row.tags" :key="t" size="small" effect="light" round class="tag-chip">{{ t }}</el-tag>
            </template>
            <span v-else class="muted">-</span>
          </template>
        </el-table-column>
        <el-table-column prop="content" label="评价内容" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">{{ row.content || '-' }}</template>
        </el-table-column>
        <el-table-column prop="time" label="时间" width="160" align="center" />
      </el-table>
      <el-empty v-if="!loading && !evaluations.length" description="暂无评价数据" />
    </el-card>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { StarFilled, Refresh } from '@element-plus/icons-vue'
import { getEvaluations, getUserList } from '../api'
import { getAuth } from '../auth'

const loading = ref(false)
const evaluations = ref([])

const overview = computed(() => {
  const list = evaluations.value
  if (!list.length) {
    return { score: '--', distribution: [5, 4, 3, 2, 1].map(s => ({ star: s, percent: 0, count: 0, color: s >= 4 ? '#16a34a' : s === 3 ? '#d97706' : '#dc2626' })) }
  }
  const sum = list.reduce((s, e) => s + (e.score || 0), 0)
  const dist = [5, 4, 3, 2, 1].map(s => {
    const count = list.filter(e => e.score === s).length
    return { star: s, count, percent: Math.round((count / list.length) * 100), color: s >= 4 ? '#16a34a' : s === 3 ? '#d97706' : '#dc2626' }
  })
  return { score: (sum / list.length).toFixed(1), distribution: dist }
})

async function loadData() {
  loading.value = true
  try {
    const auth = getAuth() || {}
    let nameMap = {}
    try {
      const uRes = await getUserList()
      if (uRes.data.code === 200) {
        nameMap = (uRes.data.data || []).reduce((m, u) => { m[u.id] = u.realName || ('用户' + u.id); return m }, {})
      }
    } catch (e) { /* ignore */ }
    const res = await getEvaluations()
    if (res.data.code === 200) {
      const mine = (res.data.data || []).filter(e => String(e.toProviderId) === String(auth.providerId))
      evaluations.value = mine.map(e => ({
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

onMounted(loadData)
</script>

<style scoped>
.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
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

.score-count {
  font-size: 12px;
  color: var(--care-text-secondary);
  margin: 6px 0 0;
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

.bar-count {
  font-size: 12px;
  color: var(--care-text-secondary);
  width: 40px;
  text-align: right;
}

.list-card {
  margin-top: 16px;
}

.tag-chip {
  margin-right: 6px;
}

.muted {
  color: #bbb;
}
</style>
