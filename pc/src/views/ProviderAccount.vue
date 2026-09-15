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
// import axios from 'axios'

const form = reactive({
  orgName: '安心助餐服务中心',
  creditCode: '91350100M0001ABCDE',
  contact: '陈经理',
  phone: '13822222222'
})

const handleSave = async () => {
  // TODO: 调用保存账户信息接口
  // await axios.post('/api/provider/account', form)
}

onMounted(() => {
  // TODO: 加载账户信息
  // const res = await axios.get('/api/provider/account')
  // Object.assign(form, res.data)
})
</script>

<style scoped>
.card-header {
  font-weight: 600;
}

.account-form {
  max-width: 600px;
}
</style>
