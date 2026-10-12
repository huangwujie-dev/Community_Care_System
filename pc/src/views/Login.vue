<template>
  <div class="login-page">
    <div class="login-card">
      <div class="login-header">
        <div class="brand-logo">
          <el-icon size="28"><FirstAidKit /></el-icon>
        </div>
        <h1 class="login-title">智慧养老平台</h1>
        <p class="login-subtitle">社区智慧养老服务平台管理系统</p>
      </div>

      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        class="login-form"
        label-position="top"
      >
        <el-form-item prop="phone">
          <el-input
            v-model="form.phone"
            placeholder="请输入登录账号"
            :prefix-icon="User"
            size="large"
          />
        </el-form-item>
        <el-form-item prop="password">
          <el-input
            v-model="form.password"
            type="password"
            placeholder="请输入密码"
            :prefix-icon="Lock"
            size="large"
            show-password
            @keyup.enter="handleLogin"
          />
        </el-form-item>

        <el-button
          type="primary"
          size="large"
          class="login-btn"
          :loading="loading"
          @click="handleLogin"
        >
          登 录
        </el-button>
      </el-form>

      <div class="login-tips">
        <p>测试账号：</p>
        <p>平台管理员：<span class="tip-account">admin / 123456</span></p>
        <p>服务商管理员：<span class="tip-account">provider / 123456</span></p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { FirstAidKit, User, Lock } from '@element-plus/icons-vue'
import { login as loginApi } from '../api'
import { saveAuth } from '../auth'

const router = useRouter()
const formRef = ref()
const loading = ref(false)

const form = reactive({
  phone: '',
  password: ''
})

const rules = {
  phone: [{ required: true, message: '请输入登录账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}

async function handleLogin() {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid) return

    loading.value = true
    try {
      const res = await loginApi(form)
      if (res.data.code === 200) {
        const user = res.data.data
        saveAuth(user)
        ElMessage.success('登录成功')

        // 根据角色跳转
        if (user.role === 9) {
          router.push('/admin/dashboard')
        } else if (user.role === 3) {
          router.push('/provider/dashboard')
        }
      } else {
        ElMessage.error(res.data.message || '登录失败')
      }
    } catch (err) {
      const msg = err.response?.data?.message || '网络异常，请稍后重试'
      ElMessage.error(msg)
    } finally {
      loading.value = false
    }
  })
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #0d9488 0%, #14b8a6 50%, #0f766e 100%);
}

.login-card {
  width: min(400px, calc(100vw - 32px));
  background: #ffffff;
  border-radius: 16px;
  padding: 48px 40px 40px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.15);
}

.login-header {
  text-align: center;
  margin-bottom: 32px;
}

.brand-logo {
  width: 56px;
  height: 56px;
  border-radius: 14px;
  background-color: var(--care-primary);
  color: #ffffff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.login-title {
  font-size: 24px;
  font-weight: 700;
  color: var(--care-text);
  margin: 0 0 8px;
}

.login-subtitle {
  font-size: 14px;
  color: var(--care-text-secondary);
  margin: 0;
}

.login-form {
  margin-bottom: 24px;
}

.login-btn {
  width: 100%;
}

.login-tips {
  background-color: #f5f5f4;
  border-radius: 8px;
  padding: 16px;
  font-size: 13px;
  color: var(--care-text-secondary);
  line-height: 1.8;
}

.login-tips p {
  margin: 0;
}

.tip-account {
  font-weight: 600;
  color: var(--care-primary);
}
</style>
