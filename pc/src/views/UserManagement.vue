<template>
  <div class="user-management-page">
    <el-card shadow="never" class="filter-card">
      <div class="filter-bar">
        <el-input v-model="searchKeyword" placeholder="姓名/手机号" clearable style="width: 220px" />
        <el-select v-model="statusFilter" placeholder="全部状态" clearable style="width: 140px">
          <el-option label="正常" value="normal" />
          <el-option label="待认证" value="pending" />
          <el-option label="已禁用" value="frozen" />
        </el-select>
        <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
      </div>
    </el-card>

    <el-card shadow="hover" class="table-card">
      <template #header>
        <div class="card-header"><span>老人用户列表</span></div>
      </template>
      <el-table v-loading="loading" :data="filteredList" stripe style="width: 100%">
        <el-table-column prop="name" label="姓名" />
        <el-table-column prop="phone" label="手机号" />
        <el-table-column prop="roleName" label="身份" width="90" />
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" effect="light" round>{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120">
          <template #default="{ row }">
            <el-button v-if="row.status === 'pending'" link type="success" @click="approve(row)">审核通过</el-button>
            <el-button v-else link type="primary" @click="toggle(row)">{{ row.status === 'frozen' ? '启用' : '禁用' }}</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { Search } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { getUserList, updateUser } from '../api'

const searchKeyword = ref('')
const statusFilter = ref('')
const loading = ref(false)
const userList = ref([])

const statusType = (s) => ({ normal: 'success', pending: 'warning', frozen: 'info' })[s] || 'info'
const statusText = (s) => ({ normal: '正常', pending: '待认证', frozen: '已禁用' })[s] || '未知'

const filteredList = computed(() => {
  let list = userList.value
  const kw = searchKeyword.value.trim()
  if (kw) {
    list = list.filter(u => (u.name || '').includes(kw) || (u.phone || '').includes(kw))
  }
  if (statusFilter.value) {
    list = list.filter(u => u.status === statusFilter.value)
  }
  return list
})

async function loadUsers() {
  loading.value = true
  try {
    const res = await getUserList()
    if (res.data.code === 200) {
      userList.value = (res.data.data || [])
        .filter(u => u.role === 1 || u.role === 2)
        .map(u => ({
          id: u.id,
          name: u.realName || '-',
          phone: u.phone,
          roleName: u.role === 1 ? '老人' : '家属',
          rawStatus: u.status,
          status: u.status === 1 ? 'normal' : (u.status === 2 ? 'pending' : 'frozen')
        }))
    }
  } catch (e) {
    ElMessage.error('加载用户失败')
  } finally {
    loading.value = false
  }
}

const handleSearch = () => {}

async function approve(row) {
  await updateStatus(row, 1)
}

async function toggle(row) {
  await updateStatus(row, row.rawStatus === 0 ? 1 : 0)
}

async function updateStatus(row, status) {
  try {
    const res = await updateUser({ id: row.id, status })
    if (res.data.code === 200) {
      ElMessage.success('操作成功')
      await loadUsers()
    } else {
      ElMessage.error(res.data.message || '操作失败')
    }
  } catch (e) {
    ElMessage.error('操作失败')
  }
}

onMounted(loadUsers)
</script>

<style scoped>
.filter-card { margin-bottom: 24px; border-radius: 12px; }
.filter-bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.table-card { border-radius: 12px; }
.card-header { font-weight: 600; }
</style>
