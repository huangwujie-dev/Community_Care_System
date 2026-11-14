<template>
  <div>
    <el-card shadow="never">
      <div class="toolbar">
        <div class="toolbar-left">
          <el-select v-model="filterCategory" placeholder="全部分类" clearable style="width: 180px">
            <el-option v-for="c in categories" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
        </div>
        <el-button type="primary" :icon="Plus" @click="openAdd">新增服务项</el-button>
      </div>

      <el-table v-loading="loading" :data="filteredList" stripe>
        <el-table-column prop="id" label="ID" width="60" align="center" />
        <el-table-column label="分类" width="120" align="center">
          <template #default="{ row }">
            <el-tag effect="light" round>{{ categoryName(row.categoryId) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="name" label="服务名称" min-width="140" show-overflow-tooltip />
        <el-table-column prop="description" label="服务说明" min-width="260" show-overflow-tooltip />
        <el-table-column prop="unit" label="计价单位" width="90" align="center">
          <template #default="{ row }">{{ row.unit || '-' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-switch
              :model-value="row.status"
              :active-value="1"
              :inactive-value="0"
              @change="(val) => toggleStatus(row, val)"
            />
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="创建时间" width="160" align="center">
          <template #default="{ row }">{{ fmt(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="140" align="center">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="removeRow(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 新增/编辑服务项 -->
    <el-dialog v-model="dialogVisible" :title="editForm.id ? '编辑服务项' : '新增服务项'" width="520px">
      <el-form :model="editForm" label-width="90px">
        <el-form-item label="所属分类" required>
          <el-select v-model="editForm.categoryId" placeholder="请选择分类" style="width: 100%">
            <el-option v-for="c in categories" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="服务名称" required>
          <el-input v-model="editForm.name" maxlength="100" show-word-limit placeholder="请输入服务名称" />
        </el-form-item>
        <el-form-item label="服务说明">
          <el-input v-model="editForm.description" type="textarea" :rows="3" maxlength="500" show-word-limit placeholder="请输入服务说明" />
        </el-form-item>
        <el-form-item label="计价单位">
          <el-input v-model="editForm.unit" maxlength="20" placeholder="如：次 / 小时 / 天" style="width: 200px" />
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="editForm.status" :active-value="1" :inactive-value="0" active-text="上架" inactive-text="下架" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { getServiceItems, saveServiceItem, updateServiceItem, deleteServiceItem, getServiceCategories } from '../api'

const loading = ref(false)
const submitting = ref(false)
const list = ref([])
const categories = ref([])
const filterCategory = ref(null)

const filteredList = computed(() => {
  if (!filterCategory.value) return list.value
  return list.value.filter(i => i.categoryId === filterCategory.value)
})

const categoryName = (id) => categories.value.find(c => c.id === id)?.name || `分类${id}`
const fmt = (t) => (t ? String(t).replace('T', ' ').slice(0, 16) : '-')

async function loadCategories() {
  try {
    const res = await getServiceCategories()
    if (res.data.code === 200) categories.value = res.data.data || []
  } catch (e) { /* 分类加载失败不阻塞页面 */ }
}

async function loadList() {
  loading.value = true
  try {
    const res = await getServiceItems()
    if (res.data.code === 200) list.value = res.data.data || []
  } catch (e) {
    ElMessage.error('加载服务项列表失败')
  } finally {
    loading.value = false
  }
}

const dialogVisible = ref(false)
const editForm = ref({ id: null, categoryId: null, name: '', description: '', unit: '', status: 1 })

function openAdd() {
  editForm.value = { id: null, categoryId: categories.value[0]?.id ?? null, name: '', description: '', unit: '', status: 1 }
  dialogVisible.value = true
}

function openEdit(row) {
  editForm.value = { id: row.id, categoryId: row.categoryId, name: row.name, description: row.description, unit: row.unit, status: row.status }
  dialogVisible.value = true
}

async function submitForm() {
  if (!editForm.value.categoryId) return ElMessage.warning('请选择所属分类')
  if (!editForm.value.name?.trim()) return ElMessage.warning('请输入服务名称')
  submitting.value = true
  try {
    const res = editForm.value.id
      ? await updateServiceItem(editForm.value)
      : await saveServiceItem(editForm.value)
    if (res.data.code === 200) {
      ElMessage.success(editForm.value.id ? '修改成功' : '新增成功')
      dialogVisible.value = false
      loadList()
    } else {
      ElMessage.error(res.data.message || '保存失败')
    }
  } catch (e) {
    ElMessage.error('保存失败')
  } finally {
    submitting.value = false
  }
}

async function toggleStatus(row, val) {
  try {
    const res = await updateServiceItem({ ...row, status: val })
    if (res.data.code === 200) {
      row.status = val
      ElMessage.success(val === 1 ? '已上架' : '已下架')
    } else {
      ElMessage.error(res.data.message || '操作失败')
    }
  } catch (e) {
    ElMessage.error('操作失败')
  }
}

async function removeRow(row) {
  const confirmed = await ElMessageBox.confirm(
    `确定删除服务项「${row.name}」吗？删除后依赖该服务项的定价记录将无法显示名称。`,
    '删除确认',
    { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }
  ).catch(() => null)
  if (!confirmed) return
  try {
    const res = await deleteServiceItem(row.id)
    if (res.data.code === 200) {
      ElMessage.success('删除成功')
      loadList()
    } else {
      ElMessage.error(res.data.message || '删除失败')
    }
  } catch (e) {
    ElMessage.error('删除失败')
  }
}

onMounted(() => {
  loadCategories()
  loadList()
})
</script>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}
</style>
