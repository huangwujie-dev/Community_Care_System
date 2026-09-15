<template>
  <div class="user-management-page">
    <!-- 查询过滤区 -->
    <el-card shadow="never" class="filter-card">
      <div class="filter-bar">
        <el-input
          v-model="searchKeyword"
          placeholder="姓名/手机号"
          clearable
          style="width: 220px"
        />
        <el-select v-model="statusFilter" placeholder="全部状态" clearable style="width: 140px">
          <el-option label="正常" value="normal" />
          <el-option label="待认证" value="pending" />
          <el-option label="已冻结" value="frozen" />
        </el-select>
        <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
        <el-button style="margin-left: auto" :icon="Plus" type="default">新增用户</el-button>
      </div>
    </el-card>

    <!-- 用户列表 -->
    <el-card shadow="hover" class="table-card">
      <template #header>
        <div class="card-header">
          <span>老人用户列表</span>
        </div>
      </template>
      <el-table :data="userList" stripe style="width: 100%">
        <el-table-column prop="name" label="姓名" />
        <el-table-column prop="phone" label="手机号" />
        <el-table-column prop="age" label="年龄" />
        <el-table-column prop="family" label="家属" />
        <el-table-column prop="status" label="状态">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" effect="light" round>
              {{ statusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120">
          <template #default="{ row }">
            <el-button link type="primary" @click="handleAction(row)">
              {{ row.status === 'pending' ? '审核' : '查看' }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { Search, Plus } from '@element-plus/icons-vue'

const searchKeyword = ref('')
const statusFilter = ref('')

// Mock 用户数据，后续替换为 axios 请求
// import axios from 'axios'
const userList = ref([
  { name: '王建国', phone: '13812341234', age: 78, family: '王小明', status: 'normal' },
  { name: '李秀兰', phone: '13956785678', age: 82, family: '—', status: 'pending' },
  { name: '张德顺', phone: '13790129012', age: 75, family: '张丽丽', status: 'normal' }
])

const statusType = (status) => {
  const map = { normal: 'success', pending: 'warning', frozen: 'info' }
  return map[status]
}

const statusText = (status) => {
  const map = { normal: '正常', pending: '待认证', frozen: '已冻结' }
  return map[status]
}

const handleSearch = () => {
  // TODO: 调用后端接口进行搜索
  // const res = await axios.get('/api/admin/users', { params: { keyword: searchKeyword.value, status: statusFilter.value } })
  // userList.value = res.data.list
}

const handleAction = (row) => {
  // TODO: 跳转详情或打开审核弹窗
  console.log('操作', row)
}

onMounted(() => {
  // TODO: 初始化加载用户列表
  // const res = await axios.get('/api/admin/users')
  // userList.value = res.data.list
})
</script>

<style scoped>
.filter-card {
  margin-bottom: 24px;
  border-radius: 12px;
}

.filter-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.table-card {
  border-radius: 12px;
}

.card-header {
  font-weight: 600;
}
</style>
