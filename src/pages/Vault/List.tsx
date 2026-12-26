import React, { useEffect, useRef, useState } from 'react'
import { Card, Table, Input, Switch, Space, Button, App, Tooltip, Segmented, Grid, Alert } from 'antd'
import { SearchOutlined, EyeOutlined, CopyOutlined, EditOutlined, DeleteOutlined, PlusOutlined, ImportOutlined, KeyOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { vaultApi } from '@/api/vault'
import type { VaultItem, VaultApp } from '@/api/types'
import { autoClearSupported, copyWithAutoClear } from '@/utils/clipboard'
import { safeHttpUrl } from '@/utils/url'
import { ResizableTitle } from '@/components/ResizableTitle'
import dayjs from 'dayjs'

const MASK = '******'

// 默认列宽（首次加载时用；用户拖拽后会保存到 localStorage）
const DEFAULT_COL_WIDTHS: Record<string, number> = {
  app: 180,
  username: 200,
  password: 220,
  url: 260,
  notes: 200,
  updatedAt: 160,
  actions: 140,
}

const COL_WIDTHS_KEY = 'vault-list-col-widths'

function loadColWidths(): Record<string, number> {
  try {
    const saved = localStorage.getItem(COL_WIDTHS_KEY)
    if (saved) {
      const parsed = JSON.parse(saved)
      // 与默认值合并（防止新增列时旧数据缺字段）
      return { ...DEFAULT_COL_WIDTHS, ...parsed }
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_COL_WIDTHS }
}

export default function VaultList() {
  const [items, setItems] = useState<VaultItem[]>([])
  const [apps, setApps] = useState<VaultApp[]>([])
  const [loading, setLoading] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [appId, setAppId] = useState<number | 'all'>('all')
  const [showAll, setShowAll] = useState(false)  // 批量显示所有密码
  const [revealed, setRevealed] = useState<Set<number>>(new Set())  // 单条已显示的
  const [colWidths, setColWidths] = useState<Record<string, number>>(loadColWidths)
  const [lockedCount, setLockedCount] = useState(0)
  // 保管箱密钥带了但不对（后端 1104）：列表拉不到内容，明确提示重新输入
  const [keyWrong, setKeyWrong] = useState(false)
  const navigate = useNavigate()
  const { message, modal } = App.useApp()

  // 响应式：手机端只保留"应用/用户名/操作"3 列，其他详情进编辑页看
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  /** 拖拽列宽时同步保存到 localStorage */
  const updateColWidth = (key: string, w: number) => {
    setColWidths((prev) => {
      const next = { ...prev, [key]: w }
      try {
        localStorage.setItem(COL_WIDTHS_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
  }

  // 请求序号：快速切换筛选时只接受最后一次请求的响应，避免慢响应覆盖新结果
  const loadSeqRef = useRef(0)

  const load = async () => {
    const seq = ++loadSeqRef.current
    setLoading(true)
    try {
      const params: { appId?: number; keyword?: string; reveal: boolean } = { reveal: showAll }
      if (appId !== 'all') params.appId = appId
      if (keyword.trim()) params.keyword = keyword.trim()
      const [list, appList] = await Promise.all([
        vaultApi.listItems(params),
        vaultApi.listApps(),
      ])
      if (seq !== loadSeqRef.current) return
      setItems(list)
      setApps(appList)
      // 有多少条因缺少保管箱密钥而解不出来（前端提示用）
      setLockedCount(list.filter((it) => it.locked).length)
      // 列表已重新拉取（未勾选“显示所有”时密码重新打码），清空单条揭示状态，
      // 避免眼睛图标显示为“已揭示”而密码实际是掩码
      setRevealed(new Set())
      setKeyWrong(false)
    } catch (err) {
      // 1104：本机保存的保管箱密钥不正确（错误提示已由 axios 拦截器弹出）
      setKeyWrong((err as { code?: number })?.code === 1104)
    } finally {
      if (seq === loadSeqRef.current) setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appId, showAll])

  const revealOne = async (item: VaultItem) => {
    if (revealed.has(item.id)) {
      const next = new Set(revealed)
      next.delete(item.id)
      setRevealed(next)
      // 列表里也同步刷新
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, password: MASK } : it)),
      )
      return
    }
    try {
      const { password } = await vaultApi.revealItem(item.id)
      const next = new Set(revealed)
      next.add(item.id)
      setRevealed(next)
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, password } : it)),
      )
    } catch {
      // 错误已由 axios 拦截器提示
    }
  }

  const handleDelete = (item: VaultItem) => {
    modal.confirm({
      title: '确认删除',
      content: `确定删除「${item.appName} / ${item.username}」吗？此操作不可撤销。`,
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        await vaultApi.deleteItem(item.id)
        message.success('已删除')
        load()
      },
    })
  }

  const copyPassword = async (item: VaultItem) => {
    let pwd = item.password
    if (pwd === MASK) {
      try {
        const r = await vaultApi.revealItem(item.id)
        pwd = r.password
      } catch {
        message.error('获取明文失败')
        return
      }
    }
    const ok = await copyWithAutoClear(pwd)
    if (ok) {
      message.success(
        autoClearSupported() ? '密码已复制，30 秒后自动清空剪贴板' : '密码已复制'
      )
    } else message.error('复制失败')
  }

  const copyText = async (text: string, label: string) => {
    const ok = await copyWithAutoClear(text)
    if (ok) {
      message.success(
        autoClearSupported()
          ? `${label}已复制，30 秒后自动清空剪贴板`
          : `${label}已复制`
      )
    } else message.error('复制失败')
  }

  // 切换"显示所有"时强制刷新列表
  const onToggleShowAll = async (val: boolean) => {
    setShowAll(val)
    if (val) setRevealed(new Set())
  }

  const columns = [
    {
      title: (
        <ResizableTitle
          width={colWidths.app}
          onResize={(w) => updateColWidth('app', w)}
        >
          应用
        </ResizableTitle>
      ),
      dataIndex: 'appName',
      key: 'appName',
      width: colWidths.app,
      render: (v: string, r: VaultItem) => {
        const app = apps.find((a) => a.id === r.appId)
        return (
          <Space>
            <span style={{ fontSize: 18 }}>{app?.icon || '📦'}</span>
            <span>{v}</span>
          </Space>
        )
      },
    },
    {
      title: (
        <ResizableTitle
          width={colWidths.username}
          onResize={(w) => updateColWidth('username', w)}
        >
          用户名
        </ResizableTitle>
      ),
      dataIndex: 'username',
      key: 'username',
      width: colWidths.username,
      render: (v: string, r: VaultItem) =>
        r.locked ? (
          <Tooltip title="该条目用你的保管箱密钥加密，当前浏览器没有可用密钥">
            <span style={{ color: 'rgba(0,0,0,0.45)' }}>🔒 已加密</span>
          </Tooltip>
        ) : (
          <Space size={4}>
            <span style={{ fontFamily: 'monospace' }}>{v}</span>
            <Tooltip title="复制用户名">
              <Button
                type="text"
                size="small"
                icon={<CopyOutlined />}
                onClick={() => copyText(r.username, '用户名')}
              />
            </Tooltip>
          </Space>
        ),
    },
    {
      title: (
        <ResizableTitle
          width={colWidths.password}
          onResize={(w) => updateColWidth('password', w)}
        >
          密码
        </ResizableTitle>
      ),
      dataIndex: 'password',
      key: 'password',
      width: colWidths.password,
      hidden: isMobile,
      render: (v: string, r: VaultItem) => (
        <Space>
          <span style={{ fontFamily: 'monospace' }}>{v}</span>
          <Tooltip title="显示/隐藏">
            <Button
              type="text"
              size="small"
              icon={revealed.has(r.id) || (showAll && v !== MASK) ? <EyeOutlined /> : <EyeInvisible />}
              onClick={() => revealOne(r)}
            />
          </Tooltip>
          <Tooltip title="复制">
            <Button type="text" size="small" icon={<CopyOutlined />} onClick={() => copyPassword(r)} />
          </Tooltip>
        </Space>
      ),
    },
    {
      title: (
        <ResizableTitle
          width={colWidths.url}
          onResize={(w) => updateColWidth('url', w)}
        >
          网址
        </ResizableTitle>
      ),
      dataIndex: 'url',
      key: 'url',
      width: colWidths.url,
      ellipsis: true,
      hidden: isMobile,
      render: (v?: string) => {
        if (!v) return <span className="muted">-</span>
        const href = safeHttpUrl(v)
        return (
          <Space size={4}>
            {href ? (
              <a href={href} target="_blank" rel="noreferrer" style={{ flex: 1, minWidth: 0 }} title={v}>
                {v}
              </a>
            ) : (
              // 非 http/https 协议（javascript:、data: 等）降级为纯文本，不渲染成链接
              <span style={{ flex: 1, minWidth: 0 }} title={v}>{v}</span>
            )}
            <Tooltip title="复制网址">
              <Button
                type="text"
                size="small"
                icon={<CopyOutlined />}
                onClick={() => copyText(v, '网址')}
              />
            </Tooltip>
          </Space>
        )
      },
    },
    {
      title: (
        <ResizableTitle
          width={colWidths.notes}
          onResize={(w) => updateColWidth('notes', w)}
        >
          备注
        </ResizableTitle>
      ),
      dataIndex: 'notes',
      key: 'notes',
      width: colWidths.notes,
      ellipsis: true,
      hidden: isMobile,
    },
    {
      title: (
        <ResizableTitle
          width={colWidths.updatedAt}
          onResize={(w) => updateColWidth('updatedAt', w)}
        >
          更新时间
        </ResizableTitle>
      ),
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: colWidths.updatedAt,
      render: (v: string) => dayjs(v).format('YYYY-MM-DD HH:mm'),
      hidden: isMobile,
    },
    {
      title: (
        <ResizableTitle
          width={colWidths.actions}
          onResize={(w) => updateColWidth('actions', w)}
        >
          操作
        </ResizableTitle>
      ),
      key: 'actions',
      width: colWidths.actions,
      render: (_: unknown, r: VaultItem) => (
        <Space>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => navigate(`/vault/items/${r.id}`)}>
            编辑
          </Button>
          <Button type="link" size="small" danger icon={<DeleteOutlined />} onClick={() => handleDelete(r)}>
            删除
          </Button>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <Card
        title="我的保管箱"
        extra={
          <Space>
            <Button icon={<KeyOutlined />} onClick={() => navigate('/vault/key')}>
              保管箱密钥
            </Button>
            <Button icon={<ImportOutlined />} onClick={() => navigate('/vault/import')}>
              粘贴导入
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/vault/items/new')}>
              新建条目
            </Button>
          </Space>
        }
      >
        {keyWrong && (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 16 }}
            message="本机保存的保管箱密钥不正确，条目无法解密"
            action={
              <Button size="small" onClick={() => navigate('/vault/key')}>
                去重新输入密钥
              </Button>
            }
          />
        )}
        {lockedCount > 0 && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 16 }}
            message={`有 ${lockedCount} 条条目用了自定义密钥加密，当前浏览器没有可用密钥，显示为「已加密」`}
            action={
              <Button size="small" onClick={() => navigate('/vault/key')}>
                去输入密钥
              </Button>
            }
          />
        )}
        <div className="page-filters">
          {/* Segmented 多 app 时在窄屏横向滚动 */}
          <div className="segmented-scroll" style={{ flex: '1 1 100%' }}>
            <Segmented
              value={appId}
              onChange={(v: number | 'all') => setAppId(v)}
              options={[
                { label: '全部', value: 'all' },
                ...apps.map((a) => ({ label: `${a.icon || '📦'} ${a.name} (${a.itemCount})`, value: a.id })),
              ]}
            />
          </div>
          <Input
            allowClear
            placeholder="搜索用户名 / 备注"
            prefix={<SearchOutlined />}
            value={keyword}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setKeyword(e.target.value)}
            onPressEnter={load}
          />
          <Button onClick={load} type="primary">搜索</Button>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Switch checked={showAll} onChange={onToggleShowAll} />
            <span>显示所有密码</span>
          </span>
        </div>

        <Table
          rowKey="id"
          columns={columns}
          dataSource={items}
          loading={loading}
          pagination={false}
          size="middle"
          scroll={{ x: 'max-content' }}
        />
      </Card>
    </div>
  )
}

// 兼容占位（EyeInvisible）
function EyeInvisible() {
  return <span style={{ display: 'inline-block', width: 14, height: 14, opacity: 0.4 }}>🙈</span>
}
