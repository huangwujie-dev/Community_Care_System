<template>
  <div class="app-shell">
    <!-- 左侧导航栏 -->
    <div class="drawer-mask" :class="{ open: menuOpen }" @click="menuOpen = false"></div>
    <aside class="sidebar" :class="{ open: menuOpen }">
      <div class="brand">
        <div class="brand-logo">
          <el-icon size="20"><FirstAidKit /></el-icon>
        </div>
        <span class="brand-title">智慧养老平台</span>
      </div>

      <el-menu
        :default-active="activeRoute"
        router
        @click="menuOpen = false"
        class="sidebar-menu"
        background-color="#ffffff"
        text-color="#57534e"
        active-text-color="#0d9488"
      >
        <div class="menu-group-title">平台运营</div>
        <el-menu-item index="/admin/dashboard">
          <el-icon><Monitor /></el-icon>
          <span>数据看板</span>
        </el-menu-item>
        <el-menu-item index="/admin/users">
          <el-icon><UserFilled /></el-icon>
          <span>用户管理</span>
        </el-menu-item>
        <el-menu-item index="/admin/provider-audit">
          <el-icon><User /></el-icon>
          <span>服务商审核</span>
        </el-menu-item>
        <el-menu-item index="/admin/service-audit">
          <el-icon><Goods /></el-icon>
          <span>服务上架审核</span>
        </el-menu-item>
        <el-menu-item index="/admin/service-items">
          <el-icon><Notebook /></el-icon>
          <span>服务项目管理</span>
        </el-menu-item>
        <el-menu-item index="/admin/quality">
          <el-icon><Collection /></el-icon>
          <span>质量监管</span>
        </el-menu-item>
        <el-menu-item index="/admin/workorders">
          <el-icon><List /></el-icon>
          <span>工单管理</span>
        </el-menu-item>
        <el-menu-item index="/admin/staff-schedule">
          <el-icon><Calendar /></el-icon>
          <span>人员调度</span>
        </el-menu-item>
        <el-menu-item index="/admin/evaluations">
          <el-icon><ChatDotRound /></el-icon>
          <span>评价管理</span>
        </el-menu-item>
        <el-menu-item index="/admin/announcements">
          <el-icon><Bell /></el-icon>
          <span>公告管理</span>
        </el-menu-item>
        <el-menu-item index="/admin/communities">
          <el-icon><OfficeBuilding /></el-icon>
          <span>社区管理</span>
        </el-menu-item>
        <el-menu-item index="/admin/settings">
          <el-icon><Setting /></el-icon>
          <span>系统设置</span>
        </el-menu-item>
      </el-menu>
    </aside>

    <!-- 右侧内容区 -->
    <div class="main-area">
      <header class="top-header">
        <el-button class="nav-toggle" :icon="Menu" text @click="menuOpen = true" aria-label="打开菜单" />
        <h1 class="page-title">{{ pageTitle }}</h1>
        <div class="header-actions">
          <!-- 当前登录用户：头像 + 姓名/角色 + 退出登录（消息图标左侧） -->
          <div class="header-user">
            <el-avatar :size="32" :icon="UserFilled" class="user-avatar" />
            <div class="user-meta">
              <p class="user-name">{{ auth?.realName || '平台管理员' }}</p>
              <p class="user-role">{{ auth?.roleName || '平台运营' }}</p>
            </div>
            <el-button :icon="SwitchButton" circle size="small" @click="handleLogout" title="退出登录" />
          </div>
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
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Menu,
  FirstAidKit,
  Monitor,
  UserFilled,
  User,
  Goods,
  Collection,
  List,
  Calendar,
  ChatDotRound,
  Setting,
  Bell,
  OfficeBuilding,
  SwitchButton
} from '@element-plus/icons-vue'
import { getAuth, clearAuth } from '../auth'
import { logout as logoutApi } from '../api'

const route = useRoute()
const router = useRouter()
const auth = getAuth()

const menuOpen = ref(false)
// 手机端：切换页面后自动收起抽屉菜单
watch(() => route.path, () => { menuOpen.value = false })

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
  width: 256px;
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
  padding: 0 24px;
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
  padding: 12px 24px 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--care-text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

/* 顶栏右侧当前登录用户（消息图标左侧） */
.header-user {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-right: 14px;
  border-right: 1px solid var(--care-border);
  margin-right: 2px;
}

.user-avatar {
  background-color: var(--care-border);
  color: var(--care-text-secondary);
  flex-shrink: 0;
}

.user-meta {
  line-height: 1.25;
}

.user-name {
  font-size: 14px;
  font-weight: 500;
  margin: 0;
  white-space: nowrap;
}

.user-role {
  font-size: 12px;
  color: var(--care-text-secondary);
  margin: 0;
  white-space: nowrap;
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

/* ===== 手机端（≤768px）：侧边栏收起为抽屉，顶栏只留必要元素 ===== */
.nav-toggle {
  display: none;
}

.drawer-mask {
  display: none;
}

@media (max-width: 768px) {
  .nav-toggle {
    display: inline-flex;
    margin-right: 4px;
    flex-shrink: 0;
  }

  .sidebar {
    position: fixed;
    left: 0;
    top: 0;
    bottom: 0;
    height: 100vh;
    z-index: 1000;
    transform: translateX(-105%);
    transition: transform 0.25s ease;
  }

  .sidebar.open {
    transform: translateX(0);
    box-shadow: 0 0 24px rgba(0, 0, 0, 0.18);
  }

  .drawer-mask {
    display: block;
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.4);
    z-index: 999;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.25s ease;
  }

  .drawer-mask.open {
    opacity: 1;
    pointer-events: auto;
  }

  .top-header {
    height: 56px;
    padding: 0 12px;
    justify-content: flex-start;
  }

  .page-title {
    font-size: 16px;
    flex: 1;
    min-width: 0;
    margin-right: 8px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .header-actions {
    margin-left: auto;
    gap: 6px;
    flex-shrink: 0;
  }

  /* 手机上隐藏消息/设置两个圆钮，只留用户与退出 */
  .action-badge,
  .header-actions > .el-button {
    display: none;
  }

  .header-user {
    padding-right: 8px;
    border-right: none;
    gap: 6px;
  }

  .user-role {
    display: none;
  }

  .user-name {
    font-size: 13px;
    max-width: 96px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
</style>
