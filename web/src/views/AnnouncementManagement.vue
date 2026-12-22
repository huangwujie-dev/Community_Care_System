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
        <el-table-column label="封面" width="76" align="center">
          <template #default="{ row }">
            <el-image
              v-if="row.image"
              class="cover-thumb"
              :src="FILE_BASE + row.image"
              :preview-src-list="[FILE_BASE + row.image]"
              preview-teleported
              fit="cover"
            />
            <span v-else class="cover-thumb__empty">-</span>
          </template>
        </el-table-column>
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
            <!-- 已发布(status=1)才可编辑：平台发布的公告直接生效，没有草稿态 -->
            <el-button v-if="row.status === 1" link warning @click="openEdit(row)">编辑</el-button>
            <template v-if="row.status === 0">
              <el-button link type="success" @click="audit(row, true)">通过</el-button>
              <el-button link type="danger" @click="audit(row, false)">拒绝</el-button>
            </template>
            <el-button v-else link type="danger" @click="removeRow(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 发布 / 编辑公告（共用同一个弹窗：editingId 为空 = 发布，有值 = 编辑已发布公告） -->
    <el-dialog v-model="publishVisible" :title="editingId ? '编辑公告' : '发布公告'" width="560px">
      <el-form :model="publishForm" label-width="80px">
        <div v-if="editingId" class="edit-tip">正在编辑已发布公告，保存后立即在小程序生效；发布人、发布时间与状态保持不变。</div>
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
        <el-form-item label="封面图">
          <div class="cover-uploader">
            <div v-if="publishForm.image" class="cover-preview">
              <img :src="FILE_BASE + publishForm.image" alt="公告封面" />
              <div class="cover-remove" title="移除封面" @click="publishForm.image = ''">×</div>
            </div>
            <div v-else class="cover-add" :class="{ uploading: coverUploading }" @click="triggerCoverSelect">
              <el-icon size="22"><Plus /></el-icon>
              <span>{{ coverUploading ? '上传中…' : '上传封面' }}</span>
            </div>
            <input
              ref="coverInputRef"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              style="display: none"
              @change="onCoverSelected"
            />
          </div>
          <div class="cover-tip">选图后立即上传；支持 png/jpg/webp/gif，单张 ≤5MB，建议 16:9 横图。将展示在小程序首页公告卡片</div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="publishVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitForm">{{ editingId ? '保存修改' : '发布' }}</el-button>
      </template>
    </el-dialog>

    <!-- 查看公告 -->
    <el-dialog v-model="viewVisible" :title="viewRowData?.title" width="560px">
      <div class="view-meta">
        <el-tag :type="typeTag(viewRowData?.type)" effect="light" round>{{ viewRowData?.type }}</el-tag>
        <span class="view-publisher">{{ viewRowData?.publisherName }}</span>
        <span class="view-time">{{ viewRowData?.publishTime ? fmt(viewRowData.publishTime) : fmt(viewRowData?.createTime) }}</span>
      </div>
      <img v-if="viewRowData?.image" class="view-image" :src="FILE_BASE + viewRowData.image" alt="公告封面" />
      <p class="view-content">{{ viewRowData?.content }}</p>
      <p v-if="viewRowData?.auditRemark" class="view-remark">审核意见：{{ viewRowData.auditRemark }}</p>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { getAnnouncements, publishAnnouncement, updateAnnouncement, auditAnnouncement, deleteAnnouncement, uploadNoticeImage, FILE_BASE } from '../api'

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

// 发布 / 编辑共用同一个弹窗：editingId 为空=发布，有值=编辑已发布公告
const publishVisible = ref(false)
const submitting = ref(false)
const editingId = ref(null)
const publishForm = ref({ title: '', type: '通知', content: '', image: '' })

function openPublish() {
  editingId.value = null
  publishForm.value = { title: '', type: '通知', content: '', image: '' }
  publishVisible.value = true
}

// 编辑已发布公告：把整行内容回填进同一个表单
function openEdit(row) {
  editingId.value = row.id
  publishForm.value = {
    title: row.title || '',
    type: row.type || '通知',
    content: row.content || '',
    image: row.image || ''
  }
  publishVisible.value = true
}

// ===== 封面图上传（单张，选图即上传，返回相对路径随表单一起提交）=====
const coverUploading = ref(false)
const coverInputRef = ref()

function triggerCoverSelect() {
  if (coverUploading.value) return
  coverInputRef.value?.click()
}

async function onCoverSelected(e) {
  const file = (e.target.files || [])[0]
  // 选完立即清空 input，同一张图可再次选择（换图）
  e.target.value = ''
  if (!file) return
  if (file.size > 5 * 1024 * 1024) return ElMessage.warning('图片不能超过 5MB')
  coverUploading.value = true
  try {
    const res = await uploadNoticeImage(file)
    if (res.data.code === 200 && res.data.data?.path) {
      publishForm.value.image = res.data.data.path
    } else {
      ElMessage.error(res.data.message || '上传失败')
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '上传失败')
  } finally {
    coverUploading.value = false
  }
}

async function submitForm() {
  const f = publishForm.value
  if (!f.title.trim()) return ElMessage.warning('请填写公告标题')
  if (!f.content.trim()) return ElMessage.warning('请填写公告内容')
  const editing = editingId.value != null
  submitting.value = true
  try {
    const payload = {
      title: f.title.trim(),
      type: f.type,
      content: f.content.trim(),
      // 空串 = 移除封面：后端 updateById 默认忽略 null 字段，空封面必须用空串才能落库
      image: f.image || ''
    }
    const res = editing
      ? await updateAnnouncement(editingId.value, payload)
      : await publishAnnouncement(payload)
    if (res.data.code === 200) {
      ElMessage.success(editing ? '已保存修改' : '发布成功')
      publishVisible.value = false
      loadList()
    } else {
      ElMessage.error(res.data.message || (editing ? '保存失败' : '发布失败'))
    }
  } catch (e) {
    ElMessage.error(editing ? '保存失败' : '发布失败')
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

/* 编辑态提示条：告诉运营「改的是已发布公告、保存即生效」 */
.edit-tip {
  margin: 0 0 14px 80px;
  padding: 8px 10px;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--care-primary-dark, #0f766e);
  background: var(--care-primary-soft, #f0fdfa);
  border: 1px solid #99f6e4;
  border-radius: 8px;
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

/* ===== 列表封面缩略图 ===== */
.cover-thumb {
  width: 52px;
  height: 34px;
  border-radius: 6px;
  overflow: hidden;
  background: var(--care-bg, #f5f5f5);
  vertical-align: middle;
}

.cover-thumb__empty {
  color: var(--care-text-secondary);
}

/* ===== 发布弹窗封面图上传 ===== */
.cover-uploader {
  display: flex;
  align-items: flex-start;
}

.cover-add {
  width: 168px;
  height: 96px;
  border: 1px dashed var(--care-border, #dcdfe6);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--care-text-secondary);
  font-size: 12px;
  cursor: pointer;
  transition: border-color 0.2s, color 0.2s;
}

.cover-add:hover {
  border-color: var(--care-primary, #48a888);
  color: var(--care-primary, #48a888);
}

.cover-add.uploading {
  cursor: progress;
  pointer-events: none;
  opacity: 0.7;
}

.cover-preview {
  position: relative;
  width: 168px;
  height: 96px;
  border-radius: 8px;
  overflow: hidden;
  background: var(--care-bg, #f5f5f5);
}

.cover-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.cover-remove {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 20px;
  height: 20px;
  line-height: 18px;
  text-align: center;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 14px;
  cursor: pointer;
}

.cover-tip {
  width: 100%;
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--care-text-secondary);
}

.view-image {
  width: 100%;
  max-height: 220px;
  object-fit: cover;
  border-radius: 8px;
  margin-bottom: 12px;
  display: block;
}

.view-remark {
  margin-top: 12px;
  font-size: 13px;
  color: #d97706;
}
</style>
