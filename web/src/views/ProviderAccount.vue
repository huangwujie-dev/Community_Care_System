<template>
  <div class="provider-account-page">
    <el-card shadow="hover">
      <template #header>
        <div class="card-header">
          <span>账户信息</span>
        </div>
      </template>
      <el-form :model="form" label-position="top" class="account-form">
        <el-form-item label="机构名称">
          <el-input v-model="form.orgName" placeholder="请输入机构名称" />
        </el-form-item>
        <el-form-item label="统一社会信用代码">
          <el-input v-model="form.creditCode" placeholder="请输入统一社会信用代码" />
        </el-form-item>
        <el-form-item label="联系人">
          <el-input v-model="form.contact" placeholder="请输入联系人" />
        </el-form-item>
        <el-form-item label="联系电话">
          <el-input v-model="form.phone" placeholder="请输入联系电话" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleSave">保存</el-button>
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<script setup>
import { reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { getAuth } from '../auth'
import { getProviderDetail, updateProvider } from '../api'

const form = reactive({
  id: null,
  orgName: '',
  creditCode: '',
  contact: '',
  phone: ''
})

async function loadAccount() {
  const auth = getAuth()
  const providerId = auth?.providerId
  if (!providerId) return
  try {
    const res = await getProviderDetail(providerId)
    if (res.data.code === 200) {
      const p = res.data.data || {}
      form.id = p.id
      form.orgName = p.orgName || ''
      form.creditCode = p.orgCode || ''
      form.contact = p.contactName || ''
      form.phone = p.contactPhone || ''
    }
  } catch (e) { /* ignore */ }
}

const handleSave = async () => {
  try {
    const res = await updateProvider({
      id: form.id,
      orgName: form.orgName,
      orgCode: form.creditCode,
      contactName: form.contact,
      contactPhone: form.phone
    })
    if (res.data.code === 200) {
      ElMessage.success('保存成功')
    } else {
      ElMessage.error(res.data.message || '保存失败')
    }
  } catch (e) {
    ElMessage.error('保存失败')
  }
}

onMounted(loadAccount)
</script>

<style scoped>
.card-header {
  font-weight: 600;
}

.account-form {
  max-width: 600px;
}
</style>
