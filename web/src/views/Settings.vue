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
import { ElMessage } from 'element-plus'
import { getSystemConfig, saveSystemConfig, updateSystemConfig } from '../api'

const form = reactive({
  platformName: '',
  servicePhone: '',
  emergencyTimeout: 30,
  smsEnabled: true
})

const configMap = {}

async function loadConfig() {
  try {
    const res = await getSystemConfig()
    if (res.data.code === 200) {
      const list = res.data.data || []
      list.forEach(c => { configMap[c.configKey] = c })
      form.platformName = configMap['platform_name']?.configValue || ''
      form.servicePhone = configMap['customer_hotline']?.configValue || ''
      form.emergencyTimeout = Number(configMap['emergency_timeout_seconds']?.configValue) || 30
      form.smsEnabled = configMap['sms_enabled']?.configValue === '1'
    }
  } catch (e) { /* ignore */ }
}

const handleSave = async () => {
  try {
    const items = [
      { key: 'platform_name', value: form.platformName },
      { key: 'customer_hotline', value: form.servicePhone },
      { key: 'emergency_timeout_seconds', value: String(form.emergencyTimeout) },
      { key: 'sms_enabled', value: form.smsEnabled ? '1' : '0' }
    ]
    for (const item of items) {
      const existing = configMap[item.key]
      if (existing && existing.id) {
        await updateSystemConfig({ id: existing.id, configKey: item.key, configValue: item.value })
      } else {
        await saveSystemConfig({ configKey: item.key, configValue: item.value })
      }
    }
    ElMessage.success('保存成功')
  } catch (e) {
    ElMessage.error('保存失败')
  }
}

onMounted(loadConfig)
</script>

<style scoped>
.card-header {
  font-weight: 600;
}

.settings-form {
  max-width: 600px;
}
</style>
