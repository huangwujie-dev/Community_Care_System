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
        <div class="card-header">
          <span>评价明细</span>
          <span class="hint">点击任意一行可查看完整评价内容</span>
        </div>
      </template>
      <el-alert
        v-if="errorMsg"
        :title="errorMsg"
        type="error"
        show-icon
        :closable="false"
        class="err-alert"
      />
      <el-table
        v-loading="loading"
        :data="evaluations"
        stripe
        class="eval-table"
        @row-click="openDetail"
      >
        <el-table-column label="评价用户" width="130">
          <template #default="{ row }">
            <div class="user-cell">
              <el-avatar :size="26" :src="row.avatar">{{ (row.name || '匿').slice(0, 1) }}</el-avatar>
              <span class="user-name">{{ row.name }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="评分" width="132" align="center">
          <template #default="{ row }">
            <el-icon v-for="n in 5" :key="n" :size="15" :color="n <= row.score ? '#d97706' : '#e7e5e4'">
              <StarFilled />
            </el-icon>
          </template>
        </el-table-column>
        <el-table-column label="服务项目" min-width="130">
          <template #default="{ row }">{{ row.serviceName || '-' }}</template>
        </el-table-column>
        <el-table-column label="评价内容" min-width="260" show-overflow-tooltip>
          <template #default="{ row }">
            <span v-if="row.content">{{ row.content }}</span>
            <span v-else class="muted">{{ row.tags.length ? '仅打了标签，未填写文字' : '未填写评价内容' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="服务标签" min-width="170">
          <template #default="{ row }">
            <template v-if="row.tags.length">
              <el-tag v-for="t in row.tags" :key="t" size="small" effect="light" round class="tag-chip">{{ t }}</el-tag>
            </template>
            <span v-else class="muted">-</span>
          </template>
        </el-table-column>
        <el-table-column prop="time" label="评价时间" width="150" align="center" />
        <el-table-column label="操作" width="80" align="center" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click.stop="openDetail(row)">详情</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!loading && !evaluations.length" description="暂无评价数据" />
    </el-card>

    <!-- 评价详情：表格列宽有限，长评论在这里完整展示 -->
    <el-dialog v-model="detailVisible" title="评价详情" width="520px">
      <div v-if="detail" class="detail-body">
        <div class="detail-user">
          <el-avatar :size="40" :src="detail.avatar">{{ (detail.name || '匿').slice(0, 1) }}</el-avatar>
          <div class="detail-user-meta">
            <p class="detail-name">{{ detail.name }}</p>
            <p class="detail-sub">{{ detail.serviceName || '-' }} · {{ detail.time }}</p>
          </div>
          <div class="detail-stars">
            <el-icon v-for="n in 5" :key="n" :size="16" :color="n <= detail.score ? '#d97706' : '#e7e5e4'">
              <StarFilled />
            </el-icon>
          </div>
        </div>

        <div class="detail-block">
          <p class="detail-label">评价内容</p>
          <p class="detail-content">{{ detail.content || '该用户未填写文字评价' }}</p>
        </div>

        <div class="detail-block">
          <p class="detail-label">服务标签</p>
          <div>
            <el-tag v-for="t in detail.tags" :key="t" size="small" effect="light" round class="tag-chip">{{ t }}</el-tag>
            <span v-if="!detail.tags.length" class="muted">-</span>
          </div>
        </div>

        <div class="detail-block">
          <p class="detail-label">关联工单</p>
          <p class="detail-content">{{ detail.orderNo || '-' }}</p>
        </div>

        <div v-if="detail.complaint" class="detail-block">
          <el-tag type="danger" size="small" effect="light" round>该评价已被标记为投诉</el-tag>
        </div>
      </div>
      <template #footer>
        <el-button @click="detailVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { StarFilled, Refresh } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { getMyEvaluations, FILE_BASE } from '../api'

const loading = ref(false)
const evaluations = ref([])
const errorMsg = ref('')
const detail = ref(null)
const detailVisible = ref(false)

const overview = computed(() => {
  const list = evaluations.value
  const empty = () => [5, 4, 3, 2, 1].map(s => ({
    star: s, percent: 0, count: 0,
    color: s >= 4 ? '#16a34a' : s === 3 ? '#d97706' : '#dc2626'
  }))
  if (!list.length) {
    return { score: '--', distribution: empty() }
  }
  const sum = list.reduce((s, e) => s + (e.score || 0), 0)
  const dist = [5, 4, 3, 2, 1].map(s => {
    const count = list.filter(e => e.score === s).length
    return {
      star: s, count,
      percent: Math.round((count / list.length) * 100),
      color: s >= 4 ? '#16a34a' : s === 3 ? '#d97706' : '#dc2626'
    }
  })
  return { score: (sum / list.length).toFixed(1), distribution: dist }
})

/** 后端时间格式 2026-10-24T00:04:17 → 2026-10-24 00:04 */
function fmtTime(v) {
  return v ? String(v).replace('T', ' ').slice(0, 16) : '-'
}

async function loadData() {
  loading.value = true
  errorMsg.value = ''
  try {
    const res = await getMyEvaluations()
    if (res.data.code === 200) {
      evaluations.value = (res.data.data || []).map(e => ({
        id: e.id,
        name: e.fromUserName || (e.fromUserId ? '用户#' + e.fromUserId : '匿名用户'),
        avatar: e.fromUserAvatar ? FILE_BASE + e.fromUserAvatar : '',
        serviceName: e.serviceName || '',
        orderNo: e.orderNo || '',
        time: fmtTime(e.createdAt),
        content: e.content || '',
        tags: e.tags ? String(e.tags).split(/[、,，]/).filter(Boolean) : [],
        score: e.rating || 0,
        complaint: e.isComplaint === 1
      }))
    } else {
      errorMsg.value = res.data.message || '评价加载失败'
      evaluations.value = []
      ElMessage.error(errorMsg.value)
    }
  } catch (err) {
    errorMsg.value = err.response?.data?.message || '评价加载失败，请检查后端服务是否正常'
    evaluations.value = []
    ElMessage.error(errorMsg.value)
  } finally {
    loading.value = false
  }
}

function openDetail(row) {
  detail.value = row
  detailVisible.value = true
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

.hint {
  font-size: 12px;
  font-weight: 400;
  color: var(--care-text-secondary);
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

.score-bar :deep(.el-progress) {
  flex: 1;
  min-width: 0;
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

.err-alert {
  margin-bottom: 12px;
}

.eval-table :deep(.el-table__row) {
  cursor: pointer;
}

.eval-table :deep(.el-table .cell),
.eval-table :deep(.el-table__cell .cell) {
  padding: 0 8px;
}

.user-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.user-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tag-chip {
  margin: 2px 6px 2px 0;
}

.muted {
  color: #b9b4ad;
}

.detail-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.detail-user {
  display: flex;
  align-items: center;
  gap: 12px;
}

.detail-user-meta {
  flex: 1;
  min-width: 0;
}

.detail-name {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.detail-sub {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--care-text-secondary);
}

.detail-block {
  border-top: 1px solid #f2ede7;
  padding-top: 12px;
}

.detail-label {
  margin: 0 0 6px;
  font-size: 13px;
  color: var(--care-text-secondary);
}

.detail-content {
  margin: 0;
  font-size: 14px;
  line-height: 1.7;
  color: #3f3229;
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
