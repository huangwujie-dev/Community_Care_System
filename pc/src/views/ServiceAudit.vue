<template>
  <div class="service-audit-page">
    <el-card shadow="hover">
      <template #header>
        <div class="card-header">
          <span>服务上架审核</span>
        </div>
      </template>

      <el-tabs v-model="activeStatus" @tab-change="loadList">
        <el-tab-pane label="待审核" :name="2" />
        <el-tab-pane label="已通过" :name="1" />
        <el-tab-pane label="已拒绝" :name="3" />
      </el-tabs>

      <el-table v-loading="loading" :data="list" border stripe>
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column label="服务照片" width="96">
          <template #default="{ row }">
            <el-image
              v-if="parseImages(row.images).length > 0"
              :src="'/api' + parseImages(row.images)[0]"
              :preview-src-list="parseImages(row.images).map((p) => '/api' + p)"
              :initial-index="0"
              preview-teleported
              fit="cover"
              class="audit-photo"
            >
              <template #error>
                <div class="audit-photo--broken">加载失败</div>
              </template>
            </el-image>
            <div v-else class="audit-photo--empty">无照片</div>
          </template>
        </el-table-column>
        <el-table-column label="服务名称" min-width="140">
          <template #default="{ row }">{{ row.name || '-' }}</template>
        </el-table-column>
        <el-table-column label="服务商" min-width="180">
          <template #default="{ row }">{{ row.providerName || ('机构#' + row.providerId) }}</template>
        </el-table-column>
        <el-table-column prop="price" label="价格" width="100" />
        <el-table-column prop="unit" label="单位" width="80" />
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" effect="light" round>{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="auditRemark" label="审核备注" min-width="140" />
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <template v-if="row.status === 2">
              <el-button size="small" type="success" @click="handleAudit(row, 1)">通过</el-button>
              <el-button size="small" type="danger" @click="handleAudit(row, 3)">拒绝</el-button>
            </template>
            <span v-else>-</span>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getServiceAuditList, auditService } from '../api'

const activeStatus = ref(2)
const loading = ref(false)
const list = ref([])

const statusMap = {
  0: { text: '已下架', type: 'info' },
  1: { text: '已上架', type: 'success' },
  2: { text: '待审核', type: 'warning' },
  3: { text: '已拒绝', type: 'danger' }
}
const statusText = (s) => statusMap[s]?.text || '未知'
const statusType = (s) => statusMap[s]?.type || 'info'

/** images 为相对路径 JSON 数组字符串；解析失败按无照片处理 */
function parseImages(raw) {
  if (!raw) return []
  try {
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? arr.filter((p) => typeof p === 'string') : []
  } catch {
    return []
  }
}

async function loadList() {
  loading.value = true
  try {
    const res = await getServiceAuditList(activeStatus.value)
    if (res.data.code === 200) {
      list.value = res.data.data || []
    } else {
      ElMessage.error(res.data.message || '加载失败')
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '加载失败')
  } finally {
    loading.value = false
  }
}

async function handleAudit(row, status) {
  const action = status === 1 ? '通过' : '拒绝'
  let remark = ''
  if (status === 3) {
    try {
      const { value } = await ElMessageBox.prompt('请输入拒绝原因', '拒绝审核', {
        confirmButtonText: '确认拒绝',
        cancelButtonText: '取消'
      })
      remark = value || ''
    } catch {
      return
    }
  } else {
    try {
      await ElMessageBox.confirm(`确认通过「${row.name}」的上架审核？`, '通过审核', {
        confirmButtonText: '确认通过',
        cancelButtonText: '取消',
        type: 'success'
      })
    } catch {
      return
    }
  }

  try {
    const res = await auditService(row.id, status, remark)
    if (res.data.code === 200) {
      ElMessage.success(`已${action}`)
      await loadList()
    } else {
      ElMessage.error(res.data.message || '操作失败')
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '操作失败')
  }
}

onMounted(loadList)
</script>

<style scoped>
.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-weight: 600;
}

/* 审核列表照片缩略图：60x60 圆角，点击放大预览全部 */
.audit-photo {
  width: 60px;
  height: 60px;
  border-radius: 6px;
  display: block;
  cursor: zoom-in;
}

.audit-photo--broken,
.audit-photo--empty {
  width: 60px;
  height: 60px;
  border-radius: 6px;
  border: 1px dashed var(--care-border);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: var(--care-text-secondary);
}
</style>
