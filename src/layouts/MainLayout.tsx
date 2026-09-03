import { Layout, Menu, Dropdown, Avatar, Space, Button } from 'antd'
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
} from '@ant-design/icons'
import { useAuthStore } from '@/store/authStore'

const { Header, Sider, Content } = Layout

export default function MainLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, logout } = useAuthStore()
  const isAdmin = user?.role === 'ADMIN'

  const menuItems: MenuProps['items'] = [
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
      ],
    },
    {
      key: '/vault/vehicle',
      icon: <ThunderboltOutlined />,
      label: '用车管理',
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

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider theme="dark" width={220}>
        <div className="app-logo">🗝️ 百宝箱</div>
        <Menu
          theme="dark"
          mode="inline"
          items={menuItems}
          selectedKeys={[selectedKey]}
          onClick={({ key }: { key: string }) => {
            if (key.startsWith('/')) navigate(key)
          }}
        />
      </Sider>
      <Layout>
        <Header
          style={{
            background: '#fff',
            padding: '0 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            boxShadow: '0 1px 4px rgba(0,21,41,.08)',
          }}
        >
          <div />
          <Dropdown menu={{ items: userMenu }} placement="bottomRight">
            <Button type="text">
              <Space>
                <Avatar size="small" icon={<UserOutlined />} />
                <span>{user?.displayName || user?.username}</span>
                {isAdmin && <LockOutlined style={{ color: '#1677ff' }} />}
              </Space>
            </Button>
          </Dropdown>
        </Header>
        <Content style={{ margin: 16 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  )
}
