<template>
  <div class="user-management-page">
    <!-- 筛选 -->
    <el-card shadow="never" class="filter-card">
      <div class="filter-bar">
        <el-input
          v-model="keyword"
          placeholder="姓名 / 手机号 / 身份证号"
          clearable
          style="width: 230px"
        />
        <el-select v-model="roleFilter" placeholder="全部身份" clearable style="width: 120px">
          <el-option label="老人" :value="1" />
          <el-option label="家属" :value="2" />
        </el-select>
        <el-select v-model="statusFilter" placeholder="全部状态" clearable style="width: 120px">
          <el-option label="正常" :value="1" />
          <el-option label="待认证" :value="2" />
          <el-option label="已禁用" :value="0" />
        </el-select>
        <el-button type="primary" :icon="Search" @click="loadUsers">查询</el-button>
        <el-button :icon="Refresh" @click="handleReset">重置</el-button>
      </div>
    </el-card>

    <!-- 列表 -->
    <el-card shadow="hover" class="table-card">
      <template #header>
        <div class="card-header">
          <span>老人 / 家属账号</span>
          <span class="card-hint">共 {{ filteredList.length }} 个账号，可修改资料与账号状态</span>
        </div>
      </template>

      <el-table v-loading="loading" :data="pagedList" stripe style="width: 100%">
        <el-table-column label="头像" width="70" align="center">
          <template #default="{ row }">
            <el-avatar :size="36" :src="avatarUrl(row.avatar)">
              {{ (row.realName || '?').slice(0, 1) }}
            </el-avatar>
          </template>
        </el-table-column>
        <el-table-column prop="realName" label="姓名" width="90" show-overflow-tooltip>
          <template #default="{ row }">{{ row.realName || '—' }}</template>
        </el-table-column>
        <el-table-column prop="phone" label="账号（手机号）" width="125" />
        <el-table-column label="性别" width="60">
          <template #default="{ row }">{{ genderText(row.gender) }}</template>
        </el-table-column>
        <el-table-column label="身份证号" min-width="170">
          <template #default="{ row }">
            <span class="mono">{{ row.idCard || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="身份" width="70">
          <template #default="{ row }">
            <el-tag :type="row.role === 1 ? 'warning' : 'success'" effect="plain" round>
              {{ row.role === 1 ? '老人' : '家属' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="所属社区" min-width="110" show-overflow-tooltip>
          <template #default="{ row }">{{ communityName(row.communityId) }}</template>
        </el-table-column>
        <el-table-column label="详细地址" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">{{ row.address || '—' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="80">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" effect="light" round>{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="row.status === 2" link type="success" @click="changeStatus(row, 1)">审核通过</el-button>
            <el-button
              v-else
              link
              :type="row.status === 1 ? 'danger' : 'success'"
              @click="changeStatus(row, row.status === 1 ? 0 : 1)"
            >{{ row.status === 1 ? '禁用' : '启用' }}</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-footer">
        <span class="pager-info">共 {{ filteredList.length }} 条 · 第 {{ pageNum }} / {{ totalPages }} 页</span>
        <el-pagination
          v-model:current-page="pageNum"
          :page-size="PAGE_SIZE"
          :total="filteredList.length"
          layout="prev, next"
          background
        />
      </div>
    </el-card>

    <!-- 编辑弹窗 -->
    <el-dialog v-model="editVisible" title="编辑用户资料" width="520px" :close-on-click-modal="false">
      <el-form ref="editFormRef" :model="editForm" :rules="rules" label-width="106px">
        <el-form-item label="姓名" prop="realName">
          <el-input v-model="editForm.realName" maxlength="20" placeholder="请输入姓名" />
        </el-form-item>
        <el-form-item label="账号（手机号）" prop="phone">
          <el-input v-model="editForm.phone" maxlength="11" placeholder="11 位手机号，登录用" />
        </el-form-item>
        <el-form-item label="身份证号" prop="idCard">
          <el-input v-model="editForm.idCard" maxlength="18" placeholder="18 位身份证号" />
        </el-form-item>
        <el-form-item label="性别">
          <el-radio-group v-model="editForm.gender">
            <el-radio :value="0">未填写</el-radio>
            <el-radio :value="1">男</el-radio>
            <el-radio :value="2">女</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="所属社区">
          <el-select v-model="editForm.communityId" placeholder="未分配" clearable style="width: 100%">
            <el-option v-for="c in communities" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="详细地址">
          <el-input v-model="editForm.address" maxlength="120" placeholder="楼栋单元门牌，如：3栋2单元501" />
        </el-form-item>
        <el-form-item label="账号状态">
          <el-select v-model="editForm.status" style="width: 100%">
            <el-option label="正常" :value="1" />
            <el-option label="待认证" :value="2" />
            <el-option label="已禁用" :value="0" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitEdit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { Search, Refresh } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { getUserList, updateUser, getCommunities, FILE_BASE } from '../api'

/** 账号状态：0 禁用 / 1 正常 / 2 待认证（与 care_user.status 一致） */
const STATUS_DISABLED = 0
const STATUS_NORMAL = 1
const STATUS_PENDING = 2

const keyword = ref('')
const roleFilter = ref(null)
const statusFilter = ref(null)
const loading = ref(false)
const saving = ref(false)
const users = ref([])
const communities = ref([])

const pageNum = ref(1)
/** 每页条数固定，不提供下拉切换（只保留左右翻页） */
const PAGE_SIZE = 10

const statusType = (s) => ({ [STATUS_NORMAL]: 'success', [STATUS_PENDING]: 'warning', [STATUS_DISABLED]: 'danger' })[s] || 'info'
const statusText = (s) => ({ [STATUS_NORMAL]: '正常', [STATUS_PENDING]: '待认证', [STATUS_DISABLED]: '已禁用' })[s] || '未知'
const genderText = (g) => ({ 1: '男', 2: '女' })[g] || '未填写'

/** 头像存相对路径（/upload/avatar/...），PC 走网关 /api 前缀访问 */
function avatarUrl(avatar) {
  if (!avatar) return ''
  if (/^https?:\/\//i.test(avatar)) return avatar
  return FILE_BASE + avatar
}

function communityName(id) {
  if (id == null) return '未分配'
  const c = communities.value.find((x) => x.id === id)
  return c ? c.name : `社区${id}`
}

/** 前端过滤 + 分页（用户量小，一次拉全量比每翻页打接口更快） */
const filteredList = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  const role = roleFilter.value
  const status = statusFilter.value
  return users.value.filter((u) => {
    if (role != null && u.role !== role) return false
    if (status != null && u.status !== status) return false
    if (!kw) return true
    return [u.realName, u.phone, u.idCard]
      .some((v) => String(v || '').toLowerCase().includes(kw))
  })
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredList.value.length / PAGE_SIZE)))

const pagedList = computed(() => {
  const start = (pageNum.value - 1) * PAGE_SIZE
  return filteredList.value.slice(start, start + PAGE_SIZE)
})

/** 筛选或数据变化导致页码越界时，回到最后一页 */
watch(totalPages, (tp) => {
  if (pageNum.value > tp) pageNum.value = tp
})

async function loadUsers() {
  loading.value = true
  try {
    const res = await getUserList()
    if (res.data.code !== 200) {
      ElMessage.error(res.data.message || '加载用户失败')
      return
    }
    const data = res.data.data
    const list = Array.isArray(data) ? data : (data && data.records) || []
    // 本页只处理老人(1)与家属(2)，服务商见「服务管理 → 服务商管理」
    users.value = list.filter((u) => u.role === 1 || u.role === 2)
    pageNum.value = 1
  } catch (e) {
    console.error('[用户管理] 加载失败', e)
    ElMessage.error('加载用户失败')
  } finally {
    loading.value = false
  }
}

async function loadCommunities() {
  try {
    const res = await getCommunities()
    if (res.data.code === 200) communities.value = res.data.data || []
  } catch (e) {
    console.warn('[用户管理] 社区列表加载失败', e)
  }
}

function handleReset() {
  keyword.value = ''
  roleFilter.value = null
  statusFilter.value = null
  pageNum.value = 1
}

// ==================== 编辑 ====================
const editVisible = ref(false)
const editFormRef = ref(null)
const editForm = reactive({
  id: null,
  realName: '',
  phone: '',
  idCard: '',
  gender: 0,
  communityId: null,
  address: '',
  status: STATUS_NORMAL
})

const rules = {
  phone: [
    { required: true, message: '请输入手机号', trigger: 'blur' },
    { pattern: /^1\d{10}$/, message: '手机号格式不正确', trigger: 'blur' }
  ],
  idCard: [
    { pattern: /^\d{17}[\dXx]$/, message: '身份证号为 18 位（末位可为 X）', trigger: 'blur' }
  ]
}

function openEdit(row) {
  editForm.id = row.id
  editForm.realName = row.realName || ''
  editForm.phone = row.phone || ''
  editForm.idCard = row.idCard || ''
  editForm.gender = row.gender ?? 0
  editForm.communityId = row.communityId ?? null
  editForm.address = row.address || ''
  editForm.status = row.status
  editVisible.value = true
}

async function submitEdit() {
  const valid = await editFormRef.value.validate().catch(() => false)
  if (!valid) return

  saving.value = true
  try {
    const res = await updateUser({
      id: editForm.id,
      realName: editForm.realName,
      phone: editForm.phone,
      idCard: editForm.idCard || null,
      gender: editForm.gender,
      communityId: editForm.communityId,
      address: editForm.address ? editForm.address.trim() : '',
      status: editForm.status
    })
    if (res.data.code === 200) {
      ElMessage.success('已保存')
      editVisible.value = false
      await loadUsers()
    } else {
      ElMessage.error(res.data.message || '保存失败')
    }
  } catch (e) {
    // 手机号唯一索引冲突等业务错误，后端已在 message 里说明
    ElMessage.error(e?.response?.data?.message || '保存失败')
  } finally {
    saving.value = false
  }
}

/** 快捷改状态（审核通过 / 禁用 / 启用） */
async function changeStatus(row, status) {
  try {
    const res = await updateUser({ id: row.id, status })
    if (res.data.code === 200) {
      ElMessage.success('操作成功')
      await loadUsers()
    } else {
      ElMessage.error(res.data.message || '操作失败')
    }
  } catch (e) {
    ElMessage.error(e?.response?.data?.message || '操作失败')
  }
}

onMounted(() => {
  loadCommunities()
  loadUsers()
})
</script>

<style scoped>
.filter-card { margin-bottom: 24px; border-radius: 12px; }
.filter-bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.table-card { border-radius: 12px; }
.card-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  font-weight: 600;
}
.card-hint {
  font-size: 12px;
  font-weight: 400;
  color: var(--care-text-secondary);
}
.mono {
  font-family: Menlo, Consolas, monospace;
  font-size: 13px;
  letter-spacing: 0.3px;
}
.table-footer {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
}

.pager-info {
  font-size: 13px;
  color: var(--care-text-secondary, #909399);
}
</style>
