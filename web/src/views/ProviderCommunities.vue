<template>
  <div class="provider-communities">
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span>可服务社区</span>
          <el-button type="primary" :icon="Check" :loading="saving" @click="handleSave">保存设置</el-button>
        </div>
      </template>

      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="勾选本机构可上门服务的社区（小区）。老人在我的地址选择该小区后，服务预约页会优先展示本机构的服务。"
        style="margin-bottom: 16px"
      />

      <div v-loading="loading">
        <template v-if="communityList.length">
          <el-checkbox-group v-model="selected">
            <div class="community-grid">
              <div v-for="c in communityList" :key="c.id" class="community-option">
                <el-checkbox :label="c.name">
                  <div class="option-body">
                    <span class="option-name">{{ c.name }}</span>
                    <span class="option-district">{{ c.district || '' }}</span>
                  </div>
                </el-checkbox>
              </div>
            </div>
          </el-checkbox-group>
        </template>
        <el-empty v-else description="平台运营尚未维护社区，请联系平台在「社区管理」中添加" />
      </div>

      <div class="selected-summary" v-if="communityList.length">
        已选 <b>{{ selected.length }}</b> / {{ communityList.length }} 个社区：
        <span class="selected-names">{{ selected.join('、') || '未选择' }}</span>
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Check } from '@element-plus/icons-vue'
import { getCommunities, getProviderServiceArea, saveProviderServiceArea } from '../api'
import { getAuth } from '../auth'

const loading = ref(false)
const saving = ref(false)
const communityList = ref([])
const selected = ref([])

onMounted(() => {
  loadCommunities()
  loadSelected()
})

async function loadCommunities() {
  try {
    const res = await getCommunities()
    communityList.value = res.data?.data || []
  } catch (e) {
    ElMessage.error('加载社区列表失败')
  }
}

async function loadSelected() {
  loading.value = true
  try {
    const res = await getProviderServiceArea()
    const data = res.data?.data
    if (data && Array.isArray(data.communities)) {
      selected.value = data.communities
    }
  } catch (e) {
    ElMessage.error('加载可服务社区失败')
  } finally {
    loading.value = false
  }
}

async function handleSave() {
  saving.value = true
  try {
    const res = await saveProviderServiceArea(selected.value)
    if (res.data?.code === 200) {
      ElMessage.success('可服务社区已保存')
    } else {
      ElMessage.error(res.data?.message || '保存失败')
    }
  } catch (e) {
    ElMessage.error('保存失败，请重试')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.provider-communities {
  max-width: 1000px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.community-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 8px;
}

.community-option {
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  padding: 12px 16px;
}

.option-body {
  display: inline-flex;
  flex-direction: column;
}

.option-name {
  font-size: 14px;
  color: var(--el-text-color-primary);
}

.option-district {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  margin-top: 2px;
}

.selected-summary {
  margin-top: 16px;
  padding: 12px 16px;
  background: var(--el-fill-color-light);
  border-radius: 8px;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.selected-names {
  color: var(--el-text-color-primary);
}
</style>
