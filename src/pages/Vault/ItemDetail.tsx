import { useCallback, useEffect, useState } from 'react'
import { Card, Form, Select, Input, Button, Space, App, Skeleton, Tag, Result, Progress, Switch, Alert } from 'antd'
import { CopyOutlined, ReloadOutlined, ThunderboltOutlined } from '@ant-design/icons'
import { useNavigate, useParams } from 'react-router-dom'
import { vaultApi } from '@/api/vault'
import type { VaultApp, VaultItem } from '@/api/types'
import PasswordField from '@/components/PasswordField'
import { generateStrongPassword } from '@/utils/password'
import { autoClearSupported, copyWithAutoClear } from '@/utils/clipboard'

/**
 * TOTP 验证码区块：进入时拉取一次，之后本地每秒倒计时，
 * 剩余秒数归零（验证码过期）时自动重新拉取。
 */
function TotpPanel({ itemId }: { itemId: number }) {
  const { message } = App.useApp()
  const [code, setCode] = useState('')
  const [period, setPeriod] = useState(30)
  const [remaining, setRemaining] = useState<number | null>(null)
  const [fetching, setFetching] = useState(false)
  const [failed, setFailed] = useState(false)

  const fetchCode = useCallback(async () => {
    setFetching(true)
    try {
      const r = await vaultApi.getTotp(itemId)
      setCode(r.code || '')
      setPeriod(r.period && r.period > 0 ? r.period : 30)
      setRemaining(r.secondsRemaining != null ? Number(r.secondsRemaining) : null)
      setFailed(false)
    } catch {
      // 错误已由拦截器 toast，这里标记失败并允许重试
      setFailed(true)
      setRemaining(null)
    } finally {
      setFetching(false)
    }
  }, [itemId])

  useEffect(() => {
    void fetchCode()
  }, [fetchCode])

  // 每秒倒计时
  useEffect(() => {
    if (remaining == null || remaining <= 0) return
    const timer = setTimeout(() => {
      setRemaining((s) => (s == null ? s : Math.max(0, s - 1)))
    }, 1000)
    return () => clearTimeout(timer)
  }, [remaining])

  // 倒计时归零 = 验证码过期，自动重新拉取
  useEffect(() => {
    if (remaining === 0) void fetchCode()
  }, [remaining, fetchCode])

  const formatted = code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code
  const percent = remaining != null ? Math.max(0, Math.min(100, (remaining / period) * 100)) : 0

  if (failed) {
    return (
      <Card size="small" title="两步验证（TOTP）" style={{ marginBottom: 24 }}>
        <Space>
          <span style={{ color: '#cf1322' }}>验证码获取失败</span>
          <Button size="small" onClick={() => void fetchCode()} loading={fetching}>
            重试
          </Button>
        </Space>
      </Card>
    )
  }

  return (
    <Card size="small" title="两步验证（TOTP）" style={{ marginBottom: 24, maxWidth: 640 }}>
      <Space direction="vertical" size={8} style={{ width: '100%' }}>
        <Space align="center" size={12} wrap>
          <span
            style={{
              fontSize: 30,
              fontWeight: 700,
              fontFamily: 'Menlo, Consolas, monospace',
              letterSpacing: 2,
            }}
          >
            {formatted || '------'}
          </span>
          <Button
            icon={<CopyOutlined />}
            disabled={!code}
            onClick={async () => {
              const ok = await copyWithAutoClear(code)
              if (ok) {
                message.success(
                  autoClearSupported() ? '已复制到剪贴板，30 秒后自动清空' : '已复制到剪贴板'
                )
              } else message.error('复制失败')
            }}
          >
            复制
          </Button>
          <Button
            icon={<ReloadOutlined />}
            loading={fetching}
            onClick={() => void fetchCode()}
          >
            刷新
          </Button>
        </Space>
        <Progress
          percent={Math.round(percent)}
          showInfo={false}
          size="small"
          strokeColor={remaining != null && remaining <= 5 ? '#fa8c16' : '#1677ff'}
        />
        <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
          {remaining != null ? `剩余 ${remaining} 秒，过期后自动刷新` : '正在获取验证码...'}
        </span>
      </Space>
    </Card>
  )
}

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
  // 本机保存的保管箱密钥不正确（后端 1104）
  const [keyWrong, setKeyWrong] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  // 用户点了「清除 TOTP」：保存时传空字符串通知后端清除
  const [clearTotp, setClearTotp] = useState(false)
  // 是否把用户名也加密入库（条目级开关）
  const [encryptUsername, setEncryptUsername] = useState(false)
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
    setClearTotp(false)
    Promise.all([vaultApi.getItem(itemId), vaultApi.listApps()])
      .then(([it, list]) => {
        if (cancelled) return
        setItem(it)
        setApps(list)
        // 编辑时回显条目自身的开关
        setEncryptUsername(!!it.usernameEncrypted)
        form.setFieldsValue({
          appId: it.appId,
          username: it.username,
          password: it.password === '******' ? '' : it.password,  // 留空让用户填新密码
          url: it.url,
          notes: it.notes,
          totpSecret: '',
        })
      })
      .catch((err) => {
        if (cancelled) return
        setLoadError(true)
        // 1104：本机保存的保管箱密钥不对
        setKeyWrong((err as { code?: number })?.code === 1104)
      })
      .finally(() => {
        if (!cancelled) setFetching(false)
      })
    return () => {
      cancelled = true
    }
  }, [itemId, form, reloadKey])

  const onGeneratePassword = () => {
    form.setFieldValue('password', generateStrongPassword(16))
    message.success('已生成 16 位强密码')
  }

  const onFinish = async (values: {
    appId: number
    username: string
    password?: string
    url?: string
    notes?: string
    totpSecret?: string
  }) => {
    // 条目是加密存储的、但当前没有可用密钥 → 读不到原用户名，保存会覆盖掉原数据
    if (item?.locked) {
      message.warning('缺少保管箱密钥，无法安全地保存这条条目，请先在「保管箱密钥」中解锁')
      return
    }
    setLoading(true)
    try {
      const payload: Record<string, unknown> = {
        appId: values.appId,
        username: values.username,
        url: values.url,
        notes: values.notes,
        // 是否把用户名也加密入库（条目级开关）
        encryptUsername,
      }
      // 只在用户填了新密码时才更新
      if (values.password) payload.password = values.password
      // TOTP：点过「清除」→ 传空字符串清除；填了内容 → 覆盖/新增；否则不传（不改）
      const rawTotp = (values.totpSecret || '').trim()
      if (clearTotp) payload.totpSecret = ''
      else if (rawTotp) payload.totpSecret = rawTotp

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
          title={keyWrong ? '保管箱密钥不正确' : '加载失败'}
          subTitle={
            keyWrong
              ? '本机保存的保管箱密钥不正确，条目无法解密，请重新输入密钥后再打开。'
              : '条目不存在或加载出错，请重试。'
          }
          extra={
            <Space>
              {keyWrong && (
                <Button type="primary" onClick={() => navigate('/vault/key')}>
                  去重新输入密钥
                </Button>
              )}
              <Button onClick={() => setReloadKey((k) => k + 1)}>重试</Button>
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
      {item.hasTotp && <TotpPanel itemId={item.id} />}

      {item.locked && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 24, maxWidth: 640 }}
          message="该条目用自定义密钥加密，当前浏览器没有可用密钥"
          description="读不到明文用户名，保存会覆盖掉原数据。请先到「保管箱密钥」输入密钥后重试。"
          action={
            <Button size="small" onClick={() => navigate('/vault/key')}>
              去输入密钥
            </Button>
          }
        />
      )}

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
          label="加密用户名"
          extra={
            item?.usernameEncrypted
              ? '用户名已加密入库，数据库里看不到明文'
              : '开启后用户名也用加密方式存进数据库，数据库里看不到明文'
          }
        >
          <Space>
            <Switch checked={encryptUsername} onChange={setEncryptUsername} />
            <span className="muted">加密用户名</span>
          </Space>
        </Form.Item>
        <Form.Item
          name="password"
          label="新密码"
          extra={<span className="muted">留空表示不修改密码</span>}
        >
          <PasswordField
            placeholder="不修改请留空"
            addonAfter={
              <Button icon={<ThunderboltOutlined />} onClick={onGeneratePassword}>
                生成强密码
              </Button>
            }
          />
        </Form.Item>
        <Form.Item name="url" label="网址">
          <Input />
        </Form.Item>
        <Form.Item name="notes" label="备注">
          <Input.TextArea rows={3} />
        </Form.Item>
        <Form.Item
          name="totpSecret"
          label={item.hasTotp ? 'TOTP 密钥（已配置）' : 'TOTP 密钥（可选）'}
          rules={[{ max: 512, message: '最多 512 字符' }]}
          extra={
            <span className="muted">
              {item.hasTotp
                ? '留空表示不修改两步验证；填写新密钥可覆盖'
                : '可粘贴 Base32 密钥或整条 otpauth://totp/...?secret=XXX 链接，保存后开启两步验证'}
            </span>
          }
        >
          <Input
            placeholder={item.hasTotp ? '留空表示不修改' : 'Base32 密钥 或 otpauth://totp/...?secret=XXX'}
            autoComplete="off"
            disabled={clearTotp}
          />
        </Form.Item>
        {item.hasTotp && (
          <div style={{ marginTop: -12, marginBottom: 16 }}>
            {clearTotp ? (
              <Space>
                <Tag color="red">保存后将清除两步验证</Tag>
                <Button size="small" onClick={() => setClearTotp(false)}>
                  撤销清除
                </Button>
              </Space>
            ) : (
              <Button
                size="small"
                danger
                onClick={() => {
                  setClearTotp(true)
                  form.setFieldValue('totpSecret', '')
                }}
              >
                清除 TOTP
              </Button>
            )}
          </div>
        )}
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
