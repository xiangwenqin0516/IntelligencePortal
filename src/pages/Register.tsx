import { useState } from 'react'
import { Form, Input, Button, Typography, App } from 'antd'
import { UserOutlined, LockOutlined, MailOutlined } from '@ant-design/icons'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'

const { Title, Text } = Typography

export default function Register() {
  const [loading, setLoading] = useState(false)
  const { register } = useAuthStore()
  const navigate = useNavigate()
  const { message } = App.useApp()

  const onFinish = async (values: { username: string; password: string; email?: string; displayName?: string }) => {
    setLoading(true)
    try {
      await register(values)
      message.success('注册成功，已自动登录')
      navigate('/vault')
    } catch (e) {
      // 错误已由 axios 拦截器统一提示
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-bg">
      <div className="auth-card" style={{ width: 440 }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>🗝️</div>
          <Title level={3} style={{ margin: 0 }}>注册账号</Title>
          <Text type="secondary">首个注册的用户自动成为管理员</Text>
        </div>
        <Form layout="vertical" onFinish={onFinish} autoComplete="off" size="large">
          <Form.Item
            name="username"
            rules={[
              { required: true, message: '请输入用户名' },
              { min: 3, max: 50, message: '3-50 字符' },
              { pattern: /^[a-zA-Z0-9_]+$/, message: '仅字母数字下划线' },
            ]}
          >
            <Input prefix={<UserOutlined />} placeholder="用户名" autoComplete="username" />
          </Form.Item>
          <Form.Item
            name="password"
            rules={[
              { required: true, message: '请输入密码' },
              { min: 8, max: 64, message: '8-64 字符' },
            ]}
            extra="建议大小写+数字+特殊字符"
          >
            <Input.Password prefix={<LockOutlined />} placeholder="密码" autoComplete="new-password" />
          </Form.Item>
          <Form.Item name="email" rules={[{ type: 'email', message: '邮箱格式不正确' }]}>
            <Input prefix={<MailOutlined />} placeholder="邮箱（可选）" />
          </Form.Item>
          <Form.Item name="displayName">
            <Input placeholder="显示名称（可选）" />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" block loading={loading}>
              注册
            </Button>
          </Form.Item>
          <div style={{ textAlign: 'center' }}>
            <Text type="secondary">已有账号？</Text>
            <Link to="/login"> 直接登录</Link>
          </div>
        </Form>
      </div>
    </div>
  )
}
