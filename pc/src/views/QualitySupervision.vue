<template>
  <div class="quality-supervision-page">
    <!-- 核心指标 -->
    <el-row :gutter="24" class="stat-row">
      <el-col :xs="24" :md="8" v-for="item in qualityStats" :key="item.label">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-label">{{ item.label }}</div>
          <div class="stat-value" :class="{ 'is-text': !/^[\d.]+%?$/.test(item.value) }" :style="{ color: item.color }">{{ item.value }}</div>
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
              <span class="card-hint">投诉与低分评价（最近 10 条）</span>
            </div>
          </template>
          <div class="event-list" v-loading="loading">
            <el-empty v-if="!loading && qualityEvents.length === 0" description="暂无质量事件" :image-size="72" />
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
              <span class="card-hint">按已收到的评价平均分排序</span>
            </div>
          </template>
          <div class="score-list" v-loading="loading">
            <el-empty v-if="!loading && providerScores.length === 0" description="暂无服务商评分" :image-size="72" />
            <div v-for="score in providerScores" :key="score.name" class="score-item">
              <div class="score-info">
                <span>{{ score.name }}</span>
                <span class="score-value" :style="{ color: score.color }">
                  {{ score.score }}<span class="score-count">（{{ score.count }} 条）</span>
                </span>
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
import { ElMessage } from 'element-plus'
import { getEvaluations, getProviderList } from '../api'

/** 绿色（好） / 橙色（一般） / 红色（差） */
const COLOR_GOOD = '#16a34a'
const COLOR_WARN = '#d97706'
const COLOR_BAD = '#dc2626'

const loading = ref(false)
const qualityStats = ref([
  { label: '本月服务满意度', value: '—', color: COLOR_GOOD },
  { label: '本月投诉', value: '—', color: COLOR_WARN },
  { label: '本月评价数', value: '—', color: '#0d9488' }
])
const qualityEvents = ref([])
const providerScores = ref([])

/**
 * 统一取列表数据。
 *
 * 后端约定：列表接口不传 pageNum/pageSize 时返回数组，传了返回 { records, total, ... }。
 * 响应拦截器原样透传，所以业务数据在 res.data.data 这一层（res.data 是整个 { code, message, data }）。
 */
function pickList(res) {
  const body = res && res.data
  if (!body || body.code !== 200) return []
  const data = body.data
  if (Array.isArray(data)) return data
  if (data && Array.isArray(data.records)) return data.records
  return []
}

/** 是否本月 */
function isThisMonth(value) {
  if (!value) return false
  const d = new Date(String(value).replace(' ', 'T'))
  if (Number.isNaN(d.getTime())) return false
  const now = new Date()
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
}

/** 时间显示：yyyy-MM-dd HH:mm */
function formatTime(value) {
  if (!value) return ''
  const d = new Date(String(value).replace(' ', 'T'))
  if (Number.isNaN(d.getTime())) return String(value)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** 按平均分取颜色 */
function scoreColor(score) {
  if (score >= 4.5) return COLOR_GOOD
  if (score >= 3.5) return COLOR_WARN
  return COLOR_BAD
}

/**
 * 全部指标都由真实数据算出来：
 * · 满意度 = 本月评分的平均值 / 5
 * · 投诉   = 本月 isComplaint=1 的评价数
 * · 事件   = 最近的低分（≤3）或投诉评价
 * · 评分   = 按服务商聚合（toProviderId）的平均分
 */
async function loadQualityData() {
  loading.value = true
  try {
    // 用 allSettled：评价服务或服务商服务任一不可用时，另一块数据仍能正常展示
    const [evalRes, providerRes] = await Promise.allSettled([getEvaluations(), getProviderList()])
    const evalOk = evalRes.status === 'fulfilled'
    const providerOk = providerRes.status === 'fulfilled'
    const evaluations = evalOk ? pickList(evalRes.value) : []
    const providers = providerOk ? pickList(providerRes.value) : []

    // 服务商 ID → 机构名
    const providerNameMap = new Map(providers.map((p) => [String(p.id), p.orgName || `服务商${p.id}`]))

    // 1. 本月指标（依赖评价数据，取不到时明确标注失败，不伪装成"暂无评价"）
    if (!evalOk) {
      qualityStats.value = [
        { label: '本月服务满意度', value: '加载失败', color: COLOR_BAD },
        { label: '本月投诉', value: '加载失败', color: COLOR_BAD },
        { label: '本月评价数', value: '加载失败', color: COLOR_BAD }
      ]
    } else {
      const thisMonth = evaluations.filter((e) => isThisMonth(e.createdAt))
      const rated = thisMonth.filter((e) => e.rating != null)
      const avgRating = rated.length
        ? rated.reduce((sum, e) => sum + Number(e.rating), 0) / rated.length
        : 0
      const complaints = thisMonth.filter((e) => e.isComplaint === 1).length
      const satisfaction = rated.length ? (avgRating / 5) * 100 : 0

      qualityStats.value = [
        {
          label: '本月服务满意度',
          value: rated.length ? `${satisfaction.toFixed(1)}%` : '暂无评价',
          color: !rated.length ? 'var(--care-text-secondary)'
            : (satisfaction >= 90 ? COLOR_GOOD : satisfaction >= 75 ? COLOR_WARN : COLOR_BAD)
        },
        { label: '本月投诉', value: `${complaints}`, color: complaints > 0 ? COLOR_WARN : COLOR_GOOD },
        { label: '本月评价数', value: `${thisMonth.length}`, color: '#0d9488' }
      ]
    }

    // 2. 质量事件：投诉优先，其次低分，最近 10 条
    qualityEvents.value = evaluations
      .filter((e) => e.isComplaint === 1 || (e.rating != null && Number(e.rating) <= 3))
      .sort((a, b) => new Date(String(b.createdAt).replace(' ', 'T')) - new Date(String(a.createdAt).replace(' ', 'T')))
      .slice(0, 10)
      .map((e) => {
        const isComplaint = e.isComplaint === 1
        const providerName = providerNameMap.get(String(e.toProviderId)) || '未知服务商'
        const text = e.content ? String(e.content).slice(0, 28) : '未填写内容'
        return {
          id: e.id,
          title: isComplaint ? `${providerName}：投诉（${text}）` : `${providerName}：${e.rating} 星（${text}）`,
          time: formatTime(e.createdAt),
          handleStatus: isComplaint ? '待平台处理' : '已记录评价',
          color: isComplaint ? COLOR_BAD : COLOR_WARN
        }
      })

    // 3. 服务商评分：按机构聚合平均分，至少 1 条评价才展示，取前 5
    const grouped = new Map()
    evaluations.forEach((e) => {
      if (e.toProviderId == null || e.rating == null) return
      const key = String(e.toProviderId)
      const item = grouped.get(key) || { sum: 0, count: 0 }
      item.sum += Number(e.rating)
      item.count += 1
      grouped.set(key, item)
    })
    providerScores.value = Array.from(grouped.entries())
      .map(([providerId, item]) => {
        const avg = item.sum / item.count
        return {
          name: providerNameMap.get(providerId) || `服务商${providerId}`,
          score: avg.toFixed(1),
          count: item.count,
          percent: Math.round((avg / 5) * 100),
          color: scoreColor(avg)
        }
      })
      .sort((a, b) => Number(b.score) - Number(a.score))
      .slice(0, 5)

    // 部分数据源不可用时给出非阻塞提示（另一块数据仍照常展示）
    if (!evalOk || !providerOk) {
      const missing = [!evalOk && '评价数据', !providerOk && '服务商数据'].filter(Boolean)
      ElMessage.warning(`${missing.join('、')}暂时加载不到，相关指标已标记为「加载失败」`)
    }
  } catch (e) {
    console.error('[质量监管] 数据加载失败', e)
    qualityStats.value = [
      { label: '本月服务满意度', value: '加载失败', color: COLOR_BAD },
      { label: '本月投诉', value: '加载失败', color: COLOR_BAD },
      { label: '本月评价数', value: '加载失败', color: COLOR_BAD }
    ]
    ElMessage.error('质量数据加载失败，请稍后重试')
  } finally {
    loading.value = false
  }
}

onMounted(loadQualityData)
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

/* 「暂无评价」「加载失败」这类文字态：缩小字号，避免看起来像报错 */
.stat-value.is-text {
  font-size: 20px;
  font-weight: 600;
}

.event-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 120px;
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
  min-height: 120px;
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

.score-count {
  font-size: 12px;
  font-weight: 400;
  color: var(--care-text-secondary);
}

.card-header {
  font-weight: 600;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.card-hint {
  font-size: 12px;
  font-weight: 400;
  color: var(--care-text-secondary);
}
</style>
