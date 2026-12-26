import { createBrowserRouter, Navigate } from 'react-router-dom'
import MainLayout from '@/layouts/MainLayout'
import Login from '@/pages/Login'
import Register from '@/pages/Register'
import Profile from '@/pages/Profile'
import VaultList from '@/pages/Vault/List'
import VaultApps from '@/pages/Vault/Apps'
import ItemForm from '@/pages/Vault/ItemForm'
import ItemDetail from '@/pages/Vault/ItemDetail'
import Import from '@/pages/Vault/Import'
import VaultKeySettings from '@/pages/Vault/KeySettings'
import VehicleList from '@/pages/Vehicle/Vehicles'
import VehicleDetail from '@/pages/Vehicle/Detail'
import VehicleCategories from '@/pages/Vehicle/Categories'
import AdminUsers from '@/pages/Admin/Users'
import AdminGroups from '@/pages/Admin/Groups'
import LedgerIndex from '@/pages/Ledger/Index'
import LedgerStats from '@/pages/Ledger/Stats'
import LedgerBudgets from '@/pages/Ledger/Budgets'
import LedgerCategories from '@/pages/Ledger/Categories'
import LedgerAccounts from '@/pages/Ledger/Accounts'
import LedgerRecurringBills from '@/pages/Ledger/RecurringBills'
import LedgerQuickEntry from '@/pages/Ledger/QuickEntry'
import LedgerSubscriptions from '@/pages/Ledger/Subscriptions'
import LedgerAi from '@/pages/Ledger/Ai'
import DocCards from '@/pages/Docs/Index'
import VehicleMaintenance from '@/pages/Vehicle/Maintenance'
import TodoBoard from '@/pages/Todo/Board'
import { useEffect, useState } from 'react'
import { useAuthStore } from '@/store/authStore'
import type { User } from '@/api/types'
import { Result, Button, Spin } from 'antd'

// 每个 token 只向服务端刷新一次用户信息（角色/禁用状态以服务端为准），
// 模块级缓存同时避免嵌套的 ProtectedRoute 重复请求
let refreshedToken: string | null = null
let refreshPromise: Promise<User> | null = null

function ensureFreshUser(token: string, fetchMe: () => Promise<User>): Promise<User> {
  if (refreshedToken === token && refreshPromise) return refreshPromise
  refreshedToken = token
  refreshPromise = fetchMe().catch((e) => {
    refreshedToken = null
    refreshPromise = null
    throw e
  })
  return refreshPromise
}

function ProtectedRoute({ children, requireAdmin = false }: { children: React.ReactNode; requireAdmin?: boolean }) {
  const { token, user, fetchMe, logout } = useAuthStore()
  // 已有 token 且本 token 尚未刷新过用户信息时，先等 /auth/me 返回再判断权限
  const [refreshing, setRefreshing] = useState(() => !!token && refreshedToken !== token)

  useEffect(() => {
    if (!token) {
      setRefreshing(false)
      return
    }
    let cancelled = false
    setRefreshing(true)
    ensureFreshUser(token, fetchMe)
      .catch(() => {
        // 401 由 axios 拦截器清理并跳转；其它失败也走登出逻辑，避免用过期本地用户信息继续访问
        if (!cancelled) logout()
      })
      .finally(() => {
        if (!cancelled) setRefreshing(false)
      })
    return () => {
      cancelled = true
    }
  }, [token, fetchMe, logout])

  if (!token) return <Navigate to="/login" replace />
  if (refreshing) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
        <Spin size="large" />
      </div>
    )
  }
  if (requireAdmin && user?.role !== 'ADMIN') {
    return (
      <Result
        status="403"
        title="403"
        subTitle="抱歉，你没有访问此页面的权限。"
        extra={<Button type="primary" onClick={() => window.history.back()}>返回</Button>}
      />
    )
  }
  return <>{children}</>
}

function PublicOnly({ children }: { children: React.ReactNode }) {
  const { token } = useAuthStore()
  if (token) return <Navigate to="/vault" replace />
  return <>{children}</>
}

export const router = createBrowserRouter([
  { path: '/login', element: <PublicOnly><Login /></PublicOnly> },
  { path: '/register', element: <PublicOnly><Register /></PublicOnly> },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <MainLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/vault" replace /> },
      { path: 'vault', element: <VaultList /> },
      { path: 'vault/apps', element: <VaultApps /> },
      { path: 'vault/import', element: <Import /> },
      { path: 'vault/key', element: <VaultKeySettings /> },
      { path: 'vault/items/new', element: <ItemForm /> },
      { path: 'vault/items/:id', element: <ItemDetail /> },
      { path: 'vault/vehicle', element: <VehicleList /> },
      { path: 'vault/vehicle/:id', element: <VehicleDetail /> },
      { path: 'vault/vehicle/categories', element: <VehicleCategories /> },
      { path: 'vehicle/maintenance', element: <VehicleMaintenance /> },
      { path: 'ledger', element: <LedgerIndex /> },
      { path: 'ledger/stats', element: <LedgerStats /> },
      { path: 'ledger/budgets', element: <LedgerBudgets /> },
      { path: 'ledger/categories', element: <LedgerCategories /> },
      { path: 'ledger/accounts', element: <LedgerAccounts /> },
      { path: 'ledger/bills', element: <LedgerRecurringBills /> },
      { path: 'ledger/quick', element: <LedgerQuickEntry /> },
      { path: 'ledger/ai', element: <LedgerAi /> },
      { path: 'subscriptions', element: <LedgerSubscriptions /> },
      { path: 'ledger/subscriptions', element: <Navigate to="/subscriptions" replace /> },
      { path: 'docs', element: <DocCards /> },
      { path: 'todo', element: <TodoBoard /> },
      { path: 'profile', element: <Profile /> },
      {
        path: 'admin/users',
        element: (
          <ProtectedRoute requireAdmin>
            <AdminUsers />
          </ProtectedRoute>
        ),
      },
      {
        path: 'admin/groups',
        element: (
          <ProtectedRoute requireAdmin>
            <AdminGroups />
          </ProtectedRoute>
        ),
      },
    ],
  },
  { path: '*', element: <Navigate to="/vault" replace /> },
])
