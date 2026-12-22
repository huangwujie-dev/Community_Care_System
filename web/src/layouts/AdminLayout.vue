<template>
  <div class="app-shell">
    <!-- 左侧导航栏 -->
    <div class="drawer-mask" :class="{ open: menuOpen }" @click="menuOpen = false"></div>
    <aside class="sidebar" :class="{ open: menuOpen }">
      <div class="brand">
        <div class="brand-logo">
          <el-icon size="20"><OfficeBuilding /></el-icon>
        </div>
        <div class="brand-text">
          <span class="brand-title">智慧养老平台</span>
          <span class="brand-sub">运营管理后台</span>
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
        <div class="menu-group-title">平台运营</div>
        <el-menu-item index="/admin/dashboard">
          <el-icon><Monitor /></el-icon>
          <span>数据看板</span>
        </el-menu-item>
        <el-menu-item index="/admin/users">
          <el-icon><UserFilled /></el-icon>
          <span>用户管理</span>
        </el-menu-item>
        <!-- 服务管理：三项审核/管理聚合为一个可展开分组
             · 手动点击标题展开/合并（不再响应鼠标悬停）
             · 这里没用 el-sub-menu：垂直菜单的展开由组件内部状态控制，
               外挂事件拿不到它的开合，只能自己维护 svcOpen -->
        <div class="svc-group" :class="{ 'is-open': svcOpen }">
          <div
            class="svc-entry"
            :class="{ 'is-active': isServiceActive }"
            @click.stop="svcOpen = !svcOpen"
          >
            <el-icon><Goods /></el-icon>
            <span>服务管理</span>
            <el-icon class="svc-arrow"><ArrowDown /></el-icon>
          </div>
          <!-- 展开只由 .is-open 控制（见样式区），不再有 :hover 兜底 -->
          <div class="svc-sub">
            <el-menu-item index="/admin/provider-audit">
              <el-icon><User /></el-icon>
              <span>服务商审核</span>
            </el-menu-item>
            <el-menu-item index="/admin/providers">
              <el-icon><OfficeBuilding /></el-icon>
              <span>服务商管理</span>
            </el-menu-item>
            <el-menu-item index="/admin/service-audit">
              <el-icon><Goods /></el-icon>
              <span>服务上架审核</span>
            </el-menu-item>
            <el-menu-item index="/admin/service-items">
              <el-icon><Notebook /></el-icon>
              <span>服务项目管理</span>
            </el-menu-item>
          </div>
        </div>
        <el-menu-item index="/admin/quality">
          <el-icon><Collection /></el-icon>
          <span>质量监管</span>
        </el-menu-item>
        <el-menu-item index="/admin/workorders">
          <el-icon><List /></el-icon>
          <span>工单管理</span>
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
            <!-- 当前登录账号的头像：点击可更换（上传后即时生效） -->
            <UserAvatar :size="32" />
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
  Monitor,
  UserFilled,
  User,
  Goods,
  Collection,
  List,
  ChatDotRound,
  Setting,
  Bell,
  OfficeBuilding,
  SwitchButton,
  Notebook,
  ArrowDown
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

/* 「服务管理」分组：手动点击展开/合并
   展开状态完全由本地 ref 控制，不碰 el-menu 的内部展开状态，也不响应 hover */
const SERVICE_PATHS = ['/admin/provider-audit', '/admin/providers', '/admin/service-audit', '/admin/service-items']
const svcOpen = ref(SERVICE_PATHS.includes(route.path))
// 从其它入口（地址栏、面包屑、重定向）进入这三项时，自动展开，避免当前位置看不出来
watch(() => route.path, (p) => {
  if (SERVICE_PATHS.includes(p)) svcOpen.value = true
})
// 停在三项之一时，父级「服务管理」也高亮
const isServiceActive = computed(() => SERVICE_PATHS.includes(route.path))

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
  padding: 0 24px;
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

/* ===== 「服务管理」可展开分组：样式对齐 el-menu-item，开合完全自己控制 ===== */
.svc-group {
  position: relative;
}

.svc-entry {
  height: 44px;
  margin: 2px 0;
  border-radius: 10px;
  display: flex;
  align-items: center;
  padding: 0 14px;
  font-size: 14px;
  color: #57534e;
  cursor: pointer;
  user-select: none;
  transition: background-color 0.2s, color 0.2s;
}

.svc-entry:hover {
  background-color: var(--care-primary-soft);
  color: var(--care-primary-dark);
}

.svc-entry.is-active {
  color: var(--care-primary);
  font-weight: 600;
}

/* 首图标规格对齐 .el-menu-item .el-icon（18px、占宽 24px、右距 5px），
   否则行内文字会比上下菜单项整体偏左约 5px、图标偏小 */
.svc-entry .el-icon:first-child {
  font-size: 18px;
  width: 24px;
  text-align: center;
  margin-right: 5px;
}

/* 右侧箭头：展开时翻转 */
.svc-arrow {
  margin-left: auto;
  font-size: 12px;
  transition: transform 0.2s;
}

.svc-group.is-open .svc-arrow {
  transform: rotate(180deg);
}

/* 子项：默认收起，只在点击展开（.is-open）时显示；不再响应鼠标悬停 */
.svc-sub {
  display: none;
}

.svc-group.is-open .svc-sub {
  display: block;
}

/* 子项缩进，避免和父级看起来平级 */
.svc-sub {
  position: relative;
  margin-left: 14px;
  padding-left: 8px;
  border-left: 1px dashed #e7e5e4;
}

.svc-sub :deep(.el-menu-item) {
  height: 40px;
  line-height: 40px;
  padding-left: 14px;
  font-size: 13px;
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
