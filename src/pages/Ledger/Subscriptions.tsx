import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  App, Button, Card, Col, DatePicker, Empty, Form, Input, InputNumber, Modal, Popconfirm,
  Row, Select, Space, Switch, Table, Tag,
} from 'antd'
import {
  CreditCardOutlined, DeleteOutlined, EditOutlined, PlusOutlined, ReloadOutlined,
  SyncOutlined,
} from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { subscriptionApi } from '@/api/subscription'
import type {
  PlanStatus, Subscription, SubscriptionCycle, SubscriptionRequest,
} from '@/api/types'
import { SUBSCRIPTION_CYCLE_LABEL } from '@/api/types'
import { daysLeftText, planStatusColor } from '@/utils/plan'
import StatGrid from '@/components/ledger/StatGrid'
import { money } from './common'

type SubscriptionFormValues = {
  name: string
  amount?: number
  cycle?: SubscriptionCycle
  nextRenewAt?: Dayjs
  autoRenew?: boolean
  category?: string
  remindDays?: number
  enabled?: boolean
  note?: string
}

/** 订阅状态文案（比 PLAN_STATUS_LABEL 的「已逾期」更贴合续费场景） */
const SUB_STATUS_LABEL: Record<PlanStatus, string> = {
  OVERDUE: '已过期',
  SOON: '即将到期',
  OK: '正常',
}

const STATUS_TAG_COLOR: Record<PlanStatus, string> = {
  OVERDUE: 'red',
  SOON: 'orange',
  OK: 'default',
}

const CYCLE_TAG_COLOR: Record<SubscriptionCycle, string> = {
  MONTHLY: 'blue',
  QUARTERLY: 'cyan',
  YEARLY: 'purple',
  ONCE: 'default',
}

/** 常用类别候选（后端 category 是自由字符串，允许不选） */
const CATEGORY_OPTIONS = ['影音视听', '软件工具', '生活服务', '学习提升', '其他'].map((c) => ({
  value: c,
  label: c,
}))

const CYCLE_OPTIONS = (Object.keys(SUBSCRIPTION_CYCLE_LABEL) as SubscriptionCycle[]).map((k) => ({
  value: k,
  label: SUBSCRIPTION_CYCLE_LABEL[k],
}))

function cycleLabel(c?: string | null): string {
  if (!c) return '—'
  return SUBSCRIPTION_CYCLE_LABEL[c as SubscriptionCycle] || c
}

export default function LedgerSubscriptions() {
  const { message } = App.useApp()
  const [form] = Form.useForm<SubscriptionFormValues>()

  const [list, setList] = useState<Subscription[]>([])
  const [loading, setLoading] = useState(false)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Subscription | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [actingId, setActingId] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setList(await subscriptionApi.list())
    } catch {
      /* 错误已统一处理 */
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  // ---------- 顶部统计 ----------
  const summary = useMemo(() => {
    const enabled = list.filter((s) => s.enabled)
    const yearly = enabled.reduce((sum, s) => sum + Number(s.yearlyCost || 0), 0)
    const dueSoon = enabled.filter((s) => s.status !== 'OK').length
    return { total: list.length, enabledCount: enabled.length, yearly, dueSoon }
  }, [list])

  // ---------- 新建 / 编辑 ----------
  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    form.setFieldsValue({
      cycle: 'MONTHLY',
      autoRenew: true,
      remindDays: 7,
      enabled: true,
    })
    setModalOpen(true)
  }

  const openEdit = (s: Subscription) => {
    setEditing(s)
    form.resetFields()
    form.setFieldsValue({
      name: s.name,
      amount: Number(s.amount),
      cycle: s.cycle || 'MONTHLY',
      nextRenewAt: s.nextRenewAt ? dayjs(s.nextRenewAt) : undefined,
      autoRenew: s.autoRenew,
      category: s.category || undefined,
      remindDays: s.remindDays != null ? Number(s.remindDays) : 7,
      enabled: s.enabled,
      note: s.note ?? undefined,
    })
    setModalOpen(true)
  }

  const onSubmit = async () => {
    const v = await form.validateFields()
    const payload: SubscriptionRequest = {
      name: v.name.trim(),
      amount: Number(v.amount),
      cycle: (v.cycle || 'MONTHLY') as SubscriptionCycle,
      nextRenewAt: v.nextRenewAt ? (v.nextRenewAt as Dayjs).format('YYYY-MM-DD') : undefined,
      autoRenew: !!v.autoRenew,
      category: v.category?.trim() || undefined,
      remindDays: v.remindDays != null ? Number(v.remindDays) : 7,
      enabled: !!v.enabled,
      note: v.note?.trim() || undefined,
    }
    setSubmitting(true)
    try {
      if (editing) {
        await subscriptionApi.update(editing.id, payload)
        message.success('已更新')
      } else {
        await subscriptionApi.create(payload)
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

  const onRenew = async (s: Subscription) => {
    setActingId(s.id)
    try {
      const updated = await subscriptionApi.renew(s.id)
      message.success(`已续费，下次到期 ${updated?.nextRenewAt || '—'}`)
      await load()
    } catch {
      /* 错误已统一处理 */
    } finally {
      setActingId(null)
    }
  }

  const onDelete = async (s: Subscription) => {
    try {
      await subscriptionApi.remove(s.id)
      message.success('已删除')
      load()
    } catch {
      /* 错误已统一处理 */
    }
  }

  const columns = [
    {
      title: '名称',
      key: 'name',
      render: (_: unknown, r: Subscription) => (
        <Space direction="vertical" size={0}>
          <Space size={4} wrap>
            <span style={{ fontWeight: 500 }}>{r.name}</span>
            {r.category && <Tag style={{ margin: 0 }}>{r.category}</Tag>}
          </Space>
          {r.note && <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>{r.note}</span>}
        </Space>
      ),
    },
    {
      title: '金额',
      dataIndex: 'amount',
      key: 'amount',
      width: 120,
      align: 'right' as const,
      render: (v: number) => <span style={{ fontWeight: 600 }}>¥ {money(v)}</span>,
    },
    {
      title: '周期',
      key: 'cycle',
      width: 100,
      render: (_: unknown, r: Subscription) => (
        <Tag color={CYCLE_TAG_COLOR[r.cycle] || 'default'}>{cycleLabel(r.cycle)}</Tag>
      ),
    },
    {
      title: '下次续费',
      key: 'nextRenewAt',
      width: 170,
      render: (_: unknown, r: Subscription) => (
        r.nextRenewAt ? (
          <Space direction="vertical" size={0}>
            <span>{r.nextRenewAt}</span>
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
      title: '自动续费',
      key: 'autoRenew',
      width: 100,
      render: (_: unknown, r: Subscription) => (
        <Tag color={r.autoRenew ? 'blue' : 'default'}>{r.autoRenew ? '自动续费' : '手动续费'}</Tag>
      ),
    },
    {
      title: '年化成本',
      dataIndex: 'yearlyCost',
      key: 'yearlyCost',
      width: 110,
      align: 'right' as const,
      render: (v: number) => `¥ ${money(v)}`,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (s: PlanStatus) => (
        <Tag color={STATUS_TAG_COLOR[s] || 'default'}>{SUB_STATUS_LABEL[s] || s}</Tag>
      ),
    },
    {
      title: '启用',
      key: 'enabled',
      width: 80,
      render: (_: unknown, r: Subscription) => (
        <Tag color={r.enabled ? 'green' : 'default'}>{r.enabled ? '启用' : '停用'}</Tag>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 230,
      render: (_: unknown, r: Subscription) => (
        <Space size={0}>
          <Popconfirm
            title="确认已手动续费？"
            description={r.cycle === 'ONCE' ? '一次性订阅不支持推进续费日' : '会把下次续费日向后推进一期'}
            okText="确认续费"
            cancelText="取消"
            disabled={r.cycle === 'ONCE'}
            onConfirm={() => onRenew(r)}
          >
            <Button
              type="link"
              size="small"
              icon={<SyncOutlined />}
              loading={actingId === r.id}
              disabled={r.cycle === 'ONCE'}
            >
              已续费
            </Button>
          </Popconfirm>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>
            编辑
          </Button>
          <Popconfirm
            title="删除这条订阅？"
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
      title={<Space><CreditCardOutlined />订阅与会员</Space>}
      extra={
        <Space wrap>
          <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>刷新</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>新建订阅</Button>
        </Space>
      }
    >
      <div style={{ marginBottom: 16 }}>
        <StatGrid
          items={[
            {
              label: '订阅数',
              value: summary.total,
              sub: `已启用 ${summary.enabledCount} 个`,
            },
            {
              label: '年化合计',
              value: `¥ ${money(summary.yearly)}`,
              sub: '仅统计已启用的订阅',
            },
            {
              label: '即将到期数',
              value: summary.dueSoon,
              tone: summary.dueSoon > 0 ? 'expense' : 'default',
              sub: '已启用且已过期 / 即将到期',
            },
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
        locale={{ emptyText: <Empty description="还没有订阅记录" /> }}
      />

      <Modal
        title={editing ? '编辑订阅' : '新建订阅'}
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
              <Form.Item
                label="名称"
                name="name"
                rules={[{ required: true, whitespace: true, message: '请输入名称' }, { max: 100 }]}
              >
                <Input placeholder="如：腾讯视频会员 / 网易云音乐" maxLength={100} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="金额"
                name="amount"
                rules={[{ required: true, message: '请输入金额' }]}
              >
                <InputNumber min={0.01} step={1} precision={2} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="周期" name="cycle" rules={[{ required: true, message: '请选择周期' }]}>
                <Select options={CYCLE_OPTIONS} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="下次续费日" name="nextRenewAt" extra="不填则不参与到期提醒">
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="类别" name="category">
                <Select allowClear placeholder="选填" options={CATEGORY_OPTIONS} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="提前提醒天数" name="remindDays">
                <InputNumber min={1} max={90} precision={0} style={{ width: '100%' }} placeholder="1-90" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                label="到期自动续费"
                name="autoRenew"
                valuePropName="checked"
                extra="开启 = 到期自动续费；关闭 = 手动续费"
              >
                <Switch />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="启用" name="enabled" valuePropName="checked" extra="停用后不再参与统计与提醒">
                <Switch />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="备注" name="note" rules={[{ max: 200, message: '最多 200 字' }]}>
            <Input.TextArea rows={2} placeholder="选填" maxLength={200} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  )
}
