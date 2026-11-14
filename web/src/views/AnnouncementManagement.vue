<template>
  <div>
    <el-card shadow="never">
      <div class="toolbar">
        <el-tabs v-model="activeTab" class="toolbar-tabs">
          <el-tab-pane label="全部" name="all" />
          <el-tab-pane label="待审核" name="pending" />
          <el-tab-pane label="已发布" name="published" />
          <el-tab-pane label="已拒绝" name="rejected" />
        </el-tabs>
        <el-button type="primary" :icon="Plus" @click="openPublish">发布公告</el-button>
      </div>

      <el-table v-loading="loading" :data="filteredList" stripe>
        <el-table-column prop="id" label="ID" width="60" align="center" />
        <el-table-column prop="title" label="标题" min-width="220" show-overflow-tooltip />
        <el-table-column prop="type" label="类型" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="typeTag(row.type)" effect="light" round>{{ row.type }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="publisherName" label="发布者" width="110" align="center" />
        <el-table-column prop="publisherRole" label="来源" width="90" align="center">
          <template #default="{ row }">
            {{ row.publisherRole === 3 ? '服务商' : '平台' }}
          </template>
        </el-table-column>
        <el-table-column prop="createTime" label="提交时间" width="160" align="center">
          <template #default="{ row }">{{ fmt(row.createTime) }}</template>
        </el-table-column>
        <el-table-column prop="publishTime" label="发布时间" width="160" align="center">
          <template #default="{ row }">{{ row.publishTime ? fmt(row.publishTime) : '-' }}</template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="statusTag(row.status)" effect="light" round>{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" align="center">
          <template #default="{ row }">
            <el-button link type="primary" @click="viewRow(row)">查看</el-button>
            <template v-if="row.status === 0">
              <el-button link type="success" @click="audit(row, true)">通过</el-button>
              <el-button link type="danger" @click="audit(row, false)">拒绝</el-button>
            </template>
            <el-button v-else link type="danger" @click="removeRow(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 发布公告 -->
    <el-dialog v-model="publishVisible" title="发布公告" width="560px">
      <el-form :model="publishForm" label-width="80px">
        <el-form-item label="标题" required>
          <el-input v-model="publishForm.title" maxlength="100" show-word-limit placeholder="请输入公告标题" />
        </el-form-item>
        <el-form-item label="类型" required>
          <el-radio-group v-model="publishForm.type">
            <el-radio-button v-for="t in types" :key="t" :value="t">{{ t }}</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="内容" required>
          <el-input v-model="publishForm.content" type="textarea" :rows="6" maxlength="1000" show-word-limit placeholder="请输入公告内容" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="publishVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitPublish">发布</el-button>
      </template>
    </el-dialog>

    <!-- 查看公告 -->
    <el-dialog v-model="viewVisible" :title="viewRowData?.title" width="560px">
      <div class="view-meta">
        <el-tag :type="typeTag(viewRowData?.type)" effect="light" round>{{ viewRowData?.type }}</el-tag>
        <span class="view-publisher">{{ viewRowData?.publisherName }}</span>
        <span class="view-time">{{ viewRowData?.publishTime ? fmt(viewRowData.publishTime) : fmt(viewRowData?.createTime) }}</span>
      </div>
      <p class="view-content">{{ viewRowData?.content }}</p>
      <p v-if="viewRowData?.auditRemark" class="view-remark">审核意见：{{ viewRowData.auditRemark }}</p>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { getAnnouncements, publishAnnouncement, auditAnnouncement, deleteAnnouncement } from '../api'

const types = ['通知', '活动', '提醒']

const loading = ref(false)
const list = ref([])
const activeTab = ref('all')

const filteredList = computed(() => {
  if (activeTab.value === 'all') return list.value
  if (activeTab.value === 'pending') return list.value.filter(a => a.status === 0)
  if (activeTab.value === 'published') return list.value.filter(a => a.status === 1)
  return list.value.filter(a => a.status === 2)
})

const typeTag = (t) => ({ '通知': 'danger', '活动': 'success', '提醒': 'primary' }[t] || 'info')
const statusText = (s) => ({ 0: '待审核', 1: '已发布', 2: '已拒绝' }[s] || '未知')
const statusTag = (s) => ({ 0: 'warning', 1: 'success', 2: 'danger' }[s] || 'info')
const fmt = (t) => (t ? String(t).replace('T', ' ').slice(0, 16) : '-')

async function loadList() {
  loading.value = true
  try {
    const res = await getAnnouncements()
    if (res.data.code === 200) list.value = res.data.data || []
  } catch (e) {
    ElMessage.error('加载公告列表失败')
  } finally {
    loading.value = false
  }
}

// 发布
const publishVisible = ref(false)
const submitting = ref(false)
const publishForm = ref({ title: '', type: '通知', content: '' })

function openPublish() {
  publishForm.value = { title: '', type: '通知', content: '' }
  publishVisible.value = true
}

async function submitPublish() {
  const f = publishForm.value
  if (!f.title.trim()) return ElMessage.warning('请填写公告标题')
  if (!f.content.trim()) return ElMessage.warning('请填写公告内容')
  submitting.value = true
  try {
    const res = await publishAnnouncement({ title: f.title.trim(), type: f.type, content: f.content.trim() })
    if (res.data.code === 200) {
      ElMessage.success('发布成功')
      publishVisible.value = false
      loadList()
    } else {
      ElMessage.error(res.data.message || '发布失败')
    }
  } catch (e) {
    ElMessage.error('发布失败')
  } finally {
    submitting.value = false
  }
}

// 查看
const viewVisible = ref(false)
const viewRowData = ref(null)
function viewRow(row) {
  viewRowData.value = row
  viewVisible.value = true
}

// 审核
async function audit(row, pass) {
  let remark = ''
  if (!pass) {
    const r = await ElMessageBox.prompt('请输入拒绝原因', '拒绝公告', {
      confirmButtonText: '确认拒绝',
      cancelButtonText: '取消',
      inputPlaceholder: '选填'
    }).catch(() => null)
    if (r === null) return
    remark = r.value
  } else {
    const ok = await ElMessageBox.confirm(`确认通过并发布「${row.title}」？`, '审核确认', { type: 'warning' }).catch(() => false)
    if (!ok) return
  }
  try {
    const res = await auditAnnouncement(row.id, pass, remark)
    if (res.data.code === 200) {
      ElMessage.success(pass ? '已通过并发布' : '已拒绝')
      loadList()
    } else {
      ElMessage.error(res.data.message || '操作失败')
    }
  } catch (e) {
    ElMessage.error('操作失败')
  }
}

// 删除
async function removeRow(row) {
  const ok = await ElMessageBox.confirm(`确认删除公告「${row.title}」？删除后小程序端不再显示。`, '删除确认', { type: 'warning' }).catch(() => false)
  if (!ok) return
  try {
    const res = await deleteAnnouncement(row.id)
    if (res.data.code === 200) {
      ElMessage.success('已删除')
      loadList()
    } else {
      ElMessage.error(res.data.message || '删除失败')
    }
  } catch (e) {
    ElMessage.error('删除失败')
  }
}

onMounted(loadList)
</script>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 8px;
}

.toolbar-tabs {
  flex: 1;
}

.toolbar-tabs :deep(.el-tabs__header) {
  margin-bottom: 0;
}

.view-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.view-publisher {
  font-size: 13px;
  color: var(--care-text);
}

.view-time {
  font-size: 13px;
  color: var(--care-text-secondary);
}

.view-content {
  font-size: 14px;
  line-height: 1.8;
  color: var(--care-text);
  white-space: pre-wrap;
  margin: 0;
}

.view-remark {
  margin-top: 12px;
  font-size: 13px;
  color: #d97706;
}
</style>
