<template>
  <div class="app-shell">
    <!-- 左侧导航栏 -->
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-logo">
          <el-icon size="20"><FirstAidKit /></el-icon>
        </div>
        <span class="brand-title">服务商工作台</span>
      </div>

      <el-menu
        :default-active="activeRoute"
        router
        class="sidebar-menu"
        background-color="#ffffff"
        text-color="#57534e"
        active-text-color="#0d9488"
      >
        <div class="menu-group-title">服务商工作台</div>
        <el-menu-item index="/provider/dashboard">
          <el-icon><Briefcase /></el-icon>
          <span>服务商首页</span>
        </el-menu-item>
        <el-menu-item index="/provider/services">
          <el-icon><Goods /></el-icon>
          <span>服务管理</span>
        </el-menu-item>
        <el-menu-item index="/provider/workorders">
          <el-icon><DocumentCopy /></el-icon>
          <span>我的工单</span>
        </el-menu-item>
        <el-menu-item index="/provider/staff">
          <el-icon><User /></el-icon>
          <span>人员排班</span>
        </el-menu-item>
        <el-menu-item index="/provider/evaluations">
          <el-icon><Star /></el-icon>
          <span>评价查看</span>
        </el-menu-item>
        <el-menu-item index="/provider/announcements">
          <el-icon><Bell /></el-icon>
          <span>公告发布</span>
        </el-menu-item>
        <el-menu-item index="/provider/account">
          <el-icon><Postcard /></el-icon>
          <span>账户信息</span>
        </el-menu-item>
      </el-menu>

      <div class="user-info">
        <el-avatar :size="36" :icon="UserFilled" class="user-avatar" />
        <div class="user-meta">
          <p class="user-name">{{ auth?.orgName || auth?.realName || '服务商' }}</p>
          <p class="user-role">{{ auth?.roleName || '服务商管理员' }}</p>
        </div>
        <el-button :icon="SwitchButton" circle size="small" @click="handleLogout" title="退出登录" />
      </div>
    </aside>

    <!-- 右侧内容区 -->
    <div class="main-area">
      <header class="top-header">
        <h1 class="page-title">{{ pageTitle }}</h1>
        <div class="header-actions">
          <el-badge is-dot class="action-badge">
            <el-button :icon="Bell" circle />
          </el-badge>
          <el-button :icon="Setting" circle />
        </div>
      </header>
      <main class="page-content">
        <router-view />
      </main>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  FirstAidKit,
  Briefcase,
  Goods,
  DocumentCopy,
  User,
  Star,
  Postcard,
  UserFilled,
  Bell,
  Setting,
  SwitchButton
} from '@element-plus/icons-vue'
import { getAuth, clearAuth } from '../auth'
import { logout as logoutApi } from '../api'

const route = useRoute()
const router = useRouter()
const auth = getAuth()

const activeRoute = computed(() => route.path)
const pageTitle = computed(() => route.meta?.title || '')

async function handleLogout() {
  try {
    await logoutApi()
  } catch (e) {
    // 忽略网络错误，继续退出
  }
  clearAuth()
  router.push('/login')
}
</script>

<style scoped>
.app-shell {
  display: flex;
  min-height: 100vh;
  background-color: var(--care-bg);
}

.sidebar {
  width: 200px;
  background-color: #ffffff;
  border-right: 1px solid var(--care-border);
  display: flex;
  flex-direction: column;
  position: sticky;
  top: 0;
  height: 100vh;
  flex-shrink: 0;
}

.brand {
  height: 64px;
  display: flex;
  align-items: center;
  padding: 0 16px;
  border-bottom: 1px solid var(--care-border);
}

.brand-logo {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background-color: var(--care-primary);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 12px;
}

.brand-title {
  font-weight: 600;
  font-size: 16px;
  color: var(--care-text);
}

.sidebar-menu {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;
}

.menu-group-title {
  padding: 12px 16px 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--care-text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.user-info {
  padding: 16px;
  border-top: 1px solid var(--care-border);
  display: flex;
  align-items: center;
  gap: 12px;
}

.user-avatar {
  background-color: var(--care-border);
  color: var(--care-text-secondary);
}

.user-name {
  font-size: 14px;
  font-weight: 500;
  margin: 0;
}

.user-role {
  font-size: 12px;
  color: var(--care-text-secondary);
  margin: 0;
}

.main-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.top-header {
  height: 64px;
  background-color: #ffffff;
  border-bottom: 1px solid var(--care-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 32px;
  position: sticky;
  top: 0;
  z-index: 20;
}

.page-title {
  font-size: 18px;
  font-weight: 600;
  margin: 0;
  color: var(--care-text);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.action-badge :deep(.el-badge__content) {
  top: 8px;
  right: 8px;
}

.page-content {
  flex: 1;
  padding: 24px;
  overflow: auto;
}
</style>
