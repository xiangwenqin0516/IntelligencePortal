import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  App, Button, Card, Col, DatePicker, Empty, Form, Input, InputNumber, Modal, Popconfirm,
  Row, Select, Space, Switch, Table, Tag, Tooltip,
} from 'antd'
import {
  AccountBookOutlined, DeleteOutlined, EditOutlined, PlusOutlined, ReloadOutlined,
} from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { useNavigate } from 'react-router-dom'
import { ledgerApi } from '@/api/ledger'
import type {
  LedgerAccount, LedgerCategory, LedgerEntry, LedgerEntryRequest, LedgerMetaField,
  LedgerStats,
} from '@/api/types'
import StatGrid from '@/components/ledger/StatGrid'
import { amountColor, entryTitle, money, monthRange, shiftMonth, todayStr } from './common'

type EntryFormValues = {
  type: 'EXPENSE' | 'INCOME' | 'TRANSFER'
  categoryCode?: string
  accountId?: number
  transferAccountId?: number
  amount?: number
  occurredAt?: Dayjs
  paymentMethod?: string
  description?: string
  merchant?: string
  notes?: string
}

/** 严格模式：余额不足时后端直接拒绝（allowNegative=false） */
const STRICT_KEY = 'ledger_strict_balance'

/** 扩展字段值是否视为“未填写” */
function isEmptyMetaValue(v: unknown): boolean {
  return v === undefined || v === null || (typeof v === 'string' && v.trim() === '')
}

export default function LedgerIndex() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [form] = Form.useForm<EntryFormValues>()

  const [month, setMonth] = useState(dayjs().format('YYYY-MM'))
  const [accounts, setAccounts] = useState<LedgerAccount[]>([])
  const [categories, setCategories] = useState<LedgerCategory[]>([])
  const [entries, setEntries] = useState<LedgerEntry[]>([])
  const [stats, setStats] = useState<LedgerStats | null>(null)
  const [loading, setLoading] = useState(false)

  const [typeFilter, setTypeFilter] = useState<string>('')
  const [categoryFilter, setCategoryFilter] = useState<string>('')
  const [keyword, setKeyword] = useState('')
  const [strict, setStrict] = useState(() => localStorage.getItem(STRICT_KEY) === '1')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<LedgerEntry | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [formType, setFormType] = useState<'EXPENSE' | 'INCOME' | 'TRANSFER'>('EXPENSE')
  const [categoryCode, setCategoryCode] = useState<string | undefined>(undefined)
  const [metaValues, setMetaValues] = useState<Record<string, any>>({})

  const range = useMemo(() => monthRange(month), [month])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [accs, cats, list, st] = await Promise.all([
        ledgerApi.listAccounts(),
        ledgerApi.listCategories(),
        ledgerApi.listEntries({ from: range.from, to: range.to }),
        ledgerApi.stats({ from: range.from, to: range.to }),
      ])
      setAccounts(accs)
      setCategories(cats)
      setEntries(list)
      setStats(st)
    } catch {
      /* 错误已统一处理 */
    } finally {
      setLoading(false)
    }
  }, [range.from, range.to])

  useEffect(() => { load() }, [load])

  const totalBalance = useMemo(
    () => accounts.reduce((s, a) => s + Number(a.balance || 0), 0),
    [accounts],
  )

  // ---------- 筛选 ----------
  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    return entries.filter((e) => {
      if (typeFilter && e.type !== typeFilter) return false
      if (categoryFilter && e.categoryCode !== categoryFilter) return false
      if (kw) {
        const hay = `${e.description || ''} ${e.notes || ''} ${e.merchant || ''} ${e.categoryName || ''}`
        if (!hay.toLowerCase().includes(kw)) return false
      }
      return true
    })
  }, [entries, typeFilter, categoryFilter, keyword])

  // ---------- 新增 / 编辑 ----------
  const openCreate = () => {
    setEditing(null)
    setFormType('EXPENSE')
    setCategoryCode(undefined)
    setMetaValues({})
    form.resetFields()
    form.setFieldsValue({
      type: 'EXPENSE',
      occurredAt: dayjs(todayStr()),
      paymentMethod: 'WECHAT',
      amount: undefined,
    })
    setModalOpen(true)
  }

  const openEdit = (e: LedgerEntry) => {
    setEditing(e)
    setFormType(e.type)
    setCategoryCode(e.categoryCode === 'TRANSFER' ? undefined : e.categoryCode)
    setMetaValues({ ...(e.meta || {}) })
    form.resetFields()
    form.setFieldsValue({
      type: e.type,
      categoryCode: e.categoryCode === 'TRANSFER' ? undefined : e.categoryCode,
      accountId: e.accountId,
      transferAccountId: e.transferAccountId || undefined,
      amount: e.amount,
      occurredAt: dayjs(e.occurredAt),
      paymentMethod: e.paymentMethod,
      description: e.description,
      merchant: e.merchant,
      notes: e.notes,
    })
    setModalOpen(true)
  }

  // antd Form 字段变化不会触发父组件重渲染；categoryCode 由 state 镜像（onValuesChange + 打开弹窗时同步），
  // 驱动当前类别 schema 重算（不用 Form.useWatch 是因为 Form 在 destroyOnClose Modal 内延迟挂载，
  // useWatch 首次打开时不会重新注册监听）
  const selectedCategory = useMemo(
    () => categories.find((c) => c.code === categoryCode),
    [categories, categoryCode],
  )

  const metaFields: LedgerMetaField[] = useMemo(() => {
    if (!selectedCategory?.metaSchema) return []
    try {
      const o = JSON.parse(selectedCategory.metaSchema)
      return Array.isArray(o?.fields) ? o.fields : []
    } catch {
      return []
    }
  }, [selectedCategory])

  const onSubmit = async () => {
    const v = await form.validateFields()
    // 扩展字段是受控 state，不走 antd Form 校验，提交前单独校验 required
    const missingMeta = metaFields.filter((f) => f.required && isEmptyMetaValue(metaValues[f.key]))
    if (missingMeta.length > 0) {
      message.warning(`请填写扩展字段：${missingMeta.map((f) => f.label).join('、')}`)
      return
    }
    const payload: LedgerEntryRequest = {
      accountId: v.accountId as number,
      categoryCode: v.type === 'TRANSFER' ? 'TRANSFER' : (v.categoryCode as string),
      occurredAt: (v.occurredAt as Dayjs).format('YYYY-MM-DD'),
      amount: Number(v.amount),
      description: v.description,
      notes: v.notes,
      merchant: v.merchant,
      paymentMethod: v.paymentMethod as any,
      meta: metaValues,
      allowNegative: !strict,
    }
    if (v.type === 'TRANSFER') payload.transferAccountId = v.transferAccountId

    setSubmitting(true)
    try {
      if (editing) {
        await ledgerApi.updateEntry(editing.id, payload)
        message.success('已更新')
      } else {
        await ledgerApi.createEntry(payload)
        message.success('已记账')
      }
      setModalOpen(false)
      load()
    } catch {
      /* 错误已统一处理 */
    } finally {
      setSubmitting(false)
    }
  }

  const onDelete = async (e: LedgerEntry) => {
    try {
      await ledgerApi.deleteEntry(e.id)
      message.success('已删除')
      load()
    } catch {
      /* 错误已统一处理 */
    }
  }

  const accountOptions = accounts.map((a) => ({
    value: a.id,
    label: `${a.icon || ''} ${a.name}（¥ ${money(a.balance)}）`,
  }))

  const categoryOptions = categories
    .filter((c) => c.kind === formType)
    .map((c) => ({ value: c.code, label: `${c.icon || ''} ${c.name}` }))

  const columns = [
    {
      title: '日期',
      dataIndex: 'occurredAt',
      key: 'occurredAt',
      width: 110,
    },
    {
      title: '类别 / 转账',
      key: 'title',
      render: (_: unknown, r: LedgerEntry) => (
        <Space>
          <span style={{ fontSize: 16 }}>{r.type === 'TRANSFER' ? '⇄' : (r.categoryIcon || '•')}</span>
          <span>{entryTitle(r)}</span>
          {r.type === 'TRANSFER' && <Tag color="blue">转账</Tag>}
        </Space>
      ),
    },
    {
      title: '摘要',
      key: 'desc',
      render: (_: unknown, r: LedgerEntry) => (
        <span style={{ color: 'rgba(0,0,0,0.65)' }}>
          {[r.description, r.merchant].filter(Boolean).join(' · ') || '—'}
        </span>
      ),
    },
    {
      title: '账户',
      key: 'account',
      width: 130,
      render: (_: unknown, r: LedgerEntry) => r.accountName,
    },
    {
      title: '金额',
      key: 'amount',
      width: 140,
      align: 'right' as const,
      render: (_: unknown, r: LedgerEntry) => {
        const v = Number(r.amount || 0)
        const sign = r.type === 'EXPENSE' ? '-' : r.type === 'INCOME' ? '+' : ''
        return (
          <span style={{ color: amountColor(r.type), fontWeight: 600 }}>
            {sign}{money(v)}
          </span>
        )
      },
    },
    {
      title: '操作',
      key: 'actions',
      width: 130,
      render: (_: unknown, r: LedgerEntry) => (
        <Space>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>
            编辑
          </Button>
          <Popconfirm
            title="删除这笔流水？"
            description="删除后余额会同步回滚"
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
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      {/* 汇总 */}
      <Card
        title={<Space><AccountBookOutlined />记账本</Space>}
        extra={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>刷新</Button>
            <Button onClick={() => navigate('/ledger/stats')}>统计</Button>
            <Button onClick={() => navigate('/ledger/budgets')}>预算</Button>
            <Button onClick={() => navigate('/ledger/accounts')}>账户</Button>
            <Button onClick={() => navigate('/ledger/categories')}>类别</Button>
            <Button onClick={() => navigate('/ledger/bills')}>周期账单</Button>
            <Button onClick={() => navigate('/ledger/quick')}>粘贴记账</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>记一笔</Button>
          </Space>
        }
      >
        <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 16 }}>
          <Col xs={24} md={8}>
            <DatePicker
              picker="month"
              allowClear={false}
              style={{ width: 160 }}
              value={dayjs(month, 'YYYY-MM')}
              onChange={(d) => d && setMonth(d.format('YYYY-MM'))}
            />
            <Button
              type="link"
              size="small"
              onClick={() => setMonth(shiftMonth(month, -1))}
              style={{ marginLeft: 8 }}
            >
              ‹ 上月
            </Button>
            <Button
              type="link"
              size="small"
              onClick={() => setMonth(shiftMonth(month, 1))}
            >
              下月 ›
            </Button>
          </Col>
          <Col xs={24} md={16}>
            <StatGrid
              items={[
                { label: '本月支出', value: `¥ ${money(stats?.totalExpense)}`, tone: 'expense' },
                { label: '本月收入', value: `¥ ${money(stats?.totalIncome)}`, tone: 'income' },
                { label: '结余', value: `¥ ${money(stats?.balance)}` },
                { label: '账户余额合计', value: `¥ ${money(totalBalance)}`, sub: `${accounts.length} 个账户` },
              ]}
            />
          </Col>
        </Row>

        {/* 账户卡片 */}
        <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
          {accounts.map((a) => (
            <Col key={a.id} xs={12} sm={8} md={6} lg={4}>
              <div
                style={{
                  background: Number(a.balance) < 0 ? '#fff1f0' : '#fafafa',
                  borderRadius: 8,
                  padding: '10px 12px',
                  border: '1px solid #f0f1f3',
                }}
              >
                <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
                  {a.icon || ''} {a.name}
                </div>
                <div
                  style={{
                    fontSize: 16,
                    fontWeight: 600,
                    marginTop: 4,
                    color: Number(a.balance) < 0 ? '#cf1322' : undefined,
                  }}
                >
                  ¥ {money(a.balance)}
                </div>
                <div style={{ fontSize: 11, color: 'rgba(0,0,0,0.35)', marginTop: 2 }}>
                  {a.entryCount} 笔{a.isArchived ? ' · 已归档' : ''}
                </div>
              </div>
            </Col>
          ))}
        </Row>

        {/* 筛选 */}
        <Space wrap style={{ marginBottom: 12 }}>
          <Select
            allowClear
            placeholder="全部类型"
            style={{ width: 120 }}
            value={typeFilter || undefined}
            onChange={(v) => setTypeFilter(v || '')}
            options={[
              { value: 'EXPENSE', label: '支出' },
              { value: 'INCOME', label: '收入' },
              { value: 'TRANSFER', label: '转账' },
            ]}
          />
          <Select
            allowClear
            placeholder="全部类别"
            style={{ width: 160 }}
            value={categoryFilter || undefined}
            onChange={(v) => setCategoryFilter(v || '')}
            options={categories.map((c) => ({
              value: c.code,
              label: `${c.icon || ''} ${c.name}`,
            }))}
          />
          <Input.Search
            allowClear
            placeholder="搜索摘要 / 商户"
            style={{ width: 220 }}
            onSearch={setKeyword}
          />
          <Tooltip title="开启后，余额不足的记账会被后端拒绝（默认放行，允许透支记录）">
            <Space size={6}>
              <span style={{ fontSize: 13, color: 'rgba(0,0,0,0.65)' }}>严格余额</span>
              <Switch
                checked={strict}
                onChange={(v) => {
                  setStrict(v)
                  localStorage.setItem(STRICT_KEY, v ? '1' : '0')
                }}
              />
            </Space>
          </Tooltip>
        </Space>

        <Table
          rowKey="id"
          columns={columns}
          dataSource={filtered}
          loading={loading}
          size="middle"
          pagination={{ pageSize: 20, showSizeChanger: true, showTotal: (t) => `共 ${t} 笔` }}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: <Empty description="这个区间还没有记账" /> }}
        />
      </Card>

      {/* 新增 / 编辑 */}
      <Modal
        title={editing ? '编辑流水' : '记一笔'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={onSubmit}
        okText="保存"
        cancelText="取消"
        confirmLoading={submitting}
        width={620}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          preserve={false}
          onValuesChange={(changed) => {
            // 用户切换类别时同步当前类别并清理旧类别的扩展字段值，避免残留到新类别
            if ('categoryCode' in changed) {
              setCategoryCode(changed.categoryCode)
              setMetaValues({})
            }
          }}
        >
          <Row gutter={12}>
            <Col span={8}>
              <Form.Item label="类型" name="type" rules={[{ required: true }]}>
                <Select
                  onChange={(v) => {
                    setFormType(v)
                    setCategoryCode(undefined)
                    setMetaValues({})
                    form.setFieldValue('categoryCode', undefined)
                  }}
                  options={[
                    { value: 'EXPENSE', label: '支出' },
                    { value: 'INCOME', label: '收入' },
                    { value: 'TRANSFER', label: '转账' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                label="类别"
                name="categoryCode"
                rules={formType === 'TRANSFER' ? [] : [{ required: true, message: '请选择类别' }]}
              >
                <Select
                  placeholder={formType === 'TRANSFER' ? '转账不需要类别' : '请选择类别'}
                  disabled={formType === 'TRANSFER'}
                  options={categoryOptions}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                label="金额"
                name="amount"
                rules={[{ required: true, message: '请输入金额' }]}
              >
                <InputNumber min={0.01} step={0.01} precision={2} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                label={formType === 'TRANSFER' ? '转出账户' : '账户'}
                name="accountId"
                rules={[{ required: true, message: '请选择账户' }]}
              >
                <Select placeholder="请选择账户" options={accountOptions} />
              </Form.Item>
            </Col>
            {formType === 'TRANSFER' && (
              <Col span={12}>
                <Form.Item
                  label="转入账户"
                  name="transferAccountId"
                  rules={[{ required: true, message: '请选择转入账户' }]}
                >
                  <Select placeholder="请选择转入账户" options={accountOptions} />
                </Form.Item>
              </Col>
            )}
            <Col span={12}>
              <Form.Item
                label="日期"
                name="occurredAt"
                rules={[{ required: true, message: '请选择日期' }]}
              >
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            {formType !== 'TRANSFER' && (
              <Col span={12}>
                <Form.Item label="支付方式" name="paymentMethod">
                  <Select
                    options={[
                      { value: 'CASH', label: '现金' },
                      { value: 'WECHAT', label: '微信' },
                      { value: 'ALIPAY', label: '支付宝' },
                      { value: 'CARD', label: '银行卡' },
                      { value: 'OTHER', label: '其他' },
                    ]}
                  />
                </Form.Item>
              </Col>
            )}
            <Col span={12}>
              <Form.Item label="摘要" name="description">
                <Input placeholder="如：和同事聚餐" maxLength={200} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="商户" name="merchant">
                <Input placeholder="选填" maxLength={100} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="备注" name="notes">
                <Input.TextArea rows={2} placeholder="选填" />
              </Form.Item>
            </Col>
          </Row>

          {metaFields.length > 0 && (
            <Card size="small" title="扩展信息" style={{ background: '#fafafa' }}>
              <Row gutter={12}>
                {metaFields.map((f) => (
                  <Col span={12} key={f.key}>
                    <Form.Item
                      label={f.label + (f.unit ? `（${f.unit}）` : '')}
                      validateStatus={
                        f.required && isEmptyMetaValue(metaValues[f.key]) ? 'error' : undefined
                      }
                    >
                      {f.type === 'boolean' ? (
                        <Switch
                          checked={!!metaValues[f.key]}
                          onChange={(v) => setMetaValues({ ...metaValues, [f.key]: v })}
                        />
                      ) : f.type === 'select' ? (
                        <Select
                          allowClear
                          style={{ width: '100%' }}
                          options={(f.options || []).map((o) => ({ value: o, label: o }))}
                          value={metaValues[f.key]}
                          onChange={(v) => setMetaValues({ ...metaValues, [f.key]: v })}
                        />
                      ) : f.type === 'date' ? (
                        <DatePicker
                          style={{ width: '100%' }}
                          value={metaValues[f.key] ? dayjs(metaValues[f.key]) : undefined}
                          onChange={(d) =>
                            setMetaValues({ ...metaValues, [f.key]: d ? d.format('YYYY-MM-DD') : undefined })
                          }
                        />
                      ) : f.type === 'text' ? (
                        <Input.TextArea
                          rows={2}
                          value={metaValues[f.key]}
                          onChange={(e) => setMetaValues({ ...metaValues, [f.key]: e.target.value })}
                        />
                      ) : (
                        <Input
                          type={f.type === 'number' ? 'number' : 'text'}
                          value={metaValues[f.key]}
                          onChange={(e) => {
                            const raw = e.target.value
                            setMetaValues({
                              ...metaValues,
                              [f.key]: f.type === 'number' ? (raw === '' ? undefined : Number(raw)) : raw,
                            })
                          }}
                        />
                      )}
                    </Form.Item>
                  </Col>
                ))}
              </Row>
            </Card>
          )}
        </Form>
      </Modal>
    </Space>
  )
}
