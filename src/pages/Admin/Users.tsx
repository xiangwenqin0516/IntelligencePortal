import { useEffect, useMemo, useState } from 'react'
import { Card, Table, Button, Space, App, Tag, Modal, Form, Input, Select, Popconfirm, Switch, Alert } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, UnlockOutlined, KeyOutlined } from '@ant-design/icons'
import { userApi, type PageResult } from '@/api/user'
import { useAuthStore } from '@/store/authStore'
import type { User } from '@/api/types'
import dayjs from 'dayjs'

/** 用户名修改冷却天数：一个月内只允许改一次 */
const USERNAME_COOLDOWN_DAYS = 30

export default function AdminUsers() {
  const [data, setData] = useState<PageResult<User> | null>(null)
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState<User | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [form] = Form.useForm()
  const { message } = App.useApp()
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const currentUserId = useAuthStore((s) => s.user?.id)
  const fetchMe = useAuthStore((s) => s.fetchMe)

  // 重置密码弹窗
  const [resetTarget, setResetTarget] = useState<User | null>(null)
  const [resetOpen, setResetOpen] = useState(false)
  const [resetSubmitting, setResetSubmitting] = useState(false)
  const [resetForm] = Form.useForm()

  const load = async () => {
    setLoading(true)
    try {
      setData(await userApi.list(page, pageSize))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize])

  const openCreate = () => {
    setEditing(null)
    setModalOpen(true)
  }

  const openEdit = (u: User) => {
    setEditing(u)
    setModalOpen(true)
  }

  // 根据 editing 算出 Form 的 initialValues
  // 编辑：用户信息；新建：默认值
  const formInitialValues = editing
    ? {
        username: editing.username,
        email: editing.email ?? '',
        displayName: editing.displayName ?? '',
        role: editing.role,
        status: editing.status,
      }
    : { role: 'USER' as const, status: 1 }

  /**
   * 用户名冷却：该用户在 30 天内改过用户名 → 现在不能改。
   * 返回下次可修改时间；null 表示现在可以改。
   */
  const usernameCooldown = useMemo(() => {
    if (!editing?.usernameChangedAt) return null
    const next = dayjs(editing.usernameChangedAt).add(USERNAME_COOLDOWN_DAYS, 'day')
    return next.isAfter(dayjs()) ? next : null
  }, [editing])

  // 用 key 强制 Form 在 editing 变化时重新挂载，确保 initialValues 生效
  const formKey = editing ? `edit-${editing.id}` : 'create'

  const onSubmit = async () => {
    const values = await form.validateFields()
    try {
      if (editing) {
        await userApi.update(editing.id, values)
        message.success('已更新')
        // 改的是自己的用户名时，本地缓存的用户信息也要同步刷新
        if (editing.id === currentUserId) {
          await fetchMe().catch(() => {})
        }
      } else {
        await userApi.create(values)
        message.success('已创建')
      }
      setModalOpen(false)
      load()
    } catch {
      // 错误已统一处理
    }
  }

  const onDelete = async (u: User) => {
    await userApi.delete(u.id)
    message.success('已删除')
    // 删除的是当前页最后一条且不在第一页时，回退一页，避免停在空页
    const remaining = (data?.content?.length ?? 1) - 1
    if (remaining <= 0 && page > 0) {
      setPage(page - 1)
      // page 变化会由 useEffect 触发重新加载
    } else {
      load()
    }
  }

  const onUnlock = async (u: User) => {
    await userApi.unlock(u.id)
    message.success('已解锁')
    load()
  }

  const openReset = (u: User) => {
    setResetTarget(u)
    setResetOpen(true)
  }

  const onResetSubmit = async () => {
    if (!resetTarget) return
    const values = await resetForm.validateFields()
    if (values.newPassword !== values.confirmPassword) {
      message.error('两次输入不一致')
      return
    }
    setResetSubmitting(true)
    try {
      await userApi.resetPassword(resetTarget.id, values.newPassword)
      message.success(`已重置「${resetTarget.username}」的密码`)
      setResetOpen(false)
    } finally {
      setResetSubmitting(false)
    }
  }

  const columns = [
    {
      title: 'ID',
      dataIndex: 'id',
      width: 60,
    },
    {
      title: '用户名',
      dataIndex: 'username',
    },
    {
      title: '昵称',
      dataIndex: 'displayName',
    },
    {
      title: '最近改名',
      dataIndex: 'usernameChangedAt',
      width: 150,
      render: (v?: string) => (v ? dayjs(v).format('YYYY-MM-DD HH:mm') : '-'),
    },
    {
      title: '邮箱',
      dataIndex: 'email',
    },
    {
      title: '角色',
      dataIndex: 'role',
      width: 100,
      render: (v: string) => (
        <Tag color={v === 'ADMIN' ? 'red' : 'blue'}>{v}</Tag>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (v: number) => (
        <Tag color={v === 1 ? 'green' : 'default'}>{v === 1 ? '启用' : '禁用'}</Tag>
      ),
    },
    {
      title: '最后登录',
      dataIndex: 'lastLoginAt',
      width: 160,
      render: (v?: string) => (v ? dayjs(v).format('YYYY-MM-DD HH:mm') : '-'),
    },
    {
      title: '操作',
      key: 'actions',
      width: 300,
      render: (_: unknown, r: User) => (
        <Space>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>
            编辑
          </Button>
          <Button type="link" size="small" icon={<KeyOutlined />} onClick={() => openReset(r)}>
            重置密码
          </Button>
          <Button type="link" size="small" icon={<UnlockOutlined />} onClick={() => onUnlock(r)}>
            解锁
          </Button>
          <Popconfirm
            title="确认删除"
            description={`删除「${r.username}」？`
              + (r.role === 'ADMIN' ? '（该用户为管理员）' : '')}
            okText="删除"
            okButtonProps={{ danger: true }}
            cancelText="取消"
            onConfirm={() => onDelete(r)}
          >
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <Card
        title="用户管理"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            新建用户
          </Button>
        }
      >
        <Table
          rowKey="id"
          columns={columns}
          dataSource={data?.content || []}
          loading={loading}
          scroll={{ x: 'max-content' }}
          pagination={{
            current: page + 1,
            pageSize,
            total: data?.totalElements || 0,
            onChange: (p: number, ps: number) => {
              setPage(p - 1)
              setPageSize(ps)
            },
          }}
        />
      </Card>

      <Modal
        title={editing ? `编辑用户 - ${editing.username}` : '新建用户'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={onSubmit}
        okText="保存"
        cancelText="取消"
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          preserve={false}
          key={formKey}
          initialValues={formInitialValues}
        >
          {!editing && (
            <>
              <Form.Item
                name="username"
                label="用户名"
                rules={[
                  { required: true, message: '请输入用户名' },
                  { min: 3, max: 50, message: '3-50 字符' },
                  { pattern: /^[a-zA-Z0-9_]+$/, message: '仅字母数字下划线' },
                ]}
              >
                <Input />
              </Form.Item>
              <Form.Item
                name="password"
                label="初始密码"
                rules={[
                  { required: true, message: '请输入密码' },
                  { min: 8, max: 64, message: '8-64 字符' },
                ]}
              >
                <Input.Password autoComplete="new-password" />
              </Form.Item>
            </>
          )}

          {/* 编辑已有用户：用户名可改，但 30 天内只允许改一次 */}
          {editing && (
            <>
              {usernameCooldown && (
                <Alert
                  type="warning"
                  showIcon
                  style={{ marginBottom: 16 }}
                  message={`该用户于 ${dayjs(editing.usernameChangedAt).format('YYYY-MM-DD HH:mm')} 修改过用户名，${USERNAME_COOLDOWN_DAYS} 天内只能改一次`}
                  description={`下次可修改时间：${usernameCooldown.format('YYYY-MM-DD HH:mm')}。昵称不受此限制，随时可改。`}
                />
              )}
              <Form.Item
                name="username"
                label="用户名"
                extra={
                  usernameCooldown
                    ? `冷却中，${usernameCooldown.format('YYYY-MM-DD HH:mm')} 之后才能修改`
                    : '登录用，全局唯一；30 天内只能修改一次'
                }
                rules={[
                  { required: true, message: '请输入用户名' },
                  { min: 3, max: 50, message: '3-50 字符' },
                  { pattern: /^[a-zA-Z0-9_]+$/, message: '仅字母数字下划线' },
                ]}
              >
                <Input disabled={!!usernameCooldown} />
              </Form.Item>
            </>
          )}

          <Form.Item name="email" label="邮箱" rules={[{ type: 'email', message: '邮箱格式不正确' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="displayName" label="昵称" extra="显示在列表与个人资料里，随时可改">
            <Input />
          </Form.Item>
          <Form.Item name="role" label="角色" rules={[{ required: true, message: '请选择角色' }]}>
            <Select
              options={[
                { value: 'USER', label: 'USER（普通用户）' },
                { value: 'ADMIN', label: 'ADMIN（管理员）' },
              ]}
            />
          </Form.Item>
          <Form.Item name="status" label="状态" valuePropName="checked" getValueFromEvent={(v: boolean) => (v ? 1 : 0)} getValueProps={(v: number) => ({ checked: v === 1 })}>
            <Switch checkedChildren="启用" unCheckedChildren="禁用" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={resetTarget ? `重置密码 - ${resetTarget.username}` : '重置密码'}
        open={resetOpen}
        onCancel={() => setResetOpen(false)}
        onOk={onResetSubmit}
        okText="重置"
        cancelText="取消"
        confirmLoading={resetSubmitting}
        destroyOnClose
      >
        <p style={{ marginTop: 0, color: 'rgba(0,0,0,0.45)' }}>
          不需要旧密码，重置后该用户所有已签发的登录令牌仍然有效，但旧密码立即失效。
        </p>
        <Form
          form={resetForm}
          layout="vertical"
          preserve={false}
          key={resetTarget ? `reset-${resetTarget.id}` : 'reset'}
        >
          <Form.Item
            name="newPassword"
            label="新密码"
            rules={[
              { required: true, message: '请输入新密码' },
              { min: 8, max: 64, message: '8-64 字符' },
            ]}
          >
            <Input.Password autoComplete="new-password" placeholder="8-64 字符" />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label="确认新密码"
            rules={[{ required: true, message: '请再输入一次' }]}
          >
            <Input.Password autoComplete="new-password" placeholder="再输入一次" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
