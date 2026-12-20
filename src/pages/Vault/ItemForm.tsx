import { useEffect, useState } from 'react'
import { Card, Form, Input, Select, Button, Space, App, Alert, Skeleton, Result } from 'antd'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { vaultApi } from '@/api/vault'
import type { VaultApp } from '@/api/types'
import PasswordField from '@/components/PasswordField'

export default function ItemForm() {
  const [searchParams] = useSearchParams()
  const initialAppId = searchParams.get('appId') ? Number(searchParams.get('appId')) : undefined
  const [apps, setApps] = useState<VaultApp[]>([])
  const [loading, setLoading] = useState(false)
  const [appsLoading, setAppsLoading] = useState(true)
  const [appsError, setAppsError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const navigate = useNavigate()
  const { message } = App.useApp()
  const [form] = Form.useForm()

  useEffect(() => {
    let cancelled = false
    setAppsLoading(true)
    setAppsError(false)
    vaultApi.listApps()
      .then((list) => {
        if (!cancelled) setApps(list)
      })
      .catch(() => {
        if (!cancelled) setAppsError(true)
      })
      .finally(() => {
        if (!cancelled) setAppsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  useEffect(() => {
    if (initialAppId) {
      form.setFieldValue('appId', initialAppId)
    }
  }, [initialAppId, form])

  if (appsLoading) {
    return <Card><Skeleton active /></Card>
  }

  if (appsError) {
    return (
      <Card>
        <Result
          status="error"
          title="加载应用失败"
          subTitle="无法获取应用列表，请重试。"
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

  if (apps.length === 0) {
    return (
      <Card>
        <Alert
          type="warning"
          showIcon
          message="还没有任何应用"
          description="请先到「应用管理」创建至少一个应用，然后才能添加条目。"
          action={
            <Button type="primary" onClick={() => navigate('/vault/apps')}>
              去创建
            </Button>
          }
        />
      </Card>
    )
  }

  const onFinish = async (values: {
    appId: number
    username: string
    password: string
    url?: string
    notes?: string
  }) => {
    setLoading(true)
    try {
      await vaultApi.createItem(values)
      message.success('已创建')
      navigate('/vault')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card title="新建条目">
      <Form form={form} layout="vertical" onFinish={onFinish} style={{ maxWidth: 640 }}>
        <Form.Item
          name="appId"
          label="应用"
          rules={[{ required: true, message: '请选择应用' }]}
        >
          <Select
            placeholder="选择应用"
            options={apps.map((a) => ({
              value: a.id,
              label: `${a.icon || '📦'}  ${a.name}`,
            }))}
          />
        </Form.Item>
        <Form.Item
          name="username"
          label="用户名 / 账号"
          rules={[{ required: true, max: 255, message: '请输入用户名' }]}
        >
          <Input placeholder="应用中的登录账号" autoComplete="off" />
        </Form.Item>
        <Form.Item
          name="password"
          label="密码"
          rules={[{ required: true, max: 1024, message: '请输入密码' }]}
        >
          <PasswordField placeholder="应用中的登录密码" />
        </Form.Item>
        <Form.Item name="url" label="网址">
          <Input placeholder="https://..." />
        </Form.Item>
        <Form.Item name="notes" label="备注">
          <Input.TextArea rows={3} placeholder="可选" />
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
