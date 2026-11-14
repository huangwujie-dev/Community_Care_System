import { createRouter, createWebHistory } from 'vue-router'
import { getAuth } from '../auth'

// 布局
import AdminLayout from '../layouts/AdminLayout.vue'
import ProviderLayout from '../layouts/ProviderLayout.vue'

// 登录页
import Login from '../views/Login.vue'
import ProviderRegister from '../views/ProviderRegister.vue'

// 平台运营视图
import AdminDashboard from '../views/AdminDashboard.vue'
import UserManagement from '../views/UserManagement.vue'
import ProviderAudit from '../views/ProviderAudit.vue'
import ProviderManagement from '../views/ProviderManagement.vue'
import ServiceAudit from '../views/ServiceAudit.vue'
import ServiceItemManagement from '../views/ServiceItemManagement.vue'
import QualitySupervision from '../views/QualitySupervision.vue'
import WorkorderList from '../views/WorkorderList.vue'
import EvaluationManagement from '../views/EvaluationManagement.vue'
import AnnouncementManagement from '../views/AnnouncementManagement.vue'
import CommunityManagement from '../views/CommunityManagement.vue'
import Settings from '../views/Settings.vue'

// 服务商工作台视图
import ProviderDashboard from '../views/ProviderDashboard.vue'
import ProviderServices from '../views/ProviderServices.vue'
import ProviderWorkorders from '../views/ProviderWorkorders.vue'
import ProviderStaff from '../views/ProviderStaff.vue'
import ProviderEvaluations from '../views/ProviderEvaluations.vue'
import ProviderAnnouncements from '../views/ProviderAnnouncements.vue'
import ProviderCommunities from '../views/ProviderCommunities.vue'
import ProviderAccount from '../views/ProviderAccount.vue'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: Login,
    meta: { title: '登录', public: true }
  },
  {
    path: '/register',
    name: 'ProviderRegister',
    component: ProviderRegister,
    meta: { title: '服务商入驻', public: true }
  },
  // 平台运营
  {
    path: '/admin',
    component: AdminLayout,
    redirect: '/admin/dashboard',
    meta: { requireAuth: true, role: 9 },
    children: [
      {
        path: 'dashboard',
        name: 'AdminDashboard',
        component: AdminDashboard,
        meta: { title: '数据看板' }
      },
      {
        path: 'users',
        name: 'UserManagement',
        component: UserManagement,
        meta: { title: '用户管理' }
      },
      {
        path: 'provider-audit',
        name: 'ProviderAudit',
        component: ProviderAudit,
        meta: { title: '服务商审核' }
      },
      {
        path: 'providers',
        name: 'ProviderManagement',
        component: ProviderManagement,
        meta: { title: '服务商管理' }
      },
      {
        path: 'service-audit',
        name: 'ServiceAudit',
        component: ServiceAudit,
        meta: { title: '服务上架审核' }
      },
      {
        path: 'service-items',
        name: 'ServiceItemManagement',
        component: ServiceItemManagement,
        meta: { title: '服务项目管理' }
      },
      {
        path: 'quality',
        name: 'QualitySupervision',
        component: QualitySupervision,
        meta: { title: '质量监管' }
      },
      {
        path: 'workorders',
        name: 'WorkorderList',
        component: WorkorderList,
        meta: { title: '工单管理' }
      },
      {
        path: 'evaluations',
        name: 'EvaluationManagement',
        component: EvaluationManagement,
        meta: { title: '评价管理' }
      },
      {
        path: 'announcements',
        name: 'AnnouncementManagement',
        component: AnnouncementManagement,
        meta: { title: '公告管理' }
      },
      {
        path: 'communities',
        name: 'CommunityManagement',
        component: CommunityManagement,
        meta: { title: '社区管理' }
      },
      {
        path: 'settings',
        name: 'Settings',
        component: Settings,
        meta: { title: '系统设置' }
      }
    ]
  },
  // 服务商工作台
  {
    path: '/provider',
    component: ProviderLayout,
    redirect: '/provider/dashboard',
    meta: { requireAuth: true, role: 3 },
    children: [
      {
        path: 'dashboard',
        name: 'ProviderDashboard',
        component: ProviderDashboard,
        meta: { title: '服务商首页' }
      },
      {
        path: 'services',
        name: 'ProviderServices',
        component: ProviderServices,
        meta: { title: '服务管理' }
      },
      {
        path: 'workorders',
        name: 'ProviderWorkorders',
        component: ProviderWorkorders,
        meta: { title: '我的工单' }
      },
      {
        path: 'staff',
        name: 'ProviderStaff',
        component: ProviderStaff,
        meta: { title: '人员排班' }
      },
      {
        path: 'evaluations',
        name: 'ProviderEvaluations',
        component: ProviderEvaluations,
        meta: { title: '评价查看' }
      },
      {
        path: 'announcements',
        name: 'ProviderAnnouncements',
        component: ProviderAnnouncements,
        meta: { title: '公告发布' }
      },
      {
        path: 'communities',
        name: 'ProviderCommunities',
        component: ProviderCommunities,
        meta: { title: '可服务社区' }
      },
      {
        path: 'account',
        name: 'ProviderAccount',
        component: ProviderAccount,
        meta: { title: '账户信息' }
      }
    ]
  },
  // 默认重定向到登录
  {
    path: '/',
    redirect: '/login'
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/login'
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// 全局路由守卫
router.beforeEach((to, from, next) => {
  // 公开页面直接放行
  if (to.meta.public) {
    // 已登录用户访问登录页，按角色跳转
    const auth = getAuth()
    if (auth) {
      if (auth.role === 9) return next('/admin/dashboard')
      if (auth.role === 3) return next('/provider/dashboard')
    }
    return next()
  }

  // 需要登录的页面
  if (to.meta.requireAuth) {
    const auth = getAuth()
    if (!auth) {
      return next('/login')
    }
    // 校验角色
    const requiredRole = to.meta.role
    if (requiredRole && auth.role !== requiredRole) {
      // 角色不匹配，跳转到自己的首页
      if (auth.role === 9) return next('/admin/dashboard')
      if (auth.role === 3) return next('/provider/dashboard')
      return next('/login')
    }
    return next()
  }

  next()
})

export default router
