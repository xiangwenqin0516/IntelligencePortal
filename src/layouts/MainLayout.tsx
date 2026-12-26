import { Layout, Menu, Dropdown, Avatar, Space, Button, Drawer, Grid } from 'antd'
// antd types 缺失，MenuProps 等用 any 兜底
type MenuProps = any
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import {
  KeyOutlined,
  AppstoreOutlined,
  UserOutlined,
  TeamOutlined,
  SettingOutlined,
  LogoutOutlined,
  ProfileOutlined,
  LockOutlined,
  ThunderboltOutlined,
  UnorderedListOutlined,
  ImportOutlined,
  MenuOutlined,
  TagsOutlined,
  AccountBookOutlined,
  PieChartOutlined,
  AimOutlined,
  WalletOutlined,
  CheckSquareOutlined,
  ScheduleOutlined,
  FormOutlined,
  ToolOutlined,
  CreditCardOutlined,
  RobotOutlined,
  IdcardOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons'
import { useState, useEffect } from 'react'
import { useAuthStore } from '@/store/authStore'

const { Header, Sider, Content } = Layout
const { useBreakpoint } = Grid

// 顶栏副标题：按当前路由取页面名（菜单项 + 不在菜单里的子页）
const PAGE_TITLES: Record<string, string> = {
  '/todo': '待办',
  '/vault': '密码保管箱',
  '/vault/apps': '应用管理',
  '/vault/import': '粘贴导入',
  '/vault/vehicle': '车辆列表',
  '/vault/vehicle/categories': '费用类别管理',
  '/vehicle/maintenance': '保养计划',
  '/ledger': '账本总览',
  '/ledger/stats': '统计',
  '/ledger/budgets': '预算',
  '/ledger/categories': '类别管理',
  '/ledger/accounts': '账户管理',
  '/ledger/bills': '周期账单',
  '/ledger/quick': '粘贴记账',
  '/ledger/ai': 'AI 问账',
  '/subscriptions': '订阅与会员',
  '/docs': '证件卡包',
  '/admin/users': '用户管理',
  '/admin/groups': '用户组',
  '/profile': '个人中心',
}

function resolvePageTitle(pathname: string): string {
  const exact = PAGE_TITLES[pathname]
  if (exact) return exact
  if (pathname === '/vault/items/new') return '新建条目'
  if (/^\/vault\/items\/[^/]+$/.test(pathname)) return '条目详情'
  if (/^\/vault\/vehicle\/[^/]+$/.test(pathname)) return '车辆详情'
  return ''
}

export default function MainLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, logout } = useAuthStore()
  const isAdmin = user?.role === 'ADMIN'

  // 响应式：md (≥768px) 才显示固定侧栏，否则用抽屉
  const screens = useBreakpoint()
  const isMobile = !screens.md
  const [drawerOpen, setDrawerOpen] = useState(false)

  // 路由变化时关闭抽屉
  useEffect(() => {
    setDrawerOpen(false)
  }, [location.pathname])

  const menuItems: MenuProps['items'] = [
    {
      key: '/todo',
      icon: <CheckSquareOutlined />,
      label: '待办',
    },
    {
      key: '/vault',
      icon: <KeyOutlined />,
      label: '密码保管箱',
      children: [
        {
          key: '/vault',
          icon: <UnorderedListOutlined />,
          label: '全部条目',
        },
        {
          key: '/vault/apps',
          icon: <AppstoreOutlined />,
          label: '应用管理',
        },
        {
          key: '/vault/import',
          icon: <ImportOutlined />,
          label: '粘贴导入',
        },
        {
          key: '/vault/key',
          icon: <SafetyCertificateOutlined />,
          label: '保管箱密钥',
        },
      ],
    },
    {
      key: '/docs',
      icon: <IdcardOutlined />,
      label: '证件卡包',
    },
    {
      key: '/vault/vehicle',
      icon: <ThunderboltOutlined />,
      label: '用车管理',
      children: [
        { key: '/vault/vehicle', icon: <UnorderedListOutlined />, label: '车辆列表' },
        { key: '/vault/vehicle/categories', icon: <TagsOutlined />, label: '费用类别管理' },
        { key: '/vehicle/maintenance', icon: <ToolOutlined />, label: '保养计划' },
      ],
    },
    {
      key: '/ledger',
      icon: <AccountBookOutlined />,
      label: '记账本',
      children: [
        { key: '/ledger', icon: <UnorderedListOutlined />, label: '账本总览' },
        { key: '/ledger/stats', icon: <PieChartOutlined />, label: '统计' },
        { key: '/ledger/budgets', icon: <AimOutlined />, label: '预算' },
        { key: '/ledger/categories', icon: <TagsOutlined />, label: '类别' },
        { key: '/ledger/accounts', icon: <WalletOutlined />, label: '账户' },
        { key: '/ledger/bills', icon: <ScheduleOutlined />, label: '周期账单' },
        { key: '/ledger/quick', icon: <FormOutlined />, label: '粘贴记账' },
        { key: '/ledger/ai', icon: <RobotOutlined />, label: 'AI 问账' },
      ],
    },
    {
      key: '/subscriptions',
      icon: <CreditCardOutlined />,
      label: '订阅与会员',
    },
    ...(isAdmin
      ? [
          {
            key: 'admin',
            icon: <SettingOutlined />,
            label: '管理',
            children: [
              {
                key: '/admin/users',
                icon: <TeamOutlined />,
                label: '用户管理',
              },
              {
                key: '/admin/groups',
                icon: <UserOutlined />,
                label: '用户组',
              },
            ],
          },
        ]
      : []),
    {
      key: '/profile',
      icon: <ProfileOutlined />,
      label: '个人中心',
    },
  ]

  const userMenu: MenuProps['items'] = [
    {
      key: 'profile',
      icon: <ProfileOutlined />,
      label: '个人中心',
      onClick: () => navigate('/profile'),
    },
    { type: 'divider' },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      danger: true,
      onClick: () => {
        logout()
        navigate('/login')
      },
    },
  ]

  const selectedKey = location.pathname
  const pageTitle = resolvePageTitle(location.pathname)
  const headerTitle = pageTitle ? `${pageTitle} · 百宝箱` : '百宝箱'
  // 保养计划路由是 /vehicle/maintenance，但菜单挂在「用车管理」(/vault/vehicle) 下
  const rawOpenKey = '/' + (location.pathname.split('/')[1] || '')
  const selectedOpenKey = rawOpenKey === '/vehicle' ? '/vault/vehicle' : rawOpenKey
  // 子页面（如 /ledger/stats）时把父级菜单项也标成选中
  const selectedKeys = location.pathname === selectedOpenKey
    ? [selectedKey]
    : [selectedKey, selectedOpenKey]

  // 菜单内容（桌面 Sider + 移动 Drawer 共用）
  const menuContent = (
    <Menu
      theme="dark"
      mode="inline"
      items={menuItems}
      selectedKeys={selectedKeys}
      defaultOpenKeys={[selectedOpenKey]}
      onClick={({ key }: { key: string }) => {
        if (key.startsWith('/')) navigate(key)
      }}
    />
  )

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {/* 桌面端：固定侧栏 */}
      {!isMobile && (
        <Sider theme="dark" width={220} breakpoint="md" collapsedWidth={0} trigger={null}>
          <div className="app-logo">🗝️ 百宝箱</div>
          {menuContent}
        </Sider>
      )}

      {/* 移动端：抽屉菜单 */}
      {isMobile && (
        <Drawer
          placement="left"
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          width={260}
          closable
          styles={{
            body: { padding: 0, background: '#001529' },
            header: { display: 'none' },
          }}
        >
          <div className="app-logo">🗝️ 百宝箱</div>
          {menuContent}
        </Drawer>
      )}

      <Layout>
        <Header
          style={{
            background: '#fff',
            padding: isMobile ? '0 12px' : '0 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            boxShadow: '0 1px 4px rgba(0,21,41,.08)',
          }}
        >
          <Space size="small">
            {isMobile && (
              <Button
                type="text"
                icon={<MenuOutlined style={{ fontSize: 18 }} />}
                onClick={() => setDrawerOpen(true)}
                aria-label="open menu"
              />
            )}
            <span
              style={{
                fontSize: isMobile ? 14 : 16,
                fontWeight: 500,
                color: 'rgba(0,0,0,0.85)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {headerTitle}
            </span>
          </Space>
          <Dropdown menu={{ items: userMenu }} placement="bottomRight">
            <Button type="text" style={{ padding: isMobile ? '0 8px' : undefined }}>
              <Space size="small">
                <Avatar size="small" icon={<UserOutlined />} />
                {!isMobile && <span>{user?.displayName || user?.username}</span>}
                {isAdmin && <LockOutlined style={{ color: '#1677ff' }} />}
              </Space>
            </Button>
          </Dropdown>
        </Header>
        <Content style={{ margin: isMobile ? 8 : 16, minHeight: 0 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  )
}
