<template>
  <div class="register-page">
    <el-card shadow="always" class="register-card">
      <template #header>
        <div class="card-header">
          <span class="title">服务商入驻申请</span>
        </div>
      </template>

      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <el-form-item label="机构名称" prop="orgName">
          <el-input v-model="form.orgName" placeholder="请输入机构名称" />
        </el-form-item>
        <el-form-item label="统一社会信用代码" prop="orgCode">
          <el-input v-model="form.orgCode" placeholder="请输入统一社会信用代码" />
        </el-form-item>
        <el-form-item label="联系人" prop="contactName">
          <el-input v-model="form.contactName" placeholder="请输入联系人姓名" />
        </el-form-item>
        <el-form-item label="联系电话" prop="contactPhone">
          <el-input v-model="form.contactPhone" placeholder="请输入联系电话" />
        </el-form-item>
        <el-form-item label="机构地址" prop="address">
          <el-input v-model="form.address" placeholder="请输入机构地址" />
        </el-form-item>
        <el-divider content-position="left">登录账号</el-divider>
        <el-form-item label="登录手机号" prop="phone">
          <el-input v-model="form.phone" placeholder="用于登录后台的手机号" />
        </el-form-item>
        <el-form-item label="登录密码" prop="password">
          <el-input v-model="form.password" type="password" show-password placeholder="请设置登录密码" />
        </el-form-item>

        <el-button type="primary" class="submit-btn" :loading="submitting" @click="handleSubmit">
          提交申请
        </el-button>
        <el-button text class="back-btn" @click="goLogin">返回登录</el-button>
      </el-form>
    </el-card>
  </div>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { registerProvider } from '../api'

const router = useRouter()
const submitting = ref(false)
const formRef = ref()
const form = reactive({
  orgName: '',
  orgCode: '',
  contactName: '',
  contactPhone: '',
  address: '',
  phone: '',
  password: ''
})

const rules = {
  orgName: [{ required: true, message: '请输入机构名称', trigger: 'blur' }],
  contactPhone: [{ required: true, message: '请输入联系电话', trigger: 'blur' }],
  phone: [{ required: true, message: '请输入登录手机号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入登录密码', trigger: 'blur' }]
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid) return
    submitting.value = true
    try {
      const res = await registerProvider({ ...form })
      if (res.data.code === 200) {
        ElMessage.success('申请已提交，请等待平台审核')
        setTimeout(() => router.push('/login'), 1500)
      } else {
        ElMessage.error(res.data.message || '提交失败')
      }
    } catch (err) {
      ElMessage.error(err.response?.data?.message || '提交失败')
    } finally {
      submitting.value = false
    }
  })
}

function goLogin() {
  router.push('/login')
}
</script>

<style scoped>
.register-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--care-bg, #f5f7f6);
  padding: 24px;
}

.register-card {
  width: min(480px, calc(100vw - 32px));
  max-width: 100%;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: center;
}

.title {
  font-size: 18px;
  font-weight: 600;
}

.submit-btn {
  width: 100%;
  margin-top: 8px;
}

.back-btn {
  width: 100%;
  margin-top: 8px;
  margin-left: 0;
}
</style>
