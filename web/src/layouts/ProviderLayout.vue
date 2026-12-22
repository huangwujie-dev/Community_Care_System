<template>
  <div class="app-shell">
    <!-- 左侧导航栏 -->
    <div class="drawer-mask" :class="{ open: menuOpen }" @click="menuOpen = false"></div>
    <aside class="sidebar" :class="{ open: menuOpen }">
      <div class="brand">
        <div class="brand-logo">
          <el-icon size="20"><FirstAidKit /></el-icon>
        </div>
        <div class="brand-text">
          <span class="brand-title">服务商工作台</span>
          <span class="brand-sub">智慧养老平台</span>
        </div>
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
        <el-menu-item index="/provider/communities">
          <el-icon><LocationInformation /></el-icon>
          <span>可服务社区</span>
        </el-menu-item>
        <el-menu-item index="/provider/account">
          <el-icon><Postcard /></el-icon>
          <span>账户信息</span>
        </el-menu-item>
      </el-menu>
    </aside>

    <!-- 右侧内容区 -->
    <div class="main-area">
      <header class="top-header">
        <el-button class="nav-toggle" :icon="Menu" text @click="menuOpen = true" aria-label="打开菜单" />
        <h1 class="page-title">{{ pageTitle }}</h1>
        <div class="header-actions">
          <!-- 当前登录用户：头像 + 机构名/角色 + 退出登录（消息图标左侧） -->
          <div class="header-user">
            <!-- 当前登录账号的头像：点击可更换（上传后即时生效） -->
            <UserAvatar :size="32" />
            <div class="user-meta">
              <p class="user-name">{{ auth?.orgName || auth?.realName || '服务商' }}</p>
              <p class="user-role">{{ auth?.roleName || '服务商管理员' }}</p>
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
  Briefcase,
  Goods,
  DocumentCopy,
  User,
  Star,
  Postcard,
  Bell,
  LocationInformation,
  Setting,
  SwitchButton
} from '@element-plus/icons-vue'
import UserAvatar from '../components/UserAvatar.vue'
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
  width: 220px;
  background: linear-gradient(180deg, #ffffff 0%, #fbfdfc 100%);
  border-right: 1px solid var(--care-border);
  box-shadow: 2px 0 12px rgba(28, 25, 23, 0.03);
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
  padding: 0 18px;
  border-bottom: 1px solid #f2f0ee;
}

.brand-logo {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--care-gradient);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 12px;
  box-shadow: 0 6px 14px rgba(13, 148, 136, 0.3);
  flex-shrink: 0;
}

.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
}

.brand-title {
  font-weight: 700;
  font-size: 16px;
  color: var(--care-text);
  letter-spacing: 0.5px;
}

.brand-sub {
  font-size: 11px;
  color: var(--care-text-secondary);
  margin-top: 2px;
  letter-spacing: 1px;
}

.sidebar-menu {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;
}

.menu-group-title {
  padding: 12px 14px 6px;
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
  padding: 4px 6px 4px 4px;
  margin-right: 2px;
  border-radius: 999px;
  background: #fafaf9;
  border: 1px solid #f0eeec;
}

/* 头像样式在 components/UserAvatar.vue 内（自带悬停蒙层与上传中状态） */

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
  background-color: rgba(255, 255, 255, 0.82);
  backdrop-filter: saturate(180%) blur(12px);
  -webkit-backdrop-filter: saturate(180%) blur(12px);
  border-bottom: 1px solid rgba(231, 229, 228, 0.7);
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
  display: flex;
  align-items: center;
  gap: 10px;
}

.page-title::before {
  content: '';
  width: 4px;
  height: 18px;
  border-radius: 2px;
  background: var(--care-gradient);
  flex-shrink: 0;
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
    padding: 2px 4px 2px 2px;
    gap: 6px;
  }

  .page-title::before {
    height: 14px;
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
