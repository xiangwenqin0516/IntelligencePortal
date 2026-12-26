import { useEffect, useState } from 'react'
import { Card, Form, Input, Select, Button, Space, App, Alert, Skeleton, Result, Switch } from 'antd'
import { ThunderboltOutlined } from '@ant-design/icons'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { vaultApi } from '@/api/vault'
import type { VaultApp } from '@/api/types'
import PasswordField from '@/components/PasswordField'
import { generateStrongPassword } from '@/utils/password'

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
  // 是否把用户名也加密入库（条目级开关）
  const [encryptUsername, setEncryptUsername] = useState(false)
  // 服务端是否启用了自定义密钥（决定新建时的默认值）
  const [customKeyEnabled, setCustomKeyEnabled] = useState(false)
  // 本机保存的保管箱密钥不对（服务端已启用自定义密钥，但本机密钥校验失败）
  const [keyInvalid, setKeyInvalid] = useState(false)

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

  /**
   * 查询服务端是否启用了自定义密钥。
   * 启用了 → 新建条目默认把用户名也加密（否则用户名会以明文躺在库里，
   * 自定义密钥的意义就打了折扣）；用户仍可手动关掉。
   */
  useEffect(() => {
    let cancelled = false
    vaultApi
      .keyStatus()
      .then((s) => {
        if (cancelled) return
        const enabled = !!s?.enabled
        setCustomKeyEnabled(enabled)
        setEncryptUsername(enabled)
        // 已启用自定义密钥但本机密钥校验不通过 → 保存时会被后端拒绝，先提示
        setKeyInvalid(enabled && s?.keyValid === false)
      })
      .catch(() => {
        // 查不到就保持默认（不加密用户名），不影响创建
      })
    return () => {
      cancelled = true
    }
  }, [])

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

  const onGeneratePassword = () => {
    form.setFieldValue('password', generateStrongPassword(16))
    message.success('已生成 16 位强密码')
  }

  const onFinish = async (values: {
    appId: number
    username: string
    password: string
    url?: string
    notes?: string
    totpSecret?: string
  }) => {
    const totp = values.totpSecret?.trim()
    setLoading(true)
    try {
      await vaultApi.createItem({
        appId: values.appId,
        username: values.username,
        password: values.password,
        url: values.url,
        notes: values.notes,
        // 留空不传，表示不启用两步验证
        ...(totp ? { totpSecret: totp } : {}),
        // 是否把用户名也加密入库
        encryptUsername,
      })
      message.success('已创建')
      navigate('/vault')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card title="新建条目">
      {keyInvalid && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message="本机保存的保管箱密钥不正确"
          description="已启用自定义密钥时，条目必须用你的密钥加密。请先到「保管箱密钥」重新输入，否则无法保存。"
          action={
            <Button size="small" onClick={() => navigate('/vault/key')}>
              去重新输入密钥
            </Button>
          }
        />
      )}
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
        <Form.Item label="加密用户名" extra={
          customKeyEnabled
            ? '已启用自定义密钥，建议保持开启：数据库里看不到明文用户名'
            : '开启后用户名也用加密方式存进数据库，数据库里看不到明文'
        }>
          <Space>
            <Switch checked={encryptUsername} onChange={setEncryptUsername} />
            <span className="muted">加密用户名</span>
          </Space>
        </Form.Item>
        <Form.Item
          name="password"
          label="密码"
          rules={[{ required: true, max: 1024, message: '请输入密码' }]}
        >
          <PasswordField
            placeholder="应用中的登录密码"
            addonAfter={
              <Button icon={<ThunderboltOutlined />} onClick={onGeneratePassword}>
                生成强密码
              </Button>
            }
          />
        </Form.Item>
        <Form.Item name="url" label="网址">
          <Input placeholder="https://..." />
        </Form.Item>
        <Form.Item
          name="totpSecret"
          label="TOTP 密钥（可选）"
          rules={[{ max: 512, message: '最多 512 字符' }]}
          extra={
            <span className="muted">
              可粘贴 Base32 密钥，或整条 otpauth://totp/...?secret=XXX 链接；保存后可在详情页查看动态验证码
            </span>
          }
        >
          <Input
            placeholder="Base32 密钥 或 otpauth://totp/...?secret=XXX"
            autoComplete="off"
          />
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
