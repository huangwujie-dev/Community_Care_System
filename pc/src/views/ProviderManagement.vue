<template>
  <div class="provider-management-page">
    <!-- 筛选 -->
    <el-card shadow="never" class="filter-card">
      <div class="filter-bar">
        <el-input
          v-model="keyword"
          placeholder="账号 / 机构名称 / 联系人"
          clearable
          style="width: 230px"
        />
        <el-select v-model="statusFilter" placeholder="全部资质状态" clearable style="width: 140px">
          <el-option label="待审核" :value="0" />
          <el-option label="已通过" :value="1" />
          <el-option label="已拒绝" :value="2" />
          <el-option label="补充材料" :value="3" />
        </el-select>
        <el-button type="primary" :icon="Search" @click="loadData">查询</el-button>
        <el-button :icon="Refresh" @click="handleReset">重置</el-button>
      </div>
    </el-card>

    <!-- 列表 -->
    <el-card shadow="hover" class="table-card">
      <template #header>
        <div class="card-header">
          <span>服务商账号</span>
          <span class="card-hint">共 {{ filteredList.length }} 个服务商，可修改登录账号与机构资料</span>
        </div>
      </template>

      <el-table v-loading="loading" :data="pagedList" stripe style="width: 100%">
        <el-table-column label="头像" width="70" align="center">
          <template #default="{ row }">
            <el-avatar :size="36" :src="avatarUrl(row.avatar)">
              {{ (row.orgName || '?').slice(0, 1) }}
            </el-avatar>
          </template>
        </el-table-column>
        <el-table-column prop="phone" label="登录账号" width="125">
          <template #default="{ row }">{{ row.phone || '—' }}</template>
        </el-table-column>
        <el-table-column prop="orgName" label="机构名称" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">{{ row.orgName || '—' }}</template>
        </el-table-column>
        <el-table-column prop="contactName" label="联系人" width="85">
          <template #default="{ row }">{{ row.contactName || '—' }}</template>
        </el-table-column>
        <el-table-column prop="contactPhone" label="联系电话" width="120">
          <template #default="{ row }">{{ row.contactPhone || '—' }}</template>
        </el-table-column>
        <el-table-column prop="serviceArea" label="服务区域" min-width="130" show-overflow-tooltip>
          <template #default="{ row }">{{ row.serviceArea || '—' }}</template>
        </el-table-column>
        <el-table-column label="资质状态" width="90">
          <template #default="{ row }">
            <el-tag :type="qualType(row.providerStatus)" effect="light" round>
              {{ qualText(row.providerStatus) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="账号状态" width="80">
          <template #default="{ row }">
            <el-tag :type="row.userStatus === 1 ? 'success' : 'danger'" effect="plain" round>
              {{ row.userStatus === 1 ? '正常' : '已禁用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="110" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button
              link
              :type="row.userStatus === 1 ? 'danger' : 'success'"
              @click="toggleAccount(row)"
            >{{ row.userStatus === 1 ? '禁用' : '启用' }}</el-button>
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

    <!-- 编辑弹窗：账号信息 + 机构资料 -->
    <el-dialog v-model="editVisible" title="编辑服务商" width="560px" :close-on-click-modal="false">
      <el-form ref="editFormRef" :model="editForm" :rules="rules" label-width="130px">
        <el-divider content-position="left">登录账号</el-divider>
        <el-form-item label="登录账号" prop="phone">
          <el-input v-model="editForm.phone" maxlength="20" placeholder="手机号或账号名，如 provider" />
        </el-form-item>

        <el-divider content-position="left">机构资料</el-divider>
        <el-form-item label="机构名称" prop="orgName">
          <el-input v-model="editForm.orgName" maxlength="50" placeholder="请输入机构名称" />
        </el-form-item>
        <el-form-item label="统一社会信用代码">
          <el-input v-model="editForm.orgCode" maxlength="30" placeholder="选填" />
        </el-form-item>
        <el-form-item label="联系人">
          <el-input v-model="editForm.contactName" maxlength="20" placeholder="选填" />
        </el-form-item>
        <el-form-item label="联系电话">
          <el-input v-model="editForm.contactPhone" maxlength="20" placeholder="选填" />
        </el-form-item>
        <el-form-item label="服务区域">
          <el-input v-model="editForm.serviceArea" maxlength="100" placeholder="如：幸福里社区、阳光花园社区" />
        </el-form-item>
        <el-form-item label="机构地址">
          <el-input v-model="editForm.address" maxlength="100" placeholder="选填" />
        </el-form-item>

        <el-alert
          type="info"
          :closable="false"
          show-icon
          title="资质审核状态由「服务管理 → 服务商审核」维护，本页不修改"
        />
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
import { getUserList, updateUser, getProviderList, updateProvider, FILE_BASE } from '../api'

const PROVIDER_ROLE = 3
/** care_provider.status：0 待审核 / 1 已通过 / 2 已拒绝 / 3 补充材料 */
const QUAL_MAP = {
  0: { text: '待审核', type: 'warning' },
  1: { text: '已通过', type: 'success' },
  2: { text: '已拒绝', type: 'danger' },
  3: { text: '补充材料', type: 'info' }
}
const qualText = (s) => QUAL_MAP[s]?.text || '未建档'
const qualType = (s) => QUAL_MAP[s]?.type || 'info'

const keyword = ref('')
const statusFilter = ref(null)
const loading = ref(false)
const saving = ref(false)
const providers = ref([])

const pageNum = ref(1)
/** 每页条数固定，不提供下拉切换（只保留左右翻页） */
const PAGE_SIZE = 10

function avatarUrl(avatar) {
  if (!avatar) return ''
  if (/^https?:\/\//i.test(avatar)) return avatar
  return FILE_BASE + avatar
}

const filteredList = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  const status = statusFilter.value
  return providers.value.filter((p) => {
    if (status != null && p.providerStatus !== status) return false
    if (!kw) return true
    return [p.phone, p.orgName, p.contactName]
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

/**
 * 服务商 = 登录账号（care_user role=3）+ 机构资料（care_provider）。
 * 两个服务分开取：账号在 user 服务，机构在 provider 服务，任一失败另一半仍展示。
 */
async function loadData() {
  loading.value = true
  try {
    const [userRes, providerRes] = await Promise.allSettled([
      getUserList({ role: PROVIDER_ROLE }),
      getProviderList()
    ])

    // 后端已支持 role 过滤，这里再滤一次：老版本后端会忽略 role 参数返回全部用户
    const accounts = pickList(userRes.status === 'fulfilled' ? userRes.value : null)
      .filter((u) => u.role === PROVIDER_ROLE)
    const orgs = pickList(providerRes.status === 'fulfilled' ? providerRes.value : null)
    const orgMap = new Map(orgs.map((o) => [o.id, o]))

    providers.value = accounts.map((u) => {
      const org = u.providerId != null ? orgMap.get(u.providerId) : null
      return {
        userId: u.id,
        providerId: u.providerId,
        avatar: u.avatar,
        phone: u.phone,
        userStatus: u.status,
        // 账号上的 realName 存的是机构名；机构表存在时以机构表为准
        orgName: org?.orgName || u.realName || '',
        orgCode: org?.orgCode || '',
        contactName: org?.contactName || '',
        contactPhone: org?.contactPhone || '',
        serviceArea: org?.serviceArea || '',
        address: org?.address || '',
        providerStatus: org ? org.status : null
      }
    })

    if (userRes.status === 'rejected' || providerRes.status === 'rejected') {
      ElMessage.warning('部分数据加载失败，信息可能不完整')
    }
    pageNum.value = 1
  } catch (e) {
    console.error('[服务商管理] 加载失败', e)
    ElMessage.error('加载服务商失败')
  } finally {
    loading.value = false
  }
}

/** 兼容「数组」与分页对象两种返回 */
function pickList(res) {
  const body = res && res.data
  if (!body || body.code !== 200) return []
  const data = body.data
  if (Array.isArray(data)) return data
  if (data && Array.isArray(data.records)) return data.records
  return []
}

function handleReset() {
  keyword.value = ''
  statusFilter.value = null
  pageNum.value = 1
}

// ==================== 编辑 ====================
const editVisible = ref(false)
const editFormRef = ref(null)
const editForm = reactive({
  userId: null,
  providerId: null,
  phone: '',
  orgName: '',
  orgCode: '',
  contactName: '',
  contactPhone: '',
  serviceArea: '',
  address: ''
})

const rules = {
  // 服务商登录账号可能是手机号（如 13800001111）也可能是账号名（如 provider），不做手机号强校验
  phone: [
    { required: true, message: '请输入登录账号', trigger: 'blur' },
    { min: 3, max: 20, message: '账号长度 3-20 位', trigger: 'blur' }
  ],
  orgName: [{ required: true, message: '请输入机构名称', trigger: 'blur' }]
}

function openEdit(row) {
  editForm.userId = row.userId
  editForm.providerId = row.providerId
  editForm.phone = row.phone || ''
  editForm.orgName = row.orgName || ''
  editForm.orgCode = row.orgCode || ''
  editForm.contactName = row.contactName || ''
  editForm.contactPhone = row.contactPhone || ''
  editForm.serviceArea = row.serviceArea || ''
  editForm.address = row.address || ''
  editVisible.value = true
}

async function submitEdit() {
  const valid = await editFormRef.value.validate().catch(() => false)
  if (!valid) return

  saving.value = true
  try {
    // 账号资料在 user 服务
    const userRes = await updateUser({ id: editForm.userId, phone: editForm.phone })
    if (userRes.data.code !== 200) {
      ElMessage.error(userRes.data.message || '账号保存失败')
      return
    }

    // 机构资料在 provider 服务；没有关联机构时跳过（不能凭空建机构）
    if (editForm.providerId != null) {
      const providerRes = await updateProvider({
        id: editForm.providerId,
        orgName: editForm.orgName,
        orgCode: editForm.orgCode,
        contactName: editForm.contactName,
        contactPhone: editForm.contactPhone,
        serviceArea: editForm.serviceArea,
        address: editForm.address
      })
      if (providerRes.data.code !== 200) {
        ElMessage.error(providerRes.data.message || '机构资料保存失败')
        return
      }
    }

    ElMessage.success(editForm.providerId != null ? '已保存' : '账号已保存（该账号未关联机构）')
    editVisible.value = false
    await loadData()
  } catch (e) {
    ElMessage.error(e?.response?.data?.message || '保存失败')
  } finally {
    saving.value = false
  }
}

/** 禁用 / 启用服务商登录账号 */
async function toggleAccount(row) {
  const next = row.userStatus === 1 ? 0 : 1
  try {
    const res = await updateUser({ id: row.userId, status: next })
    if (res.data.code === 200) {
      ElMessage.success(next === 1 ? '已启用' : '已禁用')
      await loadData()
    } else {
      ElMessage.error(res.data.message || '操作失败')
    }
  } catch (e) {
    ElMessage.error(e?.response?.data?.message || '操作失败')
  }
}

onMounted(loadData)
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
.table-footer {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
}
.pager-info {
  font-size: 13px;
  color: var(--care-text-secondary);
}
</style>
