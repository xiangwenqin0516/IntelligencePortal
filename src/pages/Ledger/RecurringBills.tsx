import { useCallback, useEffect, useState } from 'react'
import {
  App, Button, Card, Col, DatePicker, Empty, Form, Input, InputNumber, Modal, Popconfirm,
  Row, Select, Space, Switch, Table, Tag,
} from 'antd'
import {
  CheckOutlined, DeleteOutlined, EditOutlined, PlusOutlined, ReloadOutlined, ScheduleOutlined,
} from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { useNavigate } from 'react-router-dom'
import { ledgerApi } from '@/api/ledger'
import { recurringBillApi } from '@/api/plan'
import type {
  LedgerAccount, LedgerCategory, LedgerPaymentMethod, PlanStatus, RecurringBill,
  RecurringBillFrequency, RecurringBillRequest,
} from '@/api/types'
import {
  LEDGER_PAYMENT_LABEL, PLAN_STATUS_LABEL, RECURRING_FREQUENCY_LABEL,
} from '@/api/types'
import { daysLeftText, planStatusColor } from '@/utils/plan'
import { money, paymentLabel } from './common'

type BillFormValues = {
  name: string
  amount?: number
  categoryCode?: string
  accountId?: number
  paymentMethod?: LedgerPaymentMethod
  frequency?: RecurringBillFrequency
  dayOfMonth?: number
  monthOfYear?: number
  nextDueDate?: Dayjs
  autoCreate?: boolean
  enabled?: boolean
  note?: string
}

const STATUS_TAG_COLOR: Record<PlanStatus, string> = {
  OVERDUE: 'red',
  SOON: 'orange',
  OK: 'default',
}

/** 频率文案：每月 5 号 / 每年 3 月 5 号 */
function frequencyText(b: RecurringBill): string {
  const label = RECURRING_FREQUENCY_LABEL[b.frequency] || b.frequency || ''
  if (b.frequency === 'YEARLY') {
    const month = b.monthOfYear != null ? `${b.monthOfYear} 月` : '— 月'
    const day = b.dayOfMonth != null ? `${b.dayOfMonth} 号` : '— 号'
    return `${label} ${month} ${day}`
  }
  return `${label} ${b.dayOfMonth != null ? `${b.dayOfMonth} 号` : '— 号'}`
}

export default function LedgerRecurringBills() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [form] = Form.useForm<BillFormValues>()

  const [bills, setBills] = useState<RecurringBill[]>([])
  const [accounts, setAccounts] = useState<LedgerAccount[]>([])
  const [categories, setCategories] = useState<LedgerCategory[]>([])
  const [loading, setLoading] = useState(false)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<RecurringBill | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [frequency, setFrequency] = useState<RecurringBillFrequency>('MONTHLY')
  const [actingId, setActingId] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      // 列表接口会顺带把到期的自动账单入账；周期账单是支出，类别只取支出类
      const [list, accs, cats] = await Promise.all([
        recurringBillApi.list(),
        ledgerApi.listAccounts(),
        ledgerApi.listCategories('EXPENSE'),
      ])
      setBills(list)
      setAccounts(accs)
      setCategories(cats)
    } catch {
      /* 错误已统一处理 */
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  // ---------- 新建 / 编辑 ----------
  const openCreate = () => {
    setEditing(null)
    setFrequency('MONTHLY')
    form.resetFields()
    form.setFieldsValue({
      frequency: 'MONTHLY',
      dayOfMonth: dayjs().date(),
      monthOfYear: dayjs().month() + 1,
      autoCreate: true,
      enabled: true,
      paymentMethod: 'WECHAT',
    })
    setModalOpen(true)
  }

  const openEdit = (b: RecurringBill) => {
    setEditing(b)
    setFrequency(b.frequency || 'MONTHLY')
    form.resetFields()
    form.setFieldsValue({
      name: b.name,
      amount: Number(b.amount),
      categoryCode: b.categoryCode,
      accountId: b.accountId,
      paymentMethod: (b.paymentMethod || undefined) as LedgerPaymentMethod | undefined,
      frequency: b.frequency || 'MONTHLY',
      dayOfMonth: b.dayOfMonth ?? undefined,
      monthOfYear: b.monthOfYear ?? undefined,
      nextDueDate: b.nextDueDate ? dayjs(b.nextDueDate) : undefined,
      autoCreate: b.autoCreate,
      enabled: b.enabled,
      note: b.note ?? undefined,
    })
    setModalOpen(true)
  }

  const onSubmit = async () => {
    const v = await form.validateFields()
    const yearly = v.frequency === 'YEARLY'
    const payload: RecurringBillRequest = {
      name: v.name.trim(),
      amount: Number(v.amount),
      categoryCode: v.categoryCode as string,
      accountId: v.accountId as number,
      paymentMethod: v.paymentMethod,
      frequency: v.frequency,
      dayOfMonth: v.dayOfMonth != null ? Number(v.dayOfMonth) : undefined,
      monthOfYear: yearly && v.monthOfYear != null ? Number(v.monthOfYear) : undefined,
      nextDueDate: v.nextDueDate ? (v.nextDueDate as Dayjs).format('YYYY-MM-DD') : undefined,
      autoCreate: !!v.autoCreate,
      enabled: !!v.enabled,
      note: v.note?.trim() || undefined,
    }
    setSubmitting(true)
    try {
      if (editing) {
        await recurringBillApi.update(editing.id, payload)
        message.success('已更新')
      } else {
        await recurringBillApi.create(payload)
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

  const onConfirm = async (b: RecurringBill) => {
    setActingId(b.id)
    try {
      await recurringBillApi.confirm(b.id)
      message.success(`「${b.name}」已入账，并推至下一期`)
      await load()
    } catch {
      /* 错误已统一处理 */
    } finally {
      setActingId(null)
    }
  }

  const onDelete = async (b: RecurringBill) => {
    try {
      await recurringBillApi.remove(b.id)
      message.success('已删除')
      load()
    } catch {
      /* 错误已统一处理 */
    }
  }

  const accountOptions = accounts.map((a) => ({
    value: a.id,
    label: `${a.icon || ''} ${a.name}`,
  }))
  const categoryOptions = categories.map((c) => ({
    value: c.code,
    label: `${c.icon || ''} ${c.name}`,
  }))

  const columns = [
    {
      title: '名称',
      key: 'name',
      render: (_: unknown, r: RecurringBill) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontWeight: 500 }}>{r.name}</span>
          {r.note && <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>{r.note}</span>}
        </Space>
      ),
    },
    {
      title: '类别',
      key: 'category',
      width: 130,
      render: (_: unknown, r: RecurringBill) => (
        <Space size={4}>
          <span>{r.categoryIcon || '•'}</span>
          <span>{r.categoryName || r.categoryCode}</span>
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
      title: '账户',
      key: 'account',
      width: 120,
      render: (_: unknown, r: RecurringBill) => r.accountName || '—',
    },
    {
      title: '支付方式',
      key: 'paymentMethod',
      width: 100,
      render: (_: unknown, r: RecurringBill) => paymentLabel(r.paymentMethod || undefined) || '—',
    },
    {
      title: '频率',
      key: 'frequency',
      width: 150,
      render: (_: unknown, r: RecurringBill) => frequencyText(r),
    },
    {
      title: '下次到期',
      key: 'nextDueDate',
      width: 170,
      render: (_: unknown, r: RecurringBill) => (
        <Space direction="vertical" size={0}>
          <span>{r.nextDueDate || '—'}</span>
          <span style={{ fontSize: 12, color: planStatusColor(r.status) }}>
            {daysLeftText(r.daysLeft)}
          </span>
        </Space>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (s: PlanStatus) => <Tag color={STATUS_TAG_COLOR[s] || 'default'}>{PLAN_STATUS_LABEL[s] || s}</Tag>,
    },
    {
      title: '入账方式',
      key: 'autoCreate',
      width: 100,
      render: (_: unknown, r: RecurringBill) => (
        <Tag color={r.autoCreate ? 'blue' : 'default'}>{r.autoCreate ? '到期自动' : '手动确认'}</Tag>
      ),
    },
    {
      title: '启用',
      key: 'enabled',
      width: 80,
      render: (_: unknown, r: RecurringBill) => (
        <Tag color={r.enabled ? 'green' : 'default'}>{r.enabled ? '启用' : '停用'}</Tag>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 230,
      render: (_: unknown, r: RecurringBill) => (
        <Space size={0}>
          <Popconfirm
            title="立即确认入账？"
            description="会立即记一笔流水，并把下次到期日推至下一期"
            okText="确认入账"
            cancelText="取消"
            onConfirm={() => onConfirm(r)}
          >
            <Button type="link" size="small" icon={<CheckOutlined />} loading={actingId === r.id}>
              确认入账
            </Button>
          </Popconfirm>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>
            编辑
          </Button>
          <Popconfirm
            title="删除这条周期账单？"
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
      title={<Space><ScheduleOutlined />周期账单</Space>}
      extra={
        <Space wrap>
          <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>刷新</Button>
          <Button onClick={() => navigate('/ledger')}>返回账本</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>新建周期账单</Button>
        </Space>
      }
    >
      <Table
        rowKey="id"
        columns={columns}
        dataSource={bills}
        loading={loading}
        size="middle"
        pagination={false}
        scroll={{ x: 'max-content' }}
        locale={{ emptyText: <Empty description="还没有周期账单" /> }}
      />

      <Modal
        title={editing ? '编辑周期账单' : '新建周期账单'}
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
                <Input placeholder="如：房贷 / 宽带费" maxLength={100} />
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
              <Form.Item
                label="类别"
                name="categoryCode"
                rules={[{ required: true, message: '请选择类别' }]}
              >
                <Select placeholder="请选择类别" options={categoryOptions} showSearch optionFilterProp="label" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="账户"
                name="accountId"
                rules={[{ required: true, message: '请选择账户' }]}
              >
                <Select placeholder="请选择账户" options={accountOptions} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="支付方式" name="paymentMethod">
                <Select
                  allowClear
                  placeholder="选填"
                  options={(Object.keys(LEDGER_PAYMENT_LABEL) as LedgerPaymentMethod[]).map((k) => ({
                    value: k,
                    label: LEDGER_PAYMENT_LABEL[k],
                  }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="频率" name="frequency" rules={[{ required: true }]}>
                <Select
                  onChange={(v: RecurringBillFrequency) => setFrequency(v)}
                  options={(Object.keys(RECURRING_FREQUENCY_LABEL) as RecurringBillFrequency[]).map((k) => ({
                    value: k,
                    label: RECURRING_FREQUENCY_LABEL[k],
                  }))}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            {frequency === 'YEARLY' && (
              <Col span={12}>
                <Form.Item
                  label="几月"
                  name="monthOfYear"
                  rules={[{ required: true, message: '请输入月份' }]}
                >
                  <InputNumber min={1} max={12} precision={0} style={{ width: '100%' }} placeholder="1-12" />
                </Form.Item>
              </Col>
            )}
            <Col span={12}>
              <Form.Item
                label="几号"
                name="dayOfMonth"
                rules={[{ required: true, message: '请输入日期（1-31）' }]}
              >
                <InputNumber min={1} max={31} precision={0} style={{ width: '100%' }} placeholder="1-31" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="下次到期日"
                name="nextDueDate"
                extra="不填则按频率自动推算；开启到期自动入账时，首期落在今天会顺延到下一期"
              >
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                label="到期自动入账"
                name="autoCreate"
                valuePropName="checked"
                extra="开启 = 到期自动记一笔；关闭 = 只提醒，手动确认"
              >
                <Switch />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="启用" name="enabled" valuePropName="checked" extra="停用后不再进入待办看板">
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
