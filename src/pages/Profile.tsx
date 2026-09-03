import { useState } from 'react'
import { Card, Descriptions, Form, Input, Button, App, Tag, Space } from 'antd'
import { useAuthStore } from '@/store/authStore'
import { authApi } from '@/api/auth'
import PasswordField from '@/components/PasswordField'

export default function Profile() {
  const { user, fetchMe, logout } = useAuthStore()
  const [form] = Form.useForm()
  const [loading, setLoading] = useState(false)
  const { message, modal } = App.useApp()

  const onChangePassword = async (values: { oldPassword: string; newPassword: string }) => {
    setLoading(true)
    try {
      await authApi.changePassword(values.oldPassword, values.newPassword)
      message.success('密码修改成功，请重新登录')
      modal.confirm({
        title: '重新登录',
        content: '密码已修改，需要重新登录',
        okText: '确定',
        cancelButtonProps: { style: { display: 'none' } },
        onOk: () => {
          logout()
          window.location.href = '/login'
        },
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <Card title="个人资料" style={{ marginBottom: 16 }}>
        <Descriptions column={1} bordered size="middle">
          <Descriptions.Item label="用户名">{user?.username}</Descriptions.Item>
          <Descriptions.Item label="显示名称">{user?.displayName || '-'}</Descriptions.Item>
          <Descriptions.Item label="邮箱">{user?.email || '-'}</Descriptions.Item>
          <Descriptions.Item label="角色">
            <Tag color={user?.role === 'ADMIN' ? 'red' : 'blue'}>{user?.role}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="状态">
            <Tag color={user?.status === 1 ? 'green' : 'default'}>
              {user?.status === 1 ? '启用' : '禁用'}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label="注册时间">{user?.createdAt}</Descriptions.Item>
          <Descriptions.Item label="最后登录">{user?.lastLoginAt || '-'}</Descriptions.Item>
        </Descriptions>
      </Card>

      <Card title="修改密码">
        <Form form={form} layout="vertical" onFinish={onChangePassword} style={{ maxWidth: 480 }}>
          <Form.Item
            name="oldPassword"
            label="当前密码"
            rules={[{ required: true, message: '请输入当前密码' }]}
          >
            <Input.Password autoComplete="current-password" />
          </Form.Item>
          <Form.Item
            name="newPassword"
            label="新密码"
            rules={[
              { required: true, message: '请输入新密码' },
              { min: 8, max: 64, message: '8-64 字符' },
            ]}
            extra={<span className="muted">建议大小写 + 数字 + 特殊字符</span>}
          >
            <PasswordField />
          </Form.Item>
          <Form.Item
            name="confirm"
            label="确认新密码"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: '请再次输入新密码' },
              ({ getFieldValue }: { getFieldValue: (name: string) => unknown }) => ({
                validator(_: unknown, value: string) {
                  if (!value || getFieldValue('newPassword') === value) return Promise.resolve()
                  return Promise.reject(new Error('两次输入不一致'))
                },
              }),
            ]}
          >
            <PasswordField />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit" loading={loading}>
                修改密码
              </Button>
              <Button onClick={() => fetchMe()}>刷新</Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </div>
  )
}
