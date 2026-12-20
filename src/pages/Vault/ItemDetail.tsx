import { useEffect, useState } from 'react'
import { Card, Form, Select, Input, Button, Space, App, Skeleton, Tag, Result } from 'antd'
import { useNavigate, useParams } from 'react-router-dom'
import { vaultApi } from '@/api/vault'
import type { VaultApp, VaultItem } from '@/api/types'
import PasswordField from '@/components/PasswordField'

export default function ItemDetail() {
  const { id } = useParams<{ id: string }>()
  const itemId = Number(id)
  const navigate = useNavigate()
  const { message, modal } = App.useApp()
  const [item, setItem] = useState<VaultItem | null>(null)
  const [apps, setApps] = useState<VaultApp[]>([])
  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [form] = Form.useForm()

  useEffect(() => {
    if (!itemId) {
      setFetching(false)
      setLoadError(true)
      return
    }
    let cancelled = false
    setFetching(true)
    setLoadError(false)
    Promise.all([vaultApi.getItem(itemId), vaultApi.listApps()])
      .then(([it, list]) => {
        if (cancelled) return
        setItem(it)
        setApps(list)
        form.setFieldsValue({
          appId: it.appId,
          username: it.username,
          password: it.password === '******' ? '' : it.password,  // 留空让用户填新密码
          url: it.url,
          notes: it.notes,
        })
      })
      .catch(() => {
        if (!cancelled) setLoadError(true)
      })
      .finally(() => {
        if (!cancelled) setFetching(false)
      })
    return () => {
      cancelled = true
    }
  }, [itemId, form, reloadKey])

  const onFinish = async (values: {
    appId: number
    username: string
    password?: string
    url?: string
    notes?: string
  }) => {
    setLoading(true)
    try {
      const payload: Record<string, unknown> = {
        appId: values.appId,
        username: values.username,
        url: values.url,
        notes: values.notes,
      }
      // 只在用户填了新密码时才更新
      if (values.password) payload.password = values.password
      await vaultApi.updateItem(itemId, payload)
      message.success('已保存')
      navigate('/vault')
    } finally {
      setLoading(false)
    }
  }

  const onDelete = () => {
    modal.confirm({
      title: '确认删除',
      content: '此操作不可撤销。',
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        await vaultApi.deleteItem(itemId)
        message.success('已删除')
        navigate('/vault')
      },
    })
  }

  if (fetching) return <Card><Skeleton active /></Card>
  if (loadError || !item) {
    return (
      <Card>
        <Result
          status="error"
          title="加载失败"
          subTitle="条目不存在或加载出错，请重试。"
          extra={
            <Space>
              <Button type="primary" onClick={() => setReloadKey((k) => k + 1)}>
                重试
              </Button>
              <Button onClick={() => navigate('/vault')}>返回保管箱</Button>
            </Space>
          }
        />
      </Card>
    )
  }

  return (
    <Card
      title={
        <Space>
          <span>编辑条目</span>
          <Tag color="blue">{item.appName}</Tag>
        </Space>
      }
      extra={
        <Button danger onClick={onDelete}>
          删除
        </Button>
      }
    >
      <Form form={form} layout="vertical" onFinish={onFinish} style={{ maxWidth: 640 }}>
        <Form.Item name="appId" label="应用" rules={[{ required: true, message: '请选择应用' }]}>
          <Select
            options={apps.map((a) => ({
              value: a.id,
              label: `${a.icon || '📦'}  ${a.name}`,
            }))}
          />
        </Form.Item>
        <Form.Item name="username" label="用户名 / 账号" rules={[{ required: true, message: '请输入用户名' }]}>
          <Input />
        </Form.Item>
        <Form.Item
          name="password"
          label="新密码"
          extra={<span className="muted">留空表示不修改密码</span>}
        >
          <PasswordField placeholder="不修改请留空" />
        </Form.Item>
        <Form.Item name="url" label="网址">
          <Input />
        </Form.Item>
        <Form.Item name="notes" label="备注">
          <Input.TextArea rows={3} />
        </Form.Item>
        <Form.Item>
          <Space>
            <Button type="primary" htmlType="submit" loading={loading}>
              保存
            </Button>
            <Button onClick={() => navigate(-1)}>取消</Button>
          </Space>
        </Form.Item>
      </Form>
    </Card>
  )
}
