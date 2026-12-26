import { useEffect, useMemo, useState } from 'react'
import { Card, Descriptions, Form, Input, Button, App, Tag, Space, Alert, Modal } from 'antd'
import { useAuthStore } from '@/store/authStore'
import { authApi } from '@/api/auth'
import { accountApi } from '@/api/account'
import type { WxBinding } from '@/api/types'
import PasswordField from '@/components/PasswordField'
import dayjs from 'dayjs'

/** 用户名修改冷却天数：一个月内只允许改一次 */
const USERNAME_COOLDOWN_DAYS = 30

export default function Profile() {
  const { user, fetchMe, logout } = useAuthStore()
  const [form] = Form.useForm()
  const [loading, setLoading] = useState(false)
  const { message, modal } = App.useApp()

  // ---------- 修改昵称与用户名 ----------
  const [profileForm] = Form.useForm()
  const [profileSaving, setProfileSaving] = useState(false)

  /** 用户名冷却：30 天内改过就不能再改 */
  const usernameCooldown = useMemo(() => {
    if (!user?.usernameChangedAt) return null
    const next = dayjs(user.usernameChangedAt).add(USERNAME_COOLDOWN_DAYS, 'day')
    return next.isAfter(dayjs()) ? next : null
  }, [user])

  useEffect(() => {
    if (!user) return
    profileForm.setFieldsValue({
      username: user.username,
      displayName: user.displayName || '',
    })
  }, [user, profileForm])

  const onSaveProfile = async (values: { username: string; displayName?: string }) => {
    const payload: { username?: string; displayName?: string } = {}
    const username = (values.username || '').trim()
    const displayName = (values.displayName || '').trim()
    if (username !== user?.username) payload.username = username
    if (displayName !== (user?.displayName || '')) payload.displayName = displayName
    if (!payload.username && !payload.displayName) {
      message.info('没有改动')
      return
    }
    setProfileSaving(true)
    try {
      await authApi.updateProfile(payload)
      await fetchMe()
      message.success('已保存')
    } catch {
      // 错误已由 axios 拦截器提示
    } finally {
      setProfileSaving(false)
    }
  }

  // ---------- 微信绑定 ----------
  const [binding, setBinding] = useState<WxBinding | null>(null)
  const [bindingLoading, setBindingLoading] = useState(false)
  const [bindingError, setBindingError] = useState(false)
  const [unbindOpen, setUnbindOpen] = useState(false)
  const [unbindSubmitting, setUnbindSubmitting] = useState(false)
  const [unbindForm] = Form.useForm()

  const loadBinding = async () => {
    setBindingLoading(true)
    setBindingError(false)
    try {
      setBinding(await accountApi.wxBinding())
    } catch {
      // 业务错误由 axios 拦截器统一提示，这里保留失败态供用户重试
      setBindingError(true)
    } finally {
      setBindingLoading(false)
    }
  }

  useEffect(() => {
    loadBinding()
  }, [])

  const onUnbind = async (values: { password: string }) => {
    setUnbindSubmitting(true)
    try {
      await accountApi.wxUnbind(values.password)
      message.success('已解绑微信')
      setUnbindOpen(false)
      unbindForm.resetFields()
      await loadBinding()
    } finally {
      setUnbindSubmitting(false)
    }
  }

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
          <Descriptions.Item label="昵称">{user?.displayName || '-'}</Descriptions.Item>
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

      <Card title="修改昵称与用户名" style={{ marginBottom: 16 }}>
        {usernameCooldown && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 16 }}
            message={`你于 ${dayjs(user?.usernameChangedAt).format('YYYY-MM-DD HH:mm')} 修改过用户名，${USERNAME_COOLDOWN_DAYS} 天内只能改一次`}
            description={`下次可修改时间：${usernameCooldown.format('YYYY-MM-DD HH:mm')}。昵称不受此限制，随时可改。`}
          />
        )}
        <Form form={profileForm} layout="vertical" onFinish={onSaveProfile} style={{ maxWidth: 480 }}>
          <Form.Item
            name="username"
            label="用户名"
            extra={
              usernameCooldown
                ? `冷却中，${usernameCooldown.format('YYYY-MM-DD HH:mm')} 之后才能修改`
                : '登录用，全局唯一；一个月内只能修改一次'
            }
            rules={[
              { required: true, message: '请输入用户名' },
              { min: 3, max: 50, message: '3-50 字符' },
              { pattern: /^[a-zA-Z0-9_]+$/, message: '仅字母数字下划线' },
            ]}
          >
            <Input disabled={!!usernameCooldown} />
          </Form.Item>
          <Form.Item name="displayName" label="昵称" extra="显示在列表标题等位置，随时可改">
            <Input maxLength={100} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={profileSaving}>
            保存
          </Button>
        </Form>
      </Card>

      <Card
        title="微信绑定"
        style={{ marginBottom: 16 }}
        extra={
          <Button size="small" onClick={loadBinding} loading={bindingLoading}>
            刷新
          </Button>
        }
      >
        <Descriptions column={1} bordered size="middle">
          <Descriptions.Item label="绑定状态">
            {bindingError ? (
              <Space size={8}>
                <Tag color="red">加载失败</Tag>
                <Button size="small" type="link" onClick={loadBinding} loading={bindingLoading}>
                  重试
                </Button>
              </Space>
            ) : binding === null ? (
              <Tag>加载中…</Tag>
            ) : binding.bound ? (
              <Tag color="green">已绑定</Tag>
            ) : (
              <Tag>未绑定</Tag>
            )}
          </Descriptions.Item>
          <Descriptions.Item label="绑定时间">{binding?.wxBoundAt || '-'}</Descriptions.Item>
        </Descriptions>

        <Alert
          style={{ marginTop: 16 }}
          type="info"
          showIcon
          message="绑定操作需在微信小程序内完成"
          description="Web 端没有 wx.login()，拿不到微信登录凭证，因此这里只能查看状态和解绑。绑定后可用微信一键登录本账号。"
        />

        <Space style={{ marginTop: 16 }}>
          <Button
            danger
            disabled={bindingError || bindingLoading || !binding?.bound || !binding?.canUnbind}
            onClick={() => setUnbindOpen(true)}
          >
            解绑微信
          </Button>
          {binding?.bound && !binding.canUnbind && (
            <span className="muted">当前账号没有可用登录密码，解绑后将无法登录</span>
          )}
        </Space>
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

      <Modal
        open={unbindOpen}
        title="解绑微信"
        okText="确认解绑"
        okButtonProps={{ danger: true, loading: unbindSubmitting }}
        cancelText="取消"
        onCancel={() => {
          setUnbindOpen(false)
          unbindForm.resetFields()
        }}
        onOk={() => unbindForm.submit()}
        destroyOnClose
      >
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="解绑后这个微信号将无法再一键登录本账号，需要用用户名密码登录。"
        />
        <Form form={unbindForm} layout="vertical" onFinish={onUnbind}>
          <Form.Item
            name="password"
            label="当前密码"
            rules={[{ required: true, message: '请输入当前密码' }]}
          >
            <Input.Password autoComplete="current-password" placeholder="用于确认是本人操作" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
