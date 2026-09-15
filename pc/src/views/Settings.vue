<template>
  <div class="settings-page">
    <el-card shadow="hover">
      <template #header>
        <div class="card-header">
          <span>系统设置</span>
        </div>
      </template>
      <el-form :model="form" label-position="top" class="settings-form">
        <el-form-item label="平台名称">
          <el-input v-model="form.platformName" placeholder="请输入平台名称" />
        </el-form-item>
        <el-form-item label="客服电话">
          <el-input v-model="form.servicePhone" placeholder="请输入客服电话" />
        </el-form-item>
        <el-form-item label="紧急呼叫超时时间（秒）">
          <el-input-number v-model="form.emergencyTimeout" :min="10" :max="300" />
        </el-form-item>
        <el-form-item>
          <el-checkbox v-model="form.smsEnabled">启用短信通知</el-checkbox>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleSave">保存设置</el-button>
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<script setup>
import { reactive, onMounted } from 'vue'
// import axios from 'axios'

const form = reactive({
  platformName: '社区智慧养老服务平台',
  servicePhone: '400-123-4567',
  emergencyTimeout: 30,
  smsEnabled: true
})

const handleSave = async () => {
  // TODO: 调用保存设置接口
  // await axios.post('/api/admin/settings', form)
  // ElMessage.success('保存成功')
}

onMounted(() => {
  // TODO: 加载系统设置
  // const res = await axios.get('/api/admin/settings')
  // Object.assign(form, res.data)
})
</script>

<style scoped>
.card-header {
  font-weight: 600;
}

.settings-form {
  max-width: 600px;
}
</style>
