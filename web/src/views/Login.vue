<template>
  <div class="login-page">
    <!-- 右侧白色登录卡片：与背景插画右侧留白区对齐 -->
    <div class="login-card">
      <div class="login-header">
        <h1 class="login-title">智慧养老平台</h1>
        <p class="login-subtitle">社区 · 服务商 · 平台运营</p>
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
          class="login-btn"
          :loading="loading"
          @click="handleLogin"
        >
          登 录
        </el-button>
      </el-form>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { User, Lock } from '@element-plus/icons-vue'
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
/* 整页背景：温馨养老插画（左侧场景、右侧渐白），登录卡压在右侧留白上 */
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: 24px 5vw 24px 24px;
  box-sizing: border-box;
  /* 底色与插画的米色一致，插画没铺到的地方由它补齐 */
  background-color: #fdf3e7;
  position: relative;
}

/* 插画只占左侧 62%：右侧留给登录卡。
   关键：用 aspect-ratio 把这一层的比例锁成和原图一致（1920x1080 = 16:9），
   宽高由 min(62%, 177.7778vh) 与 16:9 推导 —— 这样它就正好等于图片渲染区，
   cover 不会裁图，且上下的 mask 渐变能精确落在图片真实上下边缘上。
   （若继续用 contain，图片上下会留白，百分比渐变会打在留白区，边缘依旧硬切） */
.login-page::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  width: min(62%, 177.7778vh);
  aspect-ratio: 16 / 9;
  background-image: url('../assets/login-bg.jpg');
  background-repeat: no-repeat;
  background-position: center;
  background-size: cover;
  /* 右缘渐隐（避免插画边界硬切）+ 上下边缘渐隐；两张 mask 取交集 */
  -webkit-mask-image:
    linear-gradient(to right, #000 78%, rgba(0, 0, 0, 0) 100%),
    linear-gradient(to bottom, rgba(0, 0, 0, 0) 0%, #000 7%, #000 93%, rgba(0, 0, 0, 0) 100%);
  -webkit-mask-composite: source-in;
  mask-image:
    linear-gradient(to right, #000 78%, rgba(0, 0, 0, 0) 100%),
    linear-gradient(to bottom, rgba(0, 0, 0, 0) 0%, #000 7%, #000 93%, rgba(0, 0, 0, 0) 100%);
  mask-composite: intersect;
}

.login-card {
  position: relative;
  z-index: 1;
  width: min(380px, 100%);
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(6px);
  border-radius: 20px;
  padding: 48px 44px 36px;
  box-sizing: border-box;
  /* 暖橙调阴影：比纯黑阴影更贴插画的氛围 */
  box-shadow: 0 24px 64px rgba(214, 138, 61, 0.18);
}

.login-header {
  margin-bottom: 36px;
}

.login-title {
  font-size: 26px;
  font-weight: 700;
  color: #3f3229;
  margin: 0 0 10px;
  letter-spacing: 1px;
}

.login-subtitle {
  font-size: 13px;
  color: #c0a88d;
  margin: 0;
  letter-spacing: 3px;
}

/* 输入框：圆角、暖色描边，聚焦时描边与光圈都换成暖橙 */
.login-form :deep(.el-input__wrapper) {
  border-radius: 12px;
  background-color: #ffffff;
  box-shadow: 0 0 0 1px #f0e2d2 inset;
  padding: 4px 16px;
}

.login-form :deep(.el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 1px #f0994a inset, 0 0 0 3px rgba(240, 153, 74, 0.15);
}

.login-form :deep(.el-input__inner) {
  color: #4a3c2f;
}

.login-form :deep(.el-input__prefix .el-icon) {
  color: #d8bfa2;
}

.login-form .el-form-item {
  margin-bottom: 20px;
}

/* 登录按钮：暖橙渐变胶囊（对齐设计稿），不再用主题青色 */
.login-btn {
  width: 100%;
  height: 48px;
  margin-top: 8px;
  border: none;
  border-radius: 999px;
  background: linear-gradient(90deg, #f7a44c 0%, #f08c3e 100%);
  color: #ffffff;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 8px;
  text-indent: 8px; /* 抵消最后一个字的字距，让文字视觉居中 */
  box-shadow: 0 10px 22px rgba(240, 140, 62, 0.35);
  transition: filter 0.2s, box-shadow 0.2s;
}

.login-btn:hover {
  background: linear-gradient(90deg, #f9b061 0%, #f2954b 100%);
  color: #ffffff;
}

.login-btn:active {
  filter: brightness(0.96);
  box-shadow: 0 6px 14px rgba(240, 140, 62, 0.3);
}

/* ===== 小屏：插画当背景容易把卡片挤到插画脸上，改为居中并加深遮罩 ===== */
@media (max-width: 900px) {
  .login-page {
    justify-content: center;
    padding: 24px 16px;
  }

  /* 窄屏没有左右分区的余地：插画铺满但压低透明度，保证卡片上的字清楚。
     这里要把上面那层 16:9 + 垂直居中的约束全部复位，才能真正铺满 */
  .login-page::before {
    top: 0;
    bottom: 0;
    transform: none;
    width: 100%;
    aspect-ratio: auto;
    background-size: cover;
    background-position: center;
    -webkit-mask-image: none;
    mask-image: none;
    opacity: 0.35;
  }

  .login-card {
    position: relative;
    z-index: 1;
  }
}
</style>
