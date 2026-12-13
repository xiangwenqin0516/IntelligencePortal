import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  App, Button, Card, DatePicker, Empty, Form, InputNumber, Modal, Popconfirm,
  Progress, Select, Space, Switch, Table, Tag,
} from 'antd'
import { DeleteOutlined, EditOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { useNavigate } from 'react-router-dom'
import { ledgerApi } from '@/api/ledger'
import type {
  LedgerAccount, LedgerBudget, LedgerBudgetRequest, LedgerCategory,
} from '@/api/types'
import { money, periodLabel, shiftMonth, todayStr } from './common'

type BudgetFormValues = {
  scope: 'TOTAL' | 'CATEGORY'
  categoryCode?: string
  accountId?: number
  period: 'MONTHLY' | 'WEEKLY' | 'YEARLY'
  amount?: number
  effectiveFrom?: Dayjs
  effectiveTo?: Dayjs
  rollover?: boolean
}

export default function LedgerBudgets() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [form] = Form.useForm<BudgetFormValues>()

  const [month, setMonth] = useState(dayjs().format('YYYY-MM'))
  const [budgets, setBudgets] = useState<LedgerBudget[]>([])
  const [accounts, setAccounts] = useState<LedgerAccount[]>([])
  const [cats, setCats] = useState<LedgerCategory[]>([])
  const [loading, setLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<LedgerBudget | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [scope, setScope] = useState<'TOTAL' | 'CATEGORY'>('TOTAL')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [b, a, c] = await Promise.all([
        ledgerApi.listBudgets(month),
        ledgerApi.listAccounts(),
        ledgerApi.listCategories('EXPENSE'),
      ])
      setBudgets(b)
      setAccounts(a)
      setCats(c)
    } catch {
      /* 错误已统一处理 */
    } finally {
      setLoading(false)
    }
  }, [month])

  useEffect(() => { load() }, [load])

  const openCreate = () => {
    setEditing(null)
    setScope('TOTAL')
    form.resetFields()
    form.setFieldsValue({
      scope: 'TOTAL',
      period: 'MONTHLY',
      amount: undefined,
      effectiveFrom: dayjs(todayStr()),
      rollover: false,
    })
    setModalOpen(true)
  }

  const openEdit = (b: LedgerBudget) => {
    setEditing(b)
    setScope(b.scope)
    form.resetFields()
    form.setFieldsValue({
      scope: b.scope,
      categoryCode: b.categoryCode || undefined,
      accountId: b.accountId || undefined,
      period: b.period,
      amount: b.amount,
      effectiveFrom: dayjs(b.effectiveFrom),
      effectiveTo: b.effectiveTo ? dayjs(b.effectiveTo) : undefined,
      rollover: b.rollover,
    })
    setModalOpen(true)
  }

  const onSubmit = async () => {
    const v = await form.validateFields()
    const payload: LedgerBudgetRequest = {
      scope: v.scope,
      period: v.period,
      amount: Number(v.amount),
      effectiveFrom: (v.effectiveFrom as Dayjs).format('YYYY-MM-DD'),
      effectiveTo: v.effectiveTo ? (v.effectiveTo as Dayjs).format('YYYY-MM-DD') : undefined,
      rollover: !!v.rollover,
      categoryCode: v.scope === 'CATEGORY' ? v.categoryCode : undefined,
      accountId: v.accountId || undefined,
    }
    setSubmitting(true)
    try {
      if (editing) {
        await ledgerApi.updateBudget(editing.id, payload)
        message.success('已更新')
      } else {
        await ledgerApi.createBudget(payload)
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

  const onDelete = async (b: LedgerBudget) => {
    try {
      await ledgerApi.deleteBudget(b.id)
      message.success('已删除')
      load()
    } catch {
      /* 错误已统一处理 */
    }
  }

  const columns = useMemo(() => [
    {
      title: '名称',
      key: 'name',
      render: (_: unknown, r: LedgerBudget) => (
        <Space>
          <span style={{ fontSize: 15 }}>
            {r.scope === 'CATEGORY' ? (r.categoryIcon || '') : '🎯'}
          </span>
          <span>{r.scope === 'CATEGORY' ? (r.categoryName || r.categoryCode) : '总预算'}</span>
          {r.accountName && <Tag>{r.accountName}</Tag>}
        </Space>
      ),
    },
    { title: '周期', dataIndex: 'period', key: 'period', width: 90, render: (v: string) => periodLabel(v) },
    {
      title: '金额',
      dataIndex: 'amount',
      key: 'amount',
      width: 130,
      align: 'right' as const,
      render: (v: number) => `¥ ${money(v)}`,
    },
    {
      title: '已用',
      dataIndex: 'used',
      key: 'used',
      width: 130,
      align: 'right' as const,
      render: (v: number) => `¥ ${money(v)}`,
    },
    {
      title: '剩余',
      dataIndex: 'remaining',
      key: 'remaining',
      width: 130,
      align: 'right' as const,
      render: (v: number) => (
        <span style={{ color: Number(v) < 0 ? '#cf1322' : undefined }}>¥ {money(v)}</span>
      ),
    },
    {
      title: '使用率',
      key: 'percent',
      width: 200,
      render: (_: unknown, r: LedgerBudget) => {
        const pct = Math.min(100, Number(r.usagePercent || 0))
        const color = r.status === 'OVER' ? '#cf1322' : r.status === 'WARNING' ? '#fa8c16' : '#1677ff'
        return (
          <Space direction="vertical" size={2} style={{ width: '100%' }}>
            <Progress
              percent={pct}
              strokeColor={color}
              size="small"
              format={(p) => `${p}%`}
            />
            <span style={{ fontSize: 11, color: 'rgba(0,0,0,0.45)' }}>
              剩 {r.daysLeft} 天 · 日均可用 ¥ {money(r.dailyAvailable)}
            </span>
          </Space>
        )
      },
    },
    {
      title: '操作',
      key: 'actions',
      width: 130,
      render: (_: unknown, r: LedgerBudget) => (
        <Space>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>
            编辑
          </Button>
          <Popconfirm
            title="删除这个预算？"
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
  ], [])

  return (
    <Card
      title="记账预算"
      extra={
        <Space>
          <Button onClick={() => setMonth(shiftMonth(month, -1))}>上月</Button>
          <span style={{ minWidth: 90, textAlign: 'center' }}>{month}</span>
          <Button onClick={() => setMonth(shiftMonth(month, 1))}>下月</Button>
          <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>刷新</Button>
          <Button onClick={() => navigate('/ledger')}>返回账本</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>新建预算</Button>
        </Space>
      }
    >
      <Table
        rowKey="id"
        columns={columns}
        dataSource={budgets}
        loading={loading}
        size="middle"
        pagination={false}
        scroll={{ x: 'max-content' }}
        locale={{ emptyText: <Empty description="还没有预算" /> }}
      />

      <Modal
        title={editing ? '编辑预算' : '新建预算'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={onSubmit}
        okText="保存"
        cancelText="取消"
        confirmLoading={submitting}
        width={560}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item label="范围" name="scope" rules={[{ required: true }]}>
            <Select
              onChange={(v) => setScope(v)}
              options={[
                { value: 'TOTAL', label: '总预算（所有支出合计）' },
                { value: 'CATEGORY', label: '分类预算（指定类别）' },
              ]}
            />
          </Form.Item>

          {scope === 'CATEGORY' && (
            <Form.Item
              label="类别"
              name="categoryCode"
              rules={[{ required: true, message: '请选择类别' }]}
            >
              <Select
                placeholder="请选择类别"
                options={cats.map((c) => ({ value: c.code, label: `${c.icon || ''} ${c.name}` }))}
              />
            </Form.Item>
          )}

          <Form.Item label="周期" name="period" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'MONTHLY', label: '每月' },
                { value: 'WEEKLY', label: '每周' },
                { value: 'YEARLY', label: '每年' },
              ]}
            />
          </Form.Item>

          <Form.Item label="账户范围" name="accountId" extra="不选 = 所有账户合计">
            <Select
              allowClear
              placeholder="所有账户合计"
              options={accounts.map((a) => ({ value: a.id, label: `${a.icon || ''} ${a.name}` }))}
            />
          </Form.Item>

          <Form.Item label="金额" name="amount" rules={[{ required: true, message: '请输入预算金额' }]}>
            <InputNumber min={0.01} step={100} precision={2} style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            label="生效日期"
            name="effectiveFrom"
            rules={[{ required: true, message: '请选择生效日期' }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item label="结束日期" name="effectiveTo" extra="选填">
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            label="结余 rollover"
            name="rollover"
            valuePropName="checked"
            extra="开启后，本月没花完的预算会结转到下个月"
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  )
}
