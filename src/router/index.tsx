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
import { useAuthStore } from '@/store/authStore'
import { Result, Button } from 'antd'

function ProtectedRoute({ children, requireAdmin = false }: { children: React.ReactNode; requireAdmin?: boolean }) {
  const { token, user } = useAuthStore()
  if (!token) return <Navigate to="/login" replace />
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
      { path: 'vault/items/new', element: <ItemForm /> },
      { path: 'vault/items/:id', element: <ItemDetail /> },
      { path: 'vault/vehicle', element: <VehicleList /> },
      { path: 'vault/vehicle/:id', element: <VehicleDetail /> },
      { path: 'vault/vehicle/categories', element: <VehicleCategories /> },
      { path: 'ledger', element: <LedgerIndex /> },
      { path: 'ledger/stats', element: <LedgerStats /> },
      { path: 'ledger/budgets', element: <LedgerBudgets /> },
      { path: 'ledger/categories', element: <LedgerCategories /> },
      { path: 'ledger/accounts', element: <LedgerAccounts /> },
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
