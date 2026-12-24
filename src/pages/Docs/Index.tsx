import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  App, Button, Card, Col, DatePicker, Empty, Form, Input, InputNumber, Modal, Popconfirm,
  Row, Select, Space, Switch, Table, Tag,
} from 'antd'
import {
  CopyOutlined, DeleteOutlined, EditOutlined, EyeOutlined, IdcardOutlined, PlusOutlined,
  ReloadOutlined,
} from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { docCardApi } from '@/api/docs'
import type { DocCard, DocCardRequest, DocType, PlanStatus } from '@/api/types'
import { DOC_TYPE_LABEL } from '@/api/types'
import { daysLeftText, planStatusColor } from '@/utils/plan'
import { autoClearSupported, copyWithAutoClear } from '@/utils/clipboard'
import StatGrid from '@/components/ledger/StatGrid'

type DocCardFormValues = {
  docType?: DocType
  name: string
  holderName?: string
  number?: string
  /** 仅编辑且已存号码时显示：开启 = 清空已保存的号码（PUT 时传 ''） */
  clearNumber?: boolean
  issuedAt?: Dayjs
  expiresAt?: Dayjs
  remindDays?: number
  enabled?: boolean
  notes?: string
}

const STATUS_LABEL: Record<PlanStatus, string> = {
  OVERDUE: '已过期',
  SOON: '即将到期',
  OK: '正常',
}

const STATUS_TAG_COLOR: Record<PlanStatus, string> = {
  OVERDUE: 'red',
  SOON: 'orange',
  OK: 'default',
}

const DOC_TYPE_OPTIONS = (Object.keys(DOC_TYPE_LABEL) as DocType[]).map((k) => ({
  value: k,
  label: DOC_TYPE_LABEL[k],
}))

function docTypeText(d: DocCard): string {
  return d.docTypeLabel || DOC_TYPE_LABEL[d.docType as DocType] || d.docType || '—'
}

export default function DocCards() {
  const { message } = App.useApp()
  const [form] = Form.useForm<DocCardFormValues>()

  const [list, setList] = useState<DocCard[]>([])
  const [loading, setLoading] = useState(false)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<DocCard | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [revealingId, setRevealingId] = useState<number | null>(null)
  const [revealTarget, setRevealTarget] = useState<DocCard | null>(null)
  const [revealValue, setRevealValue] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setList(await docCardApi.list())
    } catch {
      /* 错误已统一处理 */
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  // ---------- 顶部统计 ----------
  const summary = useMemo(() => {
    const overdue = list.filter((d) => d.enabled && d.status === 'OVERDUE').length
    const soon = list.filter((d) => d.enabled && d.status === 'SOON').length
    const disabled = list.filter((d) => !d.enabled).length
    return { total: list.length, overdue, soon, disabled }
  }, [list])

  // ---------- 新建 / 编辑 ----------
  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    form.setFieldsValue({
      docType: 'ID_CARD',
      remindDays: 60,
      enabled: true,
      clearNumber: false,
    })
    setModalOpen(true)
  }

  const openEdit = (d: DocCard) => {
    setEditing(d)
    form.resetFields()
    form.setFieldsValue({
      docType: d.docType,
      name: d.name,
      holderName: d.holderName ?? undefined,
      // 列表只下发掩码号码，编辑时号码框留空 = 不修改号码
      number: undefined,
      clearNumber: false,
      issuedAt: d.issuedAt ? dayjs(d.issuedAt) : undefined,
      expiresAt: d.expiresAt ? dayjs(d.expiresAt) : undefined,
      remindDays: d.remindDays != null ? Number(d.remindDays) : 60,
      enabled: d.enabled,
      notes: d.notes ?? undefined,
    })
    setModalOpen(true)
  }

  const onSubmit = async () => {
    const v = await form.validateFields()
    // 修改时：留空 = 不改号码（undefined）；开启「清空号码」= 传 ''；填写了 = 传新号码
    let number: string | undefined
    if (editing) {
      if (v.clearNumber) number = ''
      else number = v.number?.trim() ? v.number.trim() : undefined
    } else {
      number = v.number?.trim() || undefined
    }
    const payload: DocCardRequest = {
      docType: (v.docType || 'ID_CARD') as DocType,
      name: v.name.trim(),
      holderName: v.holderName?.trim() || undefined,
      number,
      issuedAt: v.issuedAt ? (v.issuedAt as Dayjs).format('YYYY-MM-DD') : undefined,
      expiresAt: v.expiresAt ? (v.expiresAt as Dayjs).format('YYYY-MM-DD') : undefined,
      remindDays: v.remindDays != null ? Number(v.remindDays) : 60,
      enabled: !!v.enabled,
      notes: v.notes?.trim() || undefined,
    }
    setSubmitting(true)
    try {
      if (editing) {
        await docCardApi.update(editing.id, payload)
        message.success('已更新')
      } else {
        await docCardApi.create(payload)
        message.success('已创建')
      }
      setModalOpen(false)
      load()
    } catch {
      /* 错误已统一处理 */
    } finally {
      setSubmitting(false)
    }
  }

  const onDelete = async (d: DocCard) => {
    try {
      await docCardApi.remove(d.id)
      message.success('已删除')
      load()
    } catch {
      /* 错误已统一处理 */
    }
  }

  // ---------- 查看号码明文 ----------
  const onReveal = async (d: DocCard) => {
    setRevealingId(d.id)
    try {
      const r = await docCardApi.reveal(d.id)
      setRevealTarget(d)
      setRevealValue(r?.number || '')
    } catch {
      /* 错误已统一处理 */
    } finally {
      setRevealingId(null)
    }
  }

  const closeReveal = () => {
    setRevealTarget(null)
    setRevealValue('')
  }

  const copyReveal = async () => {
    if (!revealValue) return
    const ok = await copyWithAutoClear(revealValue)
    if (ok) {
      message.success(
        autoClearSupported() ? '号码已复制，30 秒后自动清空剪贴板' : '号码已复制',
      )
    } else message.error('复制失败')
  }

  const columns = [
    {
      title: '名称',
      key: 'name',
      render: (_: unknown, r: DocCard) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontWeight: 500 }}>{r.name}</span>
          {r.notes && <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>{r.notes}</span>}
        </Space>
      ),
    },
    {
      title: '类型',
      key: 'docType',
      width: 110,
      render: (_: unknown, r: DocCard) => <Tag color="blue">{docTypeText(r)}</Tag>,
    },
    {
      title: '持有人',
      key: 'holderName',
      width: 110,
      render: (_: unknown, r: DocCard) => r.holderName || '—',
    },
    {
      title: '号码',
      key: 'number',
      width: 180,
      render: (_: unknown, r: DocCard) => (
        <span style={{ fontFamily: 'monospace' }}>{r.numberMasked || '—'}</span>
      ),
    },
    {
      title: '有效期至',
      key: 'expiresAt',
      width: 170,
      render: (_: unknown, r: DocCard) => (
        r.expiresAt ? (
          <Space direction="vertical" size={0}>
            <span>{r.expiresAt}</span>
            <span style={{ fontSize: 12, color: planStatusColor(r.status) }}>
              {daysLeftText(r.daysLeft)}
            </span>
          </Space>
        ) : (
          <span style={{ color: 'rgba(0,0,0,0.25)' }}>—</span>
        )
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (s: PlanStatus) => (
        <Tag color={STATUS_TAG_COLOR[s] || 'default'}>{STATUS_LABEL[s] || s}</Tag>
      ),
    },
    {
      title: '启用',
      key: 'enabled',
      width: 80,
      render: (_: unknown, r: DocCard) => (
        <Tag color={r.enabled ? 'green' : 'default'}>{r.enabled ? '启用' : '停用'}</Tag>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 230,
      render: (_: unknown, r: DocCard) => (
        <Space size={0}>
          {r.hasNumber && (
            <Button
              type="link"
              size="small"
              icon={<EyeOutlined />}
              loading={revealingId === r.id}
              onClick={() => onReveal(r)}
            >
              查看号码
            </Button>
          )}
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>
            编辑
          </Button>
          <Popconfirm
            title="删除这条证件？"
            okText="删除"
            okButtonProps={{ danger: true }}
            cancelText="取消"
            onConfirm={() => onDelete(r)}
          >
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <Card
      title={<Space><IdcardOutlined />证件卡包</Space>}
      extra={
        <Space wrap>
          <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>刷新</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>新建证件</Button>
        </Space>
      }
    >
      <div style={{ marginBottom: 16 }}>
        <StatGrid
          items={[
            { label: '总数', value: summary.total },
            {
              label: '已过期',
              value: summary.overdue,
              tone: summary.overdue > 0 ? 'expense' : 'default',
              sub: '已启用且已过期',
            },
            {
              label: '即将到期',
              value: summary.soon,
              sub: '已启用且即将到期',
            },
            { label: '已停用', value: summary.disabled },
          ]}
        />
      </div>

      <Table
        rowKey="id"
        columns={columns}
        dataSource={list}
        loading={loading}
        size="middle"
        pagination={false}
        scroll={{ x: 'max-content' }}
        locale={{ emptyText: <Empty description="还没有证件记录" /> }}
      />

      <Modal
        title={editing ? '编辑证件' : '新建证件'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={onSubmit}
        okText="保存"
        cancelText="取消"
        confirmLoading={submitting}
        width={620}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="类型" name="docType" rules={[{ required: true, message: '请选择类型' }]}>
                <Select options={DOC_TYPE_OPTIONS} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="名称"
                name="name"
                rules={[{ required: true, whitespace: true, message: '请输入名称' }, { max: 100 }]}
              >
                <Input placeholder="如：本人身份证 / 招行储蓄卡" maxLength={100} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="持有人" name="holderName" rules={[{ max: 50 }]}>
                <Input placeholder="选填" maxLength={50} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="证件号码"
                name="number"
                rules={[{ max: 64 }]}
                extra={editing ? '留空表示不修改号码' : '选填，保存后列表只显示掩码'}
              >
                <Input
                  placeholder={editing ? '留空表示不修改号码' : '选填'}
                  maxLength={64}
                  autoComplete="off"
                />
              </Form.Item>
            </Col>
          </Row>

          {editing && editing.hasNumber && (
            <Form.Item
              label="清空号码"
              name="clearNumber"
              valuePropName="checked"
              extra="开启后会清掉已保存的号码（关闭 = 保留原号码）"
            >
              <Switch />
            </Form.Item>
          )}

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="签发日期" name="issuedAt" extra="选填">
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="有效期至" name="expiresAt" extra="不填则不参与到期提醒">
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="提前提醒天数" name="remindDays">
                <InputNumber min={1} max={365} precision={0} style={{ width: '100%' }} placeholder="1-365" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="启用" name="enabled" valuePropName="checked" extra="停用后不再参与统计与提醒">
                <Switch />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="备注" name="notes" rules={[{ max: 500, message: '最多 500 字' }]}>
            <Input.TextArea rows={2} placeholder="选填" maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>

      {/* 号码明文展示：只在用户主动点击「查看号码」时拉取，关闭即清空本页内存中的明文 */}
      <Modal
        title={revealTarget ? `证件号码 · ${revealTarget.name}` : '证件号码'}
        open={!!revealTarget}
        onCancel={closeReveal}
        footer={<Button onClick={closeReveal}>关闭</Button>}
        width={460}
        destroyOnClose
      >
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
            以下为明文号码，请勿在公共场合展示
          </div>
          <div
            style={{
              fontFamily: 'monospace',
              fontSize: 20,
              fontWeight: 600,
              wordBreak: 'break-all',
              background: '#fafafa',
              borderRadius: 6,
              padding: '12px 14px',
            }}
          >
            {revealValue || '—'}
          </div>
          <Button icon={<CopyOutlined />} onClick={copyReveal} disabled={!revealValue}>
            复制号码
          </Button>
        </Space>
      </Modal>
    </Card>
  )
}
