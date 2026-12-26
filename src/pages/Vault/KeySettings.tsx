import { useCallback, useEffect, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Form,
  Input,
  Result,
  Skeleton,
  Space,
  Switch,
  Tag,
} from 'antd'
import { KeyOutlined, SafetyCertificateOutlined, DownloadOutlined, UploadOutlined } from '@ant-design/icons'
import { vaultApi } from '@/api/vault'
import type { VaultKeyStatus } from '@/api/types'
import { clearVaultKey, getVaultKey, setVaultKey } from '@/utils/vaultKey'
import { useAuthStore } from '@/store/authStore'
import dayjs from 'dayjs'

/**
 * 保管箱自定义密钥设置。
 *
 * 密钥只存在用户自己的浏览器里（服务端只保存盐 + 校验密文），
 * 所以这里同时管两件事：
 *   1. 服务端是否启用了自定义密钥（启用 / 更换 / 停用）；
 *   2. 本机是否保存了密钥（换设备、清缓存后要重新输入）。
 */

// 使用指南卡片里的排版（模块级常量，避免每次渲染新建对象）
const guideExampleStyle: React.CSSProperties = {
  padding: 12,
  background: '#f4f5f7',
  borderRadius: 8,
}
const guideStepStyle: React.CSSProperties = {
  display: 'flex',
  gap: 12,
  alignItems: 'flex-start',
  marginTop: 12,
}
const guideNumStyle: React.CSSProperties = {
  flex: 'none',
  width: 24,
  height: 24,
  lineHeight: '24px',
  textAlign: 'center',
  borderRadius: 12,
  background: '#1677ff',
  color: '#fff',
  fontWeight: 600,
}
export default function VaultKeySettings() {
  const { message } = App.useApp()
  const username = useAuthStore((s) => s.user?.username)
  const [status, setStatus] = useState<VaultKeyStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [encryptUsernames, setEncryptUsernames] = useState(true)
  const [localKey, setLocalKey] = useState('')
  const [importKey, setImportKey] = useState('')
  // 使用指南：给非技术用户看的图文步骤。
  // 第一次访问展开；用户主动展开过一次后记住，以后默认收起（别把下面的操作区挤到屏幕外）。
  const [showGuide, setShowGuide] = useState(() => {
    try {
      return localStorage.getItem('vault-guide-seen') !== '1'
    } catch {
      return true
    }
  })
  const toggleGuide = () => {
    setShowGuide((v) => {
      const next = !v
      if (next) {
        try {
          localStorage.setItem('vault-guide-seen', '1')
        } catch {
          // 隐私模式下写不了，忽略
        }
      }
      return next
    })
  }
  // 第一次展开时记一笔：以后默认收起
  useEffect(() => {
    if (!showGuide) return
    try {
      localStorage.setItem('vault-guide-seen', '1')
    } catch {
      // 隐私模式下写不了，忽略
    }
  }, [showGuide])
  const [form] = Form.useForm()
  // 停用表单用独立的 form 实例：两个 Form 共用一个实例会互相覆盖字段
  const [disableForm] = Form.useForm()

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(false)
    try {
      const s = await vaultApi.keyStatus()
      setStatus(s)
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const enabled = !!status?.enabled
  const keyValid = status?.keyValid

  /** 启用：只需新密钥 */
  const onEnable = async (values: { key: string; confirm: string }) => {
    setSubmitting(true)
    try {
      const s = await vaultApi.enableKey(values.key, undefined, encryptUsernames)
      // 密钥只保存在本机，服务端不存
      setVaultKey(values.key)
      setStatus(s)
      form.resetFields()
      message.success('已启用自定义密钥')
    } catch (e) {
      message.error(e instanceof Error ? e.message : '启用失败')
    } finally {
      setSubmitting(false)
    }
  }

  /** 更换：必须提供当前密钥 */
  const onChange = async (values: { currentKey: string; key: string; confirm: string }) => {
    setSubmitting(true)
    try {
      const s = await vaultApi.enableKey(values.key, values.currentKey, encryptUsernames)
      setVaultKey(values.key)
      setStatus(s)
      form.resetFields()
      message.success('已更换密钥')
    } catch (e) {
      message.error(e instanceof Error ? e.message : '更换失败')
    } finally {
      setSubmitting(false)
    }
  }

  /** 停用：必须提供当前密钥 */
  const onDisable = async (values: { currentKey: string }) => {
    setSubmitting(true)
    try {
      const s = await vaultApi.disableKey(values.currentKey)
      clearVaultKey()
      setStatus(s)
      disableForm.resetFields()
      message.success('已停用自定义密钥')
    } catch (e) {
      message.error(e instanceof Error ? e.message : '停用失败')
    } finally {
      setSubmitting(false)
    }
  }

  /** 在本机输入并验证密钥（换设备 / 清缓存后用） */
  const onSaveLocal = async () => {
    const key = localKey.trim()
    if (!key) {
      message.warning('请输入保管箱密钥')
      return
    }
    setSubmitting(true)
    try {
      // 先保存再校验：校验用的就是刚保存的这份密钥
      setVaultKey(key)
      const s = await vaultApi.keyStatus()
      if (s?.keyValid === true) {
        setStatus(s)
        setLocalKey('')
        message.success('密钥正确，已解锁')
      } else {
        clearVaultKey()
        message.error('密钥不正确')
      }
    } catch {
      clearVaultKey()
      message.error('校验失败')
    } finally {
      setSubmitting(false)
    }
  }

  const onForgetLocal = () => {
    clearVaultKey()
    setLocalKey('')
    message.success('已清除本机密钥')
    void load()
  }

  /**
   * 导出密钥备份文件。
   *
   * 密钥只存在浏览器里（服务端只留盐 + 校验密文），所以必须让用户自己留一份：
   * 换设备、清浏览器缓存、换浏览器都会丢，丢了就再也解不开保管箱。
   */
  const onExportKey = () => {
    const key = getVaultKey()
    if (!key) {
      message.warning('本机没有保存密钥，无法导出')
      return
    }
    const text = [
      '百宝箱 · 保管箱密钥备份',
      `导出时间：${new Date().toLocaleString()}`,
      `账号：${username || '-'}`,
      '',
      `密钥：${key}`,
      '',
      '⚠ 拿到这串字符的任何人都能解开你的保管箱，请妥善保管，不要转发给任何人。',
      '恢复方法：打开「保管箱密钥」页 → 在「导入密钥」框里粘贴上面「密钥：」后面的内容 → 点「恢复并验证」。',
    ].join('\n')
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `保管箱密钥备份-${dayjs().format('YYYYMMDD-HHmm')}.txt`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    message.success('已导出备份文件，请存到安全的地方')
  }

  /** 导入备份的密钥：粘贴 → 存到本机 → 校验 */
  const onImportKey = async () => {
    const key = importKey.trim()
    if (!key) {
      message.warning('请先粘贴备份的密钥')
      return
    }
    setSubmitting(true)
    try {
      // 先存再校验：校验用的就是刚存进去的这份
      setVaultKey(key)
      const s = await vaultApi.keyStatus()
      if (s?.keyValid === true) {
        setStatus(s)
        setImportKey('')
        message.success('密钥正确，已恢复')
      } else {
        clearVaultKey()
        message.error('密钥不正确')
      }
    } catch {
      clearVaultKey()
      message.error('校验失败')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <Card><Skeleton active /></Card>

  if (loadError || !status) {
    return (
      <Card>
        <Result
          status="error"
          title="加载失败"
          subTitle="无法获取密钥状态，请重试。"
          extra={<Button type="primary" onClick={() => void load()}>重试</Button>}
        />
      </Card>
    )
  }

  return (
    <Space direction="vertical" size={16} style={{ width: '100%', maxWidth: 720 }}>
      {/* ---------- 使用指南：给非技术用户看的第一份说明书 ---------- */}
      <Card
        title="使用指南（第一次用先看这里）"
        extra={
          <Button size="small" onClick={toggleGuide}>
            {showGuide ? '收起指南' : '展开图文步骤（约 2 分钟）'}
          </Button>
        }
      >
        <Alert
          type="info"
          showIcon
          message="「本机密钥」= 你自己设定的那串字符"
          description="它只保存在这台设备（浏览器 localStorage）上，服务器只留一把「锁」，连你的条目都解不开。平时用保管箱不用手动输入，网页会自动带上它。"
        />
        {showGuide && (
          <div style={{ marginTop: 16 }}>
            <div style={guideExampleStyle}>
              <span className="strong">举个例子（照着做一遍就会）</span>
              <div className="muted" style={{ marginTop: 4 }}>
                小王在电脑上存了「京东 / wangxiaowang / Abc@1234」，密钥用 MyVault#2026
              </div>
            </div>

            {[
              {
                n: '1',
                t: '开启：在「启用自定义密钥」里把密钥输入两遍',
                d: '两遍必须一样，点「启用自定义密钥」后会提示已启用，密钥自动存在这台浏览器上。',
              },
              {
                n: '2',
                t: '备份（这一步别省）',
                d: '同一页「备份与恢复」→ 点「导出密钥备份文件」，浏览器会下载一个 .txt。这份就是备用钥匙：备份在，换电脑才进得去。',
              },
              {
                n: '3',
                t: '平时用：什么都不用多做',
                d: '打开保管箱直接看密码、添加条目，密钥由网页自动带上。',
              },
              {
                n: '4',
                t: '换电脑：旧机导出 → 新机导入',
                d: '旧电脑导出的 .txt（或你另存的备份）→ 新电脑「导入密钥」框里粘贴 → 点「恢复并验证」→ 提示「密钥正确，已恢复」，保管箱立刻恢复。',
              },
            ].map((s) => (
              <div key={s.n} style={guideStepStyle}>
                <div style={guideNumStyle}>{s.n}</div>
                <div>
                  <span className="strong">{s.t}</span>
                  <div className="muted" style={{ marginTop: 2 }}>
                    {s.d}
                  </div>
                </div>
              </div>
            ))}

            <div style={{ marginTop: 16 }}>
              {[
                {
                  q: '换了电脑条目全是 🔒？',
                  a: '正常现象，新设备还没有你的密钥，按第 4 步导入即可。',
                },
                {
                  q: '提示「密钥不正确」？',
                  a: '点「去重新输入密钥」，输入你现在真正在用的那串。',
                },
                {
                  q: '密钥忘了能找回吗？',
                  a: '找不回——服务器只存「锁」不存密钥，这正是它安全的原因。所以第 2 步别省。',
                },
                {
                  q: '备份文件能发给别人吗？',
                  a: '能。拿到密钥就等于拿到你整个保管箱，请只自己留着。',
                },
                {
                  q: '「停用自定义密钥」是干嘛的？',
                  a: '把条目改回由服务器加密（服务器能解开）；停用同样要输入当前密钥。',
                },
              ].map((row) => (
                <div key={row.q} style={{ ...guideStepStyle, marginBottom: 8 }}>
                  <div style={{ ...guideNumStyle, background: 'rgba(0,0,0,0.45)' }}>Q</div>
                  <div>
                    <span className="strong">{row.q}</span>
                    <div className="muted" style={{ marginTop: 2 }}>
                      {row.a}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ ...guideExampleStyle, background: '#fff7e6', marginTop: 8 }}>
              <span className="muted">
                小建议：密钥至少 12 位，别用生日手机号；一个账号一把密钥，别和家人共用；
                备份放两处（本地文件 + 一个私密位置），别只放浏览器缓存里。
              </span>
            </div>
          </div>
        )}
      </Card>

      <Card
        title={
          <Space>
            <SafetyCertificateOutlined />
            <span>自定义密钥</span>
            <Tag color={enabled ? 'blue' : 'default'}>{enabled ? '已启用' : '未启用'}</Tag>
          </Space>
        }
      >
        {!enabled ? (
          <Alert
            type="info"
            showIcon
            message="启用后，条目用你自己设定的密钥加密"
            description="密钥只保存在这台设备上，服务端只留盐和校验值——就算整个数据库被拖走，没有你的密钥也解不开任何条目。"
          />
        ) : (
          <Space direction="vertical" size={8}>
            <Space size={8} wrap>
              <Tag color="blue">启用于 {status.createdAt?.replace('T', ' ').slice(0, 16)}</Tag>
              {status.updatedAt && status.updatedAt !== status.createdAt && (
                <Tag>更新于 {status.updatedAt.replace('T', ' ').slice(0, 16)}</Tag>
              )}
            </Space>
            {keyValid === true && <Alert type="success" showIcon message="本机已保存密钥，保管箱可以正常解密。" />}
            {keyValid === false && (
              <Alert
                type="warning"
                showIcon
                message="本机保存的密钥已失效（可能换过密钥），请重新输入。"
              />
            )}
            {keyValid === undefined && (
              <Alert
                type="warning"
                showIcon
                message="本机还没保存密钥，换设备或清缓存后需要重新输入才能解密。"
              />
            )}
          </Space>
        )}

        <div style={{ marginTop: 16 }}>
          <Space direction="vertical" size={8} style={{ width: '100%' }}>
            <Space>
              <Input.Password
                placeholder="输入你的保管箱密钥"
                value={localKey}
                onChange={(e) => setLocalKey(e.target.value)}
                style={{ width: 320 }}
              />
              <Button onClick={onSaveLocal} loading={submitting}>
                保存并验证
              </Button>
              {getVaultKey() && (
                <Button onClick={onForgetLocal} danger>
                  清除本机密钥
                </Button>
              )}
            </Space>
            <span className="muted">
              密钥只保存在这台设备（浏览器 localStorage），不会上传到服务器存储。
            </span>
          </Space>
        </div>
      </Card>

      {enabled && (
        <Card title="备份与恢复">
          <Alert
            type="warning"
            showIcon
            message="密钥只保存在这台设备上"
            description="换电脑、清浏览器缓存、换浏览器都会丢，丢了就再也解不开保管箱——请务必导出一份存在自己手里。"
          />
          <Space direction="vertical" size={16} style={{ width: '100%', marginTop: 16 }}>
            <Space wrap>
              <Button icon={<DownloadOutlined />} onClick={onExportKey}>
                导出密钥备份文件
              </Button>
            </Space>
            <div className="muted">
              导出的是一个 .txt 文件，里面包含密钥与恢复说明。存到网盘 / 备忘录都行，
              但别发给别人——拿到密钥就等于拿到你的保管箱。
            </div>
            <Input.TextArea
              placeholder="粘贴之前导出的密钥，恢复到这台设备"
              value={importKey}
              onChange={(e) => setImportKey(e.target.value)}
              autoSize={{ minRows: 2, maxRows: 4 }}
            />
            <Button icon={<UploadOutlined />} onClick={onImportKey} loading={submitting}>
              恢复并验证
            </Button>
          </Space>
        </Card>
      )}

      <Card title={enabled ? '更换密钥' : '启用自定义密钥'}>
        <Form
          form={form}
          layout="vertical"
          onFinish={enabled ? onChange : onEnable}
          style={{ maxWidth: 480 }}
        >
          {enabled && (
            <Form.Item
              name="currentKey"
              label="当前密钥"
              rules={[{ required: true, message: '请输入当前密钥' }]}
              extra="没有当前密钥就无法解开存量条目，服务端会拒绝更换。"
            >
              <Input.Password autoComplete="off" />
            </Form.Item>
          )}
          <Form.Item
            name="key"
            label={enabled ? '新密钥' : '保管箱密钥'}
            rules={[
              { required: true, message: '请输入密钥' },
              { min: 8, message: '密钥至少 8 个字符' },
            ]}
          >
            <Input.Password autoComplete="off" />
          </Form.Item>
          <Form.Item
            name="confirm"
            label="确认密钥"
            dependencies={['key']}
            rules={[
              { required: true, message: '请再输入一次' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('key') === value) return Promise.resolve()
                  return Promise.reject(new Error('两次输入不一致'))
                },
              }),
            ]}
          >
            <Input.Password autoComplete="off" />
          </Form.Item>

          <Form.Item>
            <Space>
              <Switch checked={encryptUsernames} onChange={setEncryptUsernames} />
              <span>同时加密已有条目的用户名</span>
            </Space>
            <div className="muted" style={{ marginTop: 4 }}>
              关掉后，已有条目的用户名仍以明文保存；密码始终是加密的。
            </div>
          </Form.Item>

          <Button type="primary" htmlType="submit" loading={submitting}>
            {enabled ? '更换密钥' : '启用密钥'}
          </Button>
        </Form>
      </Card>

      {enabled && (
        <Card title="停用自定义密钥">
          <Alert
            type="warning"
            showIcon
            message="停用后所有条目改回由服务器主密钥加密，服务器可以解开它们。"
          />
          <Form form={disableForm} layout="vertical" onFinish={onDisable} style={{ maxWidth: 480, marginTop: 16 }}>
            <Form.Item
              name="currentKey"
              label="当前密钥"
              rules={[{ required: true, message: '请输入当前密钥' }]}
            >
              <Input.Password autoComplete="off" />
            </Form.Item>
            <Button danger htmlType="submit" loading={submitting}>
              停用密钥
            </Button>
          </Form>
        </Card>
      )}

      <Card>
        <Space direction="vertical" size={8}>
          <Space>
            <KeyOutlined />
            <span className="strong">它是怎么工作的</span>
          </Space>
          <span className="muted">
            客户端用你输入的密钥派生出加密密钥（PBKDF2），请求时把它放在 X-Vault-Key
            请求头里；服务端用同样的盐派生后校验，正确才返回明文。
            服务端数据库里只有盐、迭代次数和一个校验密文，没有你的密钥。
          </span>
        </Space>
      </Card>
    </Space>
  )
}
