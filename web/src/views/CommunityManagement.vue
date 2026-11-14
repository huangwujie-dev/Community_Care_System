<template>
  <div class="community-management">
    <el-card shadow="never">
      <!-- 工具栏 -->
      <div class="toolbar">
        <div class="toolbar-left">
          <el-input
            v-model="keyword"
            placeholder="搜索社区名称 / 区域"
            clearable
            style="width: 260px"
            prefix-icon="Search"
          />
        </div>
        <el-button type="primary" :icon="Plus" @click="openCreate">新增社区</el-button>
      </div>

      <!-- 社区列表 -->
      <el-table :data="filteredList" v-loading="loading" style="width: 100%">
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="name" label="社区名称" min-width="180" show-overflow-tooltip />
        <el-table-column prop="district" label="所属区域" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.district || '-' }}</template>
        </el-table-column>
        <el-table-column prop="address" label="社区地址" min-width="240" show-overflow-tooltip>
          <template #default="{ row }">{{ row.address || '-' }}</template>
        </el-table-column>
        <el-table-column prop="userCount" label="归属用户" width="100" align="center">
          <template #default="{ row }">
            <el-tag type="info" effect="plain">{{ row.userCount != null ? row.userCount : 0 }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" size="small" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 新增/编辑弹窗 -->
    <el-dialog
      v-model="dialogVisible"
      :title="editing ? '编辑社区' : '新增社区'"
      width="480px"
      destroy-on-close
    >
      <el-form :model="form" label-width="90px">
        <el-form-item label="社区名称" required>
          <el-input v-model="form.name" placeholder="如：阳光花园社区" maxlength="100" />
        </el-form-item>
        <el-form-item label="所属区域">
          <el-input v-model="form.district" placeholder="如：朝阳区" maxlength="100" />
        </el-form-item>
        <el-form-item label="社区地址">
          <el-input v-model="form.address" placeholder="如：朝阳区阳光花园小区1号楼" maxlength="255" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import {
  getCommunities,
  getUserList,
  saveCommunity,
  updateCommunityRecord,
  deleteCommunity
} from '../api'

const loading = ref(false)
const saving = ref(false)
const keyword = ref('')
const list = ref([])
const userCountMap = ref({})

const dialogVisible = ref(false)
const editing = ref(false)
const form = ref({ id: null, name: '', district: '', address: '' })

const filteredList = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return list.value
  return list.value.filter(
    c =>
      (c.name || '').toLowerCase().includes(kw) ||
      (c.district || '').toLowerCase().includes(kw)
  )
})

onMounted(() => {
  loadList()
})

async function loadList() {
  loading.value = true
  try {
    const res = await getCommunities()
    list.value = res.data?.data || []
    await loadUserCount()
  } catch (e) {
    ElMessage.error('加载社区列表失败')
  } finally {
    loading.value = false
  }
}

// 统计每个社区的归属用户数（用户列表在前端聚合）
async function loadUserCount() {
  try {
    const res = await getUserList()
    const users = res.data?.data || []
    const map = {}
    users.forEach(u => {
      if (u.communityId != null) {
        map[u.communityId] = (map[u.communityId] || 0) + 1
      }
    })
    userCountMap.value = map
    list.value = list.value.map(c => ({ ...c, userCount: map[c.id] || 0 }))
  } catch (e) {
    // 统计失败不影响主列表
  }
}

function openCreate() {
  editing.value = false
  form.value = { id: null, name: '', district: '', address: '' }
  dialogVisible.value = true
}

function openEdit(row) {
  editing.value = true
  form.value = { id: row.id, name: row.name, district: row.district || '', address: row.address || '' }
  dialogVisible.value = true
}

async function handleSave() {
  if (!form.value.name.trim()) {
    ElMessage.warning('请填写社区名称')
    return
  }
  saving.value = true
  try {
    const payload = {
      id: form.value.id,
      name: form.value.name.trim(),
      district: form.value.district.trim(),
      address: form.value.address.trim()
    }
    const res = editing.value
      ? await updateCommunityRecord(payload)
      : await saveCommunity(payload)
    if (res.data?.code === 200) {
      ElMessage.success(editing.value ? '社区已更新' : '社区已新增')
      dialogVisible.value = false
      await loadList()
    } else {
      ElMessage.error(res.data?.message || '保存失败')
    }
  } catch (e) {
    ElMessage.error('保存失败，请重试')
  } finally {
    saving.value = false
  }
}

async function handleDelete(row) {
  try {
    await ElMessageBox.confirm(
      `确定删除社区「${row.name}」吗？删除后小程序与服务商端将不再显示该小区。`,
      '删除确认',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }
    )
  } catch (e) {
    return
  }
  try {
    const res = await deleteCommunity(row.id)
    if (res.data?.code === 200) {
      ElMessage.success('社区已删除')
      await loadList()
    } else {
      ElMessage.error(res.data?.message || '删除失败')
    }
  } catch (e) {
    ElMessage.error('删除失败，请重试')
  }
}
</script>

<style scoped>
.community-management {
  max-width: 1200px;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}
</style>
