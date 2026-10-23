<template>
  <div class="provider-services-page">
    <el-card shadow="hover">
      <template #header>
        <div class="card-header">
          <span>我的服务</span>
          <el-button type="primary" :icon="Plus" size="small" @click="openAddDialog">
            新增服务
          </el-button>
        </div>
      </template>

      <el-alert
        class="audit-tip"
        type="info"
        :closable="false"
        show-icon
        title="新增或修改服务后需平台运营审核，审核通过后自动上架；审核拒绝时会展示审核意见，修改后可重新提交。已上架的服务可自主下架，下架后用户端不再展示，可随时重新上架"
      />

      <div v-loading="loading" class="service-list-wrapper">
        <el-row :gutter="24">
          <el-col v-for="service in services" :key="service.id" :xs="24" :sm="12" :lg="8" class="service-col">
            <el-card shadow="hover" class="service-card">
              <div class="service-main">
                <div class="service-header">
                  <h3 class="service-name">
                    {{ service.name || '未命名服务' }}
                  </h3>
                  <el-tag :type="serviceStatusType(service.status)" effect="light" round>
                    {{ serviceStatusText(service.status) }}
                  </el-tag>
                </div>
                <p class="service-desc">
                  {{ service.description || '暂无描述' }}
                </p>
                <p class="service-price">
                  ¥{{ service.price ?? '-' }}
                  <span class="service-unit">{{ service.unit || '/次' }}</span>
                </p>

                <!-- 右侧封面：取服务照片的第一张，底边与价格对齐 -->
                <div class="card-cover" :class="{ empty: !coverUrl(service) }">
                  <img
                    v-if="coverUrl(service)"
                    :src="coverUrl(service)"
                    :alt="service.name || '服务封面'"
                    loading="lazy"
                  />
                  <div v-else class="cover-placeholder">
                    <el-icon :size="16"><Picture /></el-icon>
                    <span>暂无封面</span>
                  </div>
                </div>
              </div>

              <div v-if="service.status === 3 && service.auditRemark" class="audit-remark">
                审核意见：{{ service.auditRemark }}
              </div>

              <div class="service-actions">
                <!-- 已上架 → 下架；已下架 → 上架；待审核/审核拒绝 → 置灰并说明原因 -->
                <el-tooltip
                  v-if="service.status === 2 || service.status === 3"
                  :content="onShelfDisabledTip(service.status)"
                  placement="top"
                >
                  <span class="action-disabled">
                    <el-button size="small" disabled>上架</el-button>
                  </span>
                </el-tooltip>
                <el-button
                  v-else-if="service.status === 1"
                  size="small"
                  type="warning"
                  plain
                  :loading="togglingId === service.id"
                  @click="handleToggleOnShelf(service, 0)"
                >
                  下架
                </el-button>
                <el-button
                  v-else
                  size="small"
                  type="success"
                  plain
                  :loading="togglingId === service.id"
                  @click="handleToggleOnShelf(service, 1)"
                >
                  上架
                </el-button>
                <el-button size="small" @click="openEditDialog(service)">编辑</el-button>
                <el-button size="small" type="danger" @click="handleDelete(service)">删除</el-button>
              </div>
            </el-card>
          </el-col>
          <!-- 新增服务占位卡片 -->
          <el-col :xs="24" :sm="12" :lg="8" class="service-col">
            <div class="add-service-card" @click="openAddDialog">
              <el-icon size="32" color="#a8a29e"><Plus /></el-icon>
              <span class="add-text">新增服务</span>
            </div>
          </el-col>
        </el-row>

        <el-empty v-if="!loading && services.length === 0" description="暂无服务，点击新增" />
      </div>
    </el-card>

    <!-- 新增/编辑弹窗 -->
    <el-dialog
      v-model="formDialogVisible"
      :title="isEdit ? '编辑服务' : '新增服务'"
      width="500px"
    >
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
      >
        <el-form-item label="服务项" prop="itemId">
          <el-select
            v-model="form.itemId"
            placeholder="请选择平台服务项"
            filterable
            :loading="itemLoading"
            style="width: 100%"
          >
            <el-option
              v-for="item in serviceItems"
              :key="item.id"
              :label="isItemTaken(item.id) ? `${item.name}（已添加）` : item.name"
              :value="item.id"
              :disabled="isItemTaken(item.id)"
            />
            <template #empty>
              <div class="select-empty-tip">
                {{ itemLoading ? '加载中…' : '平台暂无可选服务项，请联系平台运营维护' }}
              </div>
            </template>
          </el-select>
        </el-form-item>
        <el-form-item label="价格" prop="price">
          <el-input v-model="form.price" placeholder="请输入价格" type="number" />
        </el-form-item>
        <el-form-item label="计价单位">
          <el-input :model-value="currentItemUnit" disabled />
        </el-form-item>
        <el-form-item label="服务照片（第一张为封面，最多 6 张）">
          <div class="photo-uploader">
            <div v-for="(p, idx) in form.images" :key="p" class="photo-thumb">
              <img :src="'/api' + p" alt="服务照片" />
              <div class="photo-cover-tag" v-if="idx === 0">封面</div>
              <div class="photo-remove" @click="removePhoto(idx)">×</div>
            </div>
            <div v-if="form.images.length < 6" class="photo-add" :class="{ uploading: photoUploading }" @click="triggerPhotoSelect">
              <el-icon size="22"><Plus /></el-icon>
              <span>{{ photoUploading ? '上传中…' : '上传照片' }}</span>
            </div>
            <input
              ref="photoInputRef"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              multiple
              style="display: none"
              @change="onPhotosSelected"
            />
          </div>
          <div class="photo-tip">支持 png/jpg/webp/gif，单张 ≤5MB；照片将展示在小程序服务卡片与详情页</div>
        </el-form-item>
        <el-alert
          type="warning"
          :closable="false"
          show-icon
          title="提交后进入平台审核，审核通过才会对用户上架"
        />
      </el-form>
      <template #footer>
        <el-button @click="formDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">
          确认
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { Plus, Picture } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getAuth } from '../auth'
import {
  getProviderServices,
  saveProviderService,
  updateProviderService,
  deleteProviderService,
  toggleProviderServiceStatus,
  getServiceItems,
  uploadServiceImage,
  FILE_BASE
} from '../api.js'

const loading = ref(false)
const services = ref([])
const serviceItems = ref([])
const itemLoading = ref(false)
const itemLoaded = ref(false)

// 弹窗相关
const formDialogVisible = ref(false)
const isEdit = ref(false)
const submitting = ref(false)
const formRef = ref()
const form = reactive({
  id: null,
  providerId: null,
  itemId: null,
  price: null,
  images: []
})

// ===== 服务照片多图上传 =====
const photoUploading = ref(false)
const photoInputRef = ref()
const MAX_PHOTOS = 6

function triggerPhotoSelect() {
  photoInputRef.value?.click()
}

async function onPhotosSelected(e) {
  const files = Array.from(e.target.files || [])
  // 选择后立即清空 input，同一张照片可再次选择
  e.target.value = ''
  if (!files.length) return
  const room = MAX_PHOTOS - form.images.length
  if (files.length > room) {
    ElMessage.warning(`最多上传 ${MAX_PHOTOS} 张，本次只取前 ${room} 张`)
  }
  photoUploading.value = true
  for (const file of files.slice(0, room)) {
    if (file.size > 5 * 1024 * 1024) {
      ElMessage.warning(`「${file.name}」超过 5MB，已跳过`)
      continue
    }
    try {
      const res = await uploadServiceImage(file)
      if (res.data.code === 200 && res.data.data?.path) {
        form.images.push(res.data.data.path)
      } else {
        ElMessage.error(res.data.message || `「${file.name}」上传失败`)
      }
    } catch (err) {
      ElMessage.error(err.response?.data?.message || `「${file.name}」上传失败`)
    }
  }
  photoUploading.value = false
}

function removePhoto(idx) {
  form.images.splice(idx, 1)
}

/** 编辑回填：images 存的是 JSON 数组字符串，解析失败按无照片处理 */
function parseImages(raw) {
  if (!raw) return []
  try {
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? arr.filter((p) => typeof p === 'string') : []
  } catch {
    return []
  }
}

/** 卡片右下角封面：images 存的是 JSON 数组字符串，取第一张（弹窗里第一张即封面） */
function coverUrl(service) {
  const first = parseImages(service.images)[0]
  return first ? FILE_BASE + first : ''
}

const rules = {
  itemId: [{ required: true, message: '请选择服务项', trigger: 'change' }],
  price: [{ required: true, message: '请输入价格', trigger: 'blur' }]
}

// 当前选中服务项的计价单位
const currentItemUnit = computed(() => {
  const item = serviceItems.value.find((i) => i.id === form.itemId)
  return item?.unit || '/次'
})

function getProviderId() {
  const auth = getAuth()
  if (!auth) return null
  return auth.providerId || auth.id
}

const serviceStatusMap = {
  0: { text: '已下架', type: 'info' },
  1: { text: '已上架', type: 'success' },
  2: { text: '待审核', type: 'warning' },
  3: { text: '审核拒绝', type: 'danger' }
}

const serviceStatusText = (status) => serviceStatusMap[status]?.text || '未知'
const serviceStatusType = (status) => serviceStatusMap[status]?.type || 'info'

async function loadServices() {
  const providerId = getProviderId()
  if (!providerId) {
    ElMessage.error('未获取到服务商信息，请重新登录')
    return
  }
  loading.value = true
  try {
    const res = await getProviderServices(providerId)
    if (res.data.code === 200) {
      services.value = res.data.data || []
    } else {
      ElMessage.error(res.data.message || '加载服务列表失败')
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '加载服务列表失败')
  } finally {
    loading.value = false
  }
}

async function loadServiceItems(showError = false) {
  itemLoading.value = true
  try {
    const res = await getServiceItems()
    if (res.data.code === 200) {
      serviceItems.value = res.data.data || []
      itemLoaded.value = true
      if (serviceItems.value.length === 0 && showError) {
        ElMessage.warning('平台暂无可选服务项，请联系平台运营在「服务项管理」中维护')
      }
    } else if (showError) {
      ElMessage.error(res.data.message || '服务项目录加载失败')
    }
  } catch (err) {
    if (showError) {
      ElMessage.error(err.response?.data?.message || '服务项目录加载失败，请稍后重试')
    }
  } finally {
    itemLoading.value = false
  }
}

// 服务项是否已被本服务商添加过（同一服务项只能有一条定价记录）
function isItemTaken(itemId) {
  if (isEdit.value && form.itemId === itemId) return false
  return services.value.some((s) => s.itemId === itemId)
}

// 打开弹窗前确保目录已加载，避免因一次加载失败导致下拉空白
function ensureServiceItems() {
  if (!itemLoaded.value || serviceItems.value.length === 0) {
    loadServiceItems(true)
  }
}

function resetForm() {
  form.id = null
  form.providerId = getProviderId()
  form.itemId = null
  form.price = null
  form.images = []
}

function openAddDialog() {
  isEdit.value = false
  resetForm()
  ensureServiceItems()
  formDialogVisible.value = true
}

function openEditDialog(row) {
  isEdit.value = true
  form.id = row.id
  form.providerId = row.providerId || getProviderId()
  form.itemId = row.itemId
  form.price = row.price ?? null
  form.images = parseImages(row.images)
  ensureServiceItems()
  formDialogVisible.value = true
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid) return
    submitting.value = true
    try {
      const payload = { ...form, images: JSON.stringify(form.images) }
      const res = isEdit.value
        ? await updateProviderService(payload)
        : await saveProviderService(payload)
      if (res.data.code === 200) {
        ElMessage.success(
          isEdit.value
            ? '已提交，修改内容需平台重新审核后上架'
            : '提交成功，待平台审核通过后上架'
        )
        formDialogVisible.value = false
        await loadServices()
      } else {
        ElMessage.error(res.data.message || '保存失败')
      }
    } catch (err) {
      ElMessage.error(err.response?.data?.message || '保存失败')
    } finally {
      submitting.value = false
    }
  })
}

// 正在上下架的服务 id（按钮 loading）
const togglingId = ref(null)

// 待审核/审核拒绝时上架按钮的禁用说明
function onShelfDisabledTip(status) {
  return status === 2
    ? '服务正在平台审核中，审核通过后自动上架'
    : '服务审核未通过，请编辑修改后重新提交审核'
}

/**
 * 服务上下架：target 0=下架 1=上架
 */
async function handleToggleOnShelf(row, target) {
  const isUp = target === 1
  try {
    await ElMessageBox.confirm(
      isUp
        ? `确认上架服务「${row.name || row.id}」吗？上架后用户即可在小程序端看到并预约。`
        : `确认下架服务「${row.name || row.id}」吗？下架后用户端将不再展示该服务，已有订单不受影响。`,
      isUp ? '上架确认' : '下架确认',
      {
        confirmButtonText: isUp ? '确认上架' : '确认下架',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
  } catch {
    return
  }
  togglingId.value = row.id
  try {
    const res = await toggleProviderServiceStatus(row.id, target)
    if (res.data.code === 200) {
      ElMessage.success(isUp ? '服务已上架' : '服务已下架')
      await loadServices()
    } else {
      ElMessage.error(res.data.message || (isUp ? '上架失败' : '下架失败'))
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || (isUp ? '上架失败' : '下架失败'))
  } finally {
    togglingId.value = null
  }
}

async function handleDelete(row) {
  try {
    await ElMessageBox.confirm(
      `确认删除服务「${row.name || row.id}」吗？`,
      '删除确认',
      { confirmButtonText: '确认', cancelButtonText: '取消', type: 'warning' }
    )
  } catch {
    return
  }
  loading.value = true
  try {
    const res = await deleteProviderService(row.id)
    if (res.data.code === 200) {
      ElMessage.success('删除成功')
      await loadServices()
    } else {
      ElMessage.error(res.data.message || '删除失败')
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '删除失败')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadServices()
  loadServiceItems()
})
</script>

<style scoped>
.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-weight: 600;
}

.service-list-wrapper {
  min-height: 200px;
}

.select-empty-tip {
  padding: 12px 16px;
  font-size: 13px;
  color: var(--care-text-secondary);
  text-align: center;
}

.audit-tip {
  margin-bottom: 20px;
}

.audit-remark {
  font-size: 13px;
  color: var(--care-text-secondary);
  background: var(--care-bg-secondary, #f7f5f2);
  border-radius: 8px;
  padding: 6px 10px;
  margin: 8px 0 0;
}

/* 列间距统一放到 el-col，占位卡才能靠 height:100% 与卡片等高 */
.service-col {
  margin-bottom: 18px;
}

.service-card {
  border-radius: 12px;
  /* 同一行卡片等高（有审核意见的卡片会更高，拉齐后更整齐） */
  height: 100%;
}

/* 卡片内边距收紧，让标题/描述/价格/按钮/封面彼此靠拢 */
.service-card :deep(.el-card__body) {
  padding: 14px 16px 14px;
}

/* 内容区：左列（标题/描述/价格）+ 右列封面，整体收紧 */
.service-main {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  column-gap: 10px;
  row-gap: 6px;
  align-items: start;
}

.service-header {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.service-name {
  font-size: 16px;
  font-weight: 600;
  margin: 0;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.service-desc {
  grid-column: 1;
  font-size: 13px;
  line-height: 20px;
  color: var(--care-text-secondary);
  margin: 0;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  /* 固定两行高度，保证多张卡片价格行与封面横向对齐 */
  min-height: 40px;
}

.service-price {
  grid-column: 1;
  align-self: end;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.15;
  margin: 0;
}

.service-unit {
  font-size: 14px;
  font-weight: 400;
  color: var(--care-text-secondary);
}

.service-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

/* 右侧封面：取服务照片的第一张，底边与价格对齐、紧贴内容 */
.card-cover {
  grid-column: 2;
  grid-row: 2 / span 2;
  align-self: end;
  width: 76px;
  height: 76px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--care-border);
  background: var(--care-bg-secondary, #f7f5f2);
}

.card-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.card-cover.empty {
  border-style: dashed;
}

.cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: #b9b4ad;
  font-size: 12px;
}

.action-disabled {
  display: inline-block;
  cursor: not-allowed;
}

.action-disabled .el-button {
  pointer-events: none;
}

.add-service-card {
  height: 100%;
  min-height: 168px;
  border: 1px dashed var(--care-border);
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--care-text-secondary);
  cursor: pointer;
  transition: border-color 0.2s;
}

.add-service-card:hover {
  border-color: var(--care-primary);
}

.add-text {
  margin-top: 8px;
  font-size: 14px;
}

/* 服务照片上传 */
.photo-uploader {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.photo-thumb {
  position: relative;
  width: 84px;
  height: 84px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--care-border);
}

.photo-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.photo-cover-tag {
  position: absolute;
  left: 0;
  bottom: 0;
  right: 0;
  background: rgba(13, 148, 136, 0.85);
  color: #fff;
  font-size: 11px;
  text-align: center;
  line-height: 18px;
}

.photo-remove {
  position: absolute;
  top: 0;
  right: 0;
  width: 20px;
  height: 20px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  border-radius: 0 0 0 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 14px;
  line-height: 1;
}

.photo-remove:hover {
  background: rgba(220, 38, 38, 0.85);
}

.photo-add {
  width: 84px;
  height: 84px;
  border: 1px dashed var(--care-border);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: var(--care-text-secondary);
  font-size: 12px;
  cursor: pointer;
  transition: border-color 0.2s;
}

.photo-add:hover {
  border-color: var(--care-primary);
  color: var(--care-primary);
}

.photo-add.uploading {
  opacity: 0.6;
  cursor: wait;
}

.photo-tip {
  width: 100%;
  font-size: 12px;
  color: var(--care-text-secondary);
  line-height: 1.5;
}
</style>
