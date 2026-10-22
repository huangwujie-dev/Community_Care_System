<template>
  <!-- 点击头像 → 选图 → 上传 → 立即回显。
       上传接口本身已写入 care_user.avatar，这里只额外刷新本地缓存，保证下一次进页面也是新头像 -->
  <div
    class="avatar-picker"
    :class="{ 'is-uploading': uploading }"
    :title="uploading ? '正在上传…' : '点击更换头像'"
    @click="pickFile"
  >
    <el-avatar :size="size" :src="avatarUrl" :icon="UserFilled" class="avatar-picker__img" />
    <span class="avatar-picker__mask">
      <el-icon v-if="uploading" class="is-loading"><Loading /></el-icon>
      <el-icon v-else><Camera /></el-icon>
    </span>
    <input
      ref="inputRef"
      type="file"
      accept="image/png,image/jpeg,image/webp,image/gif"
      hidden
      @change="onFilePicked"
    />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { UserFilled, Camera, Loading } from '@element-plus/icons-vue'
import { uploadAvatar, FILE_BASE } from '../api'
import { getAuth, saveAuth } from '../auth'

const props = defineProps({
  /** 头像边长（px），与 el-avatar 的 size 同义 */
  size: { type: Number, default: 32 }
})

const inputRef = ref()
const uploading = ref(false)
// 本地单独维护一份 avatar：上传成功后立刻刷新，不必等重新登录
const avatar = ref((getAuth() && getAuth().avatar) || '')

// 没有头像时返回空串，让 el-avatar 回退到默认图标（不能给 src="" ，浏览器会去请求当前页面）
const avatarUrl = computed(() => (avatar.value ? FILE_BASE + avatar.value : ''))

function pickFile() {
  if (uploading.value) return
  if (inputRef.value) inputRef.value.click()
}

async function onFilePicked(e) {
  const input = e.target
  const file = input.files && input.files[0]
  // 先清空 value，否则连续选同一个文件不会再触发 change
  input.value = ''
  if (!file) return

  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
    ElMessage.error('仅支持 png/jpg/webp/gif 图片')
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    ElMessage.error('图片不能超过 5MB')
    return
  }

  uploading.value = true
  try {
    const res = await uploadAvatar(file)
    const body = res && res.data
    const rel = body && body.code === 200 && body.data ? (body.data.avatar || body.data.url) : ''
    if (rel) {
      avatar.value = rel
      // 同步 localStorage：刷新页面 / 下次登录都能看到新头像
      saveAuth(Object.assign({}, getAuth() || {}, { avatar: rel }))
      ElMessage.success('头像已更新')
    } else {
      ElMessage.error((body && body.message) || '上传失败，请重试')
    }
  } catch (err) {
    ElMessage.error('上传失败，请检查网络后重试')
  } finally {
    uploading.value = false
  }
}
</script>

<style scoped>
.avatar-picker {
  position: relative;
  display: inline-flex;
  flex-shrink: 0;
  border-radius: 50%;
  cursor: pointer;
  line-height: 0;
}

/* 悬停（或上传中）才浮出蒙层 + 相机图标，提示「可更换」 */
.avatar-picker__mask {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background-color: rgba(0, 0, 0, 0.45);
  color: #fff;
  font-size: 14px;
  opacity: 0;
  transition: opacity 0.15s;
}

.avatar-picker:hover .avatar-picker__mask,
.avatar-picker.is-uploading .avatar-picker__mask {
  opacity: 1;
}

.avatar-picker__img {
  background-color: var(--care-border);
  color: var(--care-text-secondary);
}
</style>
