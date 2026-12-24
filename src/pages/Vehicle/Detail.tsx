import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import {
  Card, Table, Button, Space, App, Modal, Form, Input, InputNumber, DatePicker, Select,
  Popconfirm, Tag, Statistic, Row, Col, Empty, Spin, Switch,
} from 'antd'
import {
  PlusOutlined, ArrowLeftOutlined, CarOutlined, DollarOutlined, ThunderboltOutlined,
  LineChartOutlined, EditOutlined, DeleteOutlined, UploadOutlined,
} from '@ant-design/icons'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Line } from '@ant-design/plots'
import dayjs, { Dayjs } from 'dayjs'
import { expenseApi } from '@/api/expense'
import { fuelApi } from '@/api/fuel'
import type {
  Vehicle, Expense, ExpenseRequest, ExpenseCategory, ExpenseStats, ExpenseMetaSchema, ExpenseMetaField,
} from '@/api/types'

const { RangePicker } = DatePicker

/** 解析类别 metaSchema JSON，失败时返回空字段列表 */
function parseMetaSchema(cat?: ExpenseCategory): ExpenseMetaSchema {
  if (!cat?.metaSchema) return { fields: [] }
  try {
    const parsed = JSON.parse(cat.metaSchema)
    return parsed && Array.isArray(parsed.fields) ? parsed : { fields: [] }
  } catch {
    return { fields: [] }
  }
}

// ============== 通用记账 Modal（按类别动态生成字段）==============
function AddExpenseModal(props: {
  open: boolean
  vehicle: Vehicle
  categories: ExpenseCategory[]
  editing: Expense | null
  defaultCategoryCode?: string
  onClose: () => void
  onSaved: () => void
}) {
  const { open, vehicle, categories, editing, defaultCategoryCode, onClose, onSaved } = props
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [categoryCode, setCategoryCode] = useState<string>('')

  // 解析当前 category 的 metaSchema
  const metaSchema: ExpenseMetaSchema = useMemo(
    () => parseMetaSchema(categories.find((c) => c.code === categoryCode)),
    [categoryCode, categories],
  )

  // 打开时初始化
  useEffect(() => {
    if (!open) return
    if (editing) {
      setCategoryCode(editing.categoryCode)
      // 按 metaSchema 字段类型转回填值：date 字段是字符串，需转成 dayjs 才能喂给 DatePicker
      const schema = parseMetaSchema(categories.find((c) => c.code === editing.categoryCode))
      const metaInit: Record<string, any> = {}
      for (const f of schema.fields) {
        const raw = editing.meta?.[f.key]
        if (raw === undefined || raw === null) continue
        if (f.type === 'date') {
          const d = dayjs(raw)
          metaInit[f.key] = d.isValid() ? d : undefined
        } else {
          metaInit[f.key] = raw
        }
      }
      form.setFieldsValue({
        ...editing,
        occurredAt: dayjs(editing.occurredAt),
        ...metaInit,
      })
    } else {
      const init = defaultCategoryCode || categories[0]?.code || ''
      setCategoryCode(init)
      form.resetFields()
      form.setFieldsValue({ occurredAt: dayjs(), odometerKm: undefined })
    }
  }, [open, editing, form, defaultCategoryCode, categories])

  // 切换 category 时清空 meta 字段
  const onCategoryChange = (code: string) => {
    const prevMetaKeys = metaSchema.fields.map((f) => f.key)
    setCategoryCode(code)
    // 清除旧 meta 字段，避免旧类别的扩展值残留到新类别
    if (editing) {
      if (prevMetaKeys.length > 0) form.resetFields(prevMetaKeys)
    } else {
      form.resetFields(['occurredAt', 'odometerKm', 'description', 'notes', 'amount', ...prevMetaKeys])
      form.setFieldsValue({ occurredAt: dayjs() })
    }
  }

  const onSubmit = async () => {
    const v = await form.validateFields()
    // 拆出 meta 字段
    const meta: Record<string, any> = {}
    for (const f of metaSchema.fields) {
      const raw = v[f.key]
      delete v[f.key]
      if (raw === undefined || raw === null || raw === '') continue
      // date 控件产出 Dayjs 对象，按后端约定格式化成 YYYY-MM-DD 字符串
      meta[f.key] = f.type === 'date' && dayjs.isDayjs(raw) ? raw.format('YYYY-MM-DD') : raw
    }
    const payload: ExpenseRequest = {
      categoryCode,
      occurredAt: v.occurredAt.format('YYYY-MM-DD'),
      amount: v.amount,
      odometerKm: v.odometerKm,
      description: v.description,
      notes: v.notes,
      meta: Object.keys(meta).length > 0 ? meta : undefined,
    }
    try {
      if (editing) {
        await expenseApi.updateExpense(editing.id, payload)
        message.success('已更新')
      } else {
        await expenseApi.createExpense(vehicle.id, payload)
        message.success('已添加')
      }
      onSaved()
      onClose()
    } catch {
      // 错误已统一处理
    }
  }

  // 渲染一个动态字段
  const renderField = (f: ExpenseMetaField) => {
    const rules = f.required ? [{ required: true, message: `请填写${f.label}` }] : []
    if (f.type === 'number') {
      return (
        <Form.Item key={f.key} label={f.label} name={f.key} rules={rules as any}>
          <InputNumber min={0} step={0.01} style={{ width: '100%' }} addonAfter={f.unit} />
        </Form.Item>
      )
    }
    if (f.type === 'boolean') {
      return (
        <Form.Item key={f.key} label={f.label} name={f.key} valuePropName="checked">
          <Switch />
        </Form.Item>
      )
    }
    if (f.type === 'date') {
      return (
        <Form.Item key={f.key} label={f.label} name={f.key} rules={rules as any}>
          <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
        </Form.Item>
      )
    }
    if (f.type === 'select') {
      return (
        <Form.Item key={f.key} label={f.label} name={f.key} rules={rules as any}>
          <Select options={(f.options || []).map((o) => ({ value: o, label: o }))} allowClear />
        </Form.Item>
      )
    }
    if (f.type === 'text') {
      return (
        <Form.Item key={f.key} label={f.label} name={f.key} rules={rules as any}>
          <Input.TextArea rows={2} maxLength={500} />
        </Form.Item>
      )
    }
    // string
    return (
      <Form.Item key={f.key} label={f.label} name={f.key} rules={rules as any}>
        <Input maxLength={200} />
      </Form.Item>
    )
  }

  return (
    <Modal
      title={editing ? '编辑记录' : '记一笔'}
      open={open}
      onCancel={onClose}
      onOk={onSubmit}
      okText="保存"
      cancelText="取消"
      width={640}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Row gutter={16}>
          <Col xs={24} sm={12} span={12}>
            <Form.Item label="类别" required>
              <Select
                value={categoryCode}
                onChange={onCategoryChange}
                disabled={!!editing}  // 编辑时不让改 category
                options={categories.map((c) => ({ value: c.code, label: `${c.icon || ''} ${c.name}` }))}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} span={12}>
            <Form.Item label="日期" name="occurredAt" rules={[{ required: true }]}>
              <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={16}>
          <Col xs={24} sm={12} span={12}>
            <Form.Item label="金额" name="amount" rules={[{ required: true }]}>
              <InputNumber min={0.01} step={0.01} precision={2} style={{ width: '100%' }} prefix="¥" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} span={12}>
            <Form.Item label="当时里程 (km)" name="odometerKm">
              <InputNumber min={0} step={1} style={{ width: '100%' }} placeholder="可选" />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item label="简短描述" name="description">
          <Input maxLength={200} placeholder="一句话说明" />
        </Form.Item>
        {metaSchema.fields.length > 0 && (
          <div style={{ background: '#fafafa', padding: 12, borderRadius: 6, marginBottom: 16 }}>
            <div style={{ marginBottom: 8, color: 'rgba(0,0,0,0.65)', fontSize: 13 }}>
              📋 类别特有字段（{categories.find((c) => c.code === categoryCode)?.name}）
            </div>
            {metaSchema.fields.map(renderField)}
          </div>
        )}
        <Form.Item label="备注" name="notes">
          <Input.TextArea rows={2} maxLength={500} />
        </Form.Item>
      </Form>
    </Modal>
  )
}

// ============== 统计 Tab ==============
function StatsTab({ vehicle, expenses }: { vehicle: Vehicle; expenses: Expense[] }) {
  const [range, setRange] = useState<[Dayjs, Dayjs] | null>(null)
  const [stats, setStats] = useState<ExpenseStats | null>(null)
  const [loading, setLoading] = useState(false)
  const [categories, setCategories] = useState<ExpenseCategory[]>([])

  useEffect(() => {
    expenseApi.listCategories().then(setCategories).catch(() => setCategories([]))
  }, [])

  const load = async (from?: string, to?: string) => {
    setLoading(true)
    try {
      const s = await expenseApi.stats(vehicle.id, from, to)
      setStats(s)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [vehicle.id])

  const onRangeChange = (vals: any) => {
    if (vals && vals[0] && vals[1]) {
      setRange(vals)
      load(vals[0].format('YYYY-MM-DD'), vals[1].format('YYYY-MM-DD'))
    } else {
      setRange(null)
      load()
    }
  }

  const unit = vehicle.fuelType === 'ELECTRIC' ? 'kWh/100km' : 'L/100km'

  // 折线图：月度平均百公里油耗
  // 后端 expense-stats 的 monthlyTrend 只有每月各类别金额，没有油量/里程，
  // 因此基于已加载的 FUEL 费用记录按月计算：口径与后端一致（月内总油量 / 月内首尾里程差 × 100）
  const trendData = useMemo(() => {
    if (!stats) return []
    const fuelList = expenses
      .filter((e) => e.categoryCode === 'FUEL')
      .filter((e) => (!stats.from || e.occurredAt >= stats.from) && (!stats.to || e.occurredAt <= stats.to))
      .slice()
      .sort((a, b) => (
        a.occurredAt === b.occurredAt ? a.id - b.id : (a.occurredAt < b.occurredAt ? -1 : 1)
      ))
    const byMonth = new Map<string, Expense[]>()
    for (const e of fuelList) {
      const month = e.occurredAt.slice(0, 7)
      const arr = byMonth.get(month)
      if (arr) arr.push(e)
      else byMonth.set(month, [e])
    }
    const out: Array<{ month: string; value: number }> = []
    for (const [month, list] of Array.from(byMonth.entries()).sort(([a], [b]) => (a < b ? -1 : 1))) {
      let volume = 0
      for (const e of list) {
        const v = Number(e.meta?.volumeL)
        if (Number.isFinite(v)) volume += v
      }
      const firstKm = list[0]?.odometerKm
      const lastKm = list[list.length - 1]?.odometerKm
      const distance = firstKm != null && lastKm != null && lastKm > firstKm ? lastKm - firstKm : 0
      if (distance <= 0 || volume <= 0) continue
      out.push({ month, value: Number(((volume * 100) / distance).toFixed(2)) })
    }
    return out
  }, [stats, expenses])

  // 按类别分组的月度趋势数据（堆叠柱状图，当前未使用，保留供未来）
  const _monthlyStackData = useMemo(() => {
    if (!stats) return []
    const out: Array<{ month: string; category: string; spent: number }> = []
    for (const m of stats.monthlyTrend) {
      for (const [cat, spent] of Object.entries(m.byCategory)) {
        out.push({ month: m.month, category: cat, spent: Number(spent) })
      }
    }
    return out
  }, [stats])
  void _monthlyStackData  // 暂时未用于图表，保留数据构造以便后续扩展

  return (
    <Spin spinning={loading}>
      <Space style={{ marginBottom: 16 }} wrap>
        <span>日期范围：</span>
        <RangePicker
          value={range}
          onChange={onRangeChange}
          allowClear
          format="YYYY-MM-DD"
          placeholder={['起始', '结束']}
        />
        <Button size="small" onClick={() => onRangeChange(null)}>全部时间</Button>
        {stats && (
          <span style={{ color: 'rgba(0,0,0,0.45)', fontSize: 12 }}>
            {stats.from} ~ {stats.to}
          </span>
        )}
      </Space>

      {stats && stats.totalCount === 0 ? (
        <Empty description="该日期范围内没有记录" />
      ) : stats && (
        <>
          <Row gutter={16} style={{ marginBottom: 24 }}>
            <Col xs={24} sm={12} md={6} span={6}>
              <Statistic
                title={<><DollarOutlined /> 总花费</>}
                value={stats.totalSpent} precision={2} prefix="¥"
              />
            </Col>
            <Col xs={24} sm={12} md={6} span={6}>
              <Statistic title="总记录数" value={stats.totalCount} suffix="条" />
            </Col>
            <Col xs={24} sm={12} md={6} span={6}>
              <Statistic
                title="总行驶公里"
                value={stats.totalDistanceKm} precision={0} suffix="km"
              />
            </Col>
            <Col xs={24} sm={12} md={6} span={6}>
              <Statistic
                title={<><ThunderboltOutlined /> 平均{unit}</>}
                value={stats.avgConsumptionLPer100km ?? undefined} precision={2}
                valueStyle={{ color: '#1677ff' }}
              />
            </Col>
          </Row>

          <Card size="small" title="按类别汇总" style={{ marginBottom: 16 }}>
            <Row gutter={16}>
              {Object.entries(stats.byCategory).map(([code, cat]) => {
                const categoryName = categories.find((c) => c.code === code)?.name || code
                return (
                  <Col xs={12} sm={12} md={6} span={6} key={code} style={{ marginBottom: 12 }}>
                    <Statistic
                      title={`${categoryName} (${cat.count} 条)`}
                      value={cat.spent}
                      precision={2}
                      prefix="¥"
                      valueStyle={{ fontSize: 18 }}
                    />
                  </Col>
                )
              })}
            </Row>
          </Card>

          {trendData.length >= 2 && (
            <Card size="small" title={<><LineChartOutlined /> 月度百公里{unit}趋势</>} style={{ marginBottom: 16 }}>
              <div style={{ height: 280 }}>
                <Line
                  data={trendData}
                  xField="month"
                  yField="value"
                  point={{ size: 4, shape: 'circle' }}
                  smooth
                  yAxis={{ title: { text: unit } }}
                  tooltip={{
                    formatter: (datum: any) => ({
                      name: '百公里',
                      value: `${Number(datum.value).toFixed(2)} ${unit}`,
                    }),
                  }}
                />
              </div>
            </Card>
          )}

          <Card size="small" title="月度明细" bodyStyle={{ padding: 0 }}>
            <Table
              size="small"
              rowKey="month"
              pagination={false}
              dataSource={stats.monthlyTrend}
              columns={[
                { title: '月份', dataIndex: 'month', width: 110 },
                {
                  title: '总花费', dataIndex: 'totalSpent', width: 120,
                  render: (v: number) => <b>¥ {v.toFixed(2)}</b>,
                },
                ...Object.keys(stats.byCategory).map((code) => ({
                  title: categories.find((c) => c.code === code)?.name || code,
                  key: code,
                  width: 120,
                  render: (_: unknown, r: any) => {
                    const v = r.byCategory?.[code] || 0
                    return v > 0 ? `¥ ${v.toFixed(2)}` : '—'
                  },
                })),
              ]}
            />
          </Card>
        </>
      )}
    </Spin>
  )
}

// ============== 主页面 ==============
export default function VehicleDetail() {
  const { id } = useParams<{ id: string }>()
  const vehicleId = Number(id)
  const navigate = useNavigate()
  const { message } = App.useApp()
  const [searchParams] = useSearchParams()

  const [vehicle, setVehicle] = useState<Vehicle | null>(null)
  const [categories, setCategories] = useState<ExpenseCategory[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [stats, setStats] = useState<ExpenseStats | null>(null)
  const [loading, setLoading] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [editing, setEditing] = useState<Expense | null>(null)
  const [statsOpen, setStatsOpen] = useState(false)
  const [defaultCategoryCode, setDefaultCategoryCode] = useState<string | undefined>(undefined)
  // 小熊油耗导入：文件选择 + 跳过原因弹窗
  const [importing, setImporting] = useState(false)
  const [skippedOpen, setSkippedOpen] = useState(false)
  const [skippedReasons, setSkippedReasons] = useState<string[]>([])
  const importInputRef = useRef<HTMLInputElement>(null)

  const loadAll = async () => {
    setLoading(true)
    try {
      const [v, cats, exps, s] = await Promise.all([
        fuelApi.getVehicle(vehicleId),
        expenseApi.listCategories(),
        expenseApi.listExpenses(vehicleId),
        expenseApi.stats(vehicleId),
      ])
      setVehicle(v)
      setCategories(cats)
      setExpenses(exps)
      setStats(s)
    } catch {
      message.error('加载失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!Number.isNaN(vehicleId)) loadAll()
  }, [vehicleId])

  // 从车辆列表「记一笔」跳过来（?add=1）时，直接打开记录弹窗，省掉一次点击
  useEffect(() => {
    if (searchParams.get('add') !== '1') return
    setEditing(null)
    setDefaultCategoryCode(undefined)
    setAddOpen(true)
  }, [searchParams])

  const onDelete = async (r: Expense) => {
    try {
      await expenseApi.deleteExpense(r.id)
      message.success('已删除')
      loadAll()
    } catch {}
  }

  // 导入小熊油耗（.xlsx / .csv）：成功后刷新加油记录列表与统计
  const onPickImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    // 清空 input 的值，保证同一文件再次选择也能触发 change
    e.target.value = ''
    if (!file) return
    setImporting(true)
    try {
      const res = await fuelApi.importCsv(vehicleId, file)
      // 后端旧版本可能还没有 duplicates / expenseSynced 字段，缺省按 0 处理
      const duplicates = Number(res.duplicates ?? 0)
      const synced = Number(res.expenseSynced ?? 0)
      message.success(
        `导入 ${res.imported} 条，跳过重复 ${duplicates} 条，失败 ${res.skipped} 条` +
          (synced > 0 ? `，同步费用记录 ${synced} 条` : ''),
      )
      const reasons = res.skippedReasons || []
      if (reasons.length > 0) {
        setSkippedReasons(reasons)
        setSkippedOpen(true)
      }
      await loadAll()
    } catch {
      /* 错误已统一处理 */
    } finally {
      setImporting(false)
    }
  }

  const openAdd = (categoryCode?: string) => {
    setEditing(null)
    setDefaultCategoryCode(categoryCode)
    setAddOpen(true)
  }
  const openEdit = (r: Expense) => {
    setEditing(r)
    setDefaultCategoryCode(undefined)
    setAddOpen(true)
  }

  if (!vehicle) {
    return <Card><Spin /></Card>
  }

  const categoryMap = Object.fromEntries(categories.map((c) => [c.code, c]))

  const columns = [
    {
      title: '日期',
      dataIndex: 'occurredAt',
      key: 'occurredAt',
      width: 110,
    },
    {
      title: '类别',
      dataIndex: 'categoryCode',
      key: 'categoryCode',
      width: 110,
      // 列头筛选：多选 + 自定义 + "全部" 选项
      filters: [
        { text: '全部', value: '__ALL__' },
        ...categories.map((c) => ({
          text: `${c.icon || ''} ${c.name}`.trim(),
          value: c.code,
        })),
      ],
      onFilter: (value: any, record: Expense) => {
        if (value === '__ALL__') return true
        return record.categoryCode === value
      },
      filterMultiple: true,
      render: (code: string) => {
        const c = categoryMap[code]
        return c ? (
          <Tag color={c.isSystem ? 'blue' : 'default'} style={{ margin: 0 }}>
            {c.icon || ''} {c.name}
          </Tag>
        ) : code
      },
    },
    {
      title: '金额',
      dataIndex: 'amount',
      key: 'amount',
      width: 110,
      align: 'right' as const,
      render: (v: number) => <b style={{ color: '#cf1322' }}>¥ {v.toFixed(2)}</b>,
    },
    {
      title: '里程 (km)',
      dataIndex: 'odometerKm',
      key: 'odometerKm',
      width: 100,
      align: 'right' as const,
      render: (v?: number) => v ?? '—',
    },
    {
      title: '油耗',
      key: 'consumption',
      width: 110,
      align: 'right' as const,
      render: (_: unknown, r: Expense) => {
        if (r.fuelConsumptionLPer100km == null) return <span style={{ color: 'rgba(0,0,0,0.25)' }}>—</span>
        const v = r.fuelConsumptionLPer100km
        const color = v <= 6 ? 'green' : v <= 9 ? 'orange' : 'red'
        return <Tag color={color}>{v.toFixed(2)}</Tag>
      },
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
    },
    {
      title: '备注',
      dataIndex: 'notes',
      key: 'notes',
      ellipsis: true,
      render: (v?: string) => v || '—',
    },
    {
      title: '操作',
      key: 'actions',
      width: 140,
      align: 'center' as const,
      render: (_: unknown, r: Expense) => (
        <Space size={4}>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>编辑</Button>
          <Popconfirm
            title="删除此条记录？"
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

  const unit = vehicle.fuelType === 'ELECTRIC' ? 'kWh/100km' : 'L/100km'

  return (
    <Card
      title={
        <Space>
          <Button
            type="text" size="small" icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/vault/vehicle')}
          >
            返回
          </Button>
          <CarOutlined />
          <b>{vehicle.name}</b>
          {vehicle.plateNumber && <Tag>{vehicle.plateNumber}</Tag>}
        </Space>
      }
      extra={
        <Space wrap>
          <Button icon={<LineChartOutlined />} onClick={() => setStatsOpen(true)}>
            详细统计
          </Button>
          <Button
            icon={<UploadOutlined />}
            loading={importing}
            onClick={() => importInputRef.current?.click()}
          >
            导入小熊油耗
          </Button>
          <input
            ref={importInputRef}
            type="file"
            accept=".xlsx,.csv"
            style={{ display: 'none' }}
            onChange={onPickImportFile}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openAdd()}>
            记一笔
          </Button>
        </Space>
      }
    >
      {/* 顶部统计概览 */}
      {stats && (
        <Row gutter={16} style={{ marginBottom: 16 }}>
          <Col xs={24} sm={12} md={6} span={6}>
            <Statistic
              title={<><DollarOutlined /> 总花费</>}
              value={stats.totalSpent} precision={2} prefix="¥"
              valueStyle={{ color: '#cf1322' }}
            />
          </Col>
          <Col xs={24} sm={12} md={6} span={6}>
            <Statistic title="总记录数" value={stats.totalCount} suffix="条" />
          </Col>
          <Col xs={24} sm={12} md={6} span={6}>
            <Statistic
              title="总行驶公里"
              value={stats.totalDistanceKm} precision={0} suffix="km"
            />
          </Col>
          <Col xs={24} sm={12} md={6} span={6}>
            <Statistic
              title={<><ThunderboltOutlined /> 平均{unit}</>}
              value={stats.avgConsumptionLPer100km ?? undefined} precision={2}
              valueStyle={{ color: '#1677ff' }}
            />
          </Col>
        </Row>
      )}

      {/* 列表（列头"类别"有筛选） */}
      <Table
        rowKey="id"
        columns={columns}
        dataSource={expenses}
        loading={loading}
        pagination={{ pageSize: 20, showSizeChanger: false }}
        size="middle"
        tableLayout="auto"
        scroll={{ x: 'max-content' }}
        locale={{
          emptyText: (
            <Empty description="还没有记录">
              <Button type="primary" icon={<PlusOutlined />} onClick={() => openAdd()}>
                记第一笔
              </Button>
            </Empty>
          ),
        }}
      />

      <AddExpenseModal
        open={addOpen}
        vehicle={vehicle}
        categories={categories}
        editing={editing}
        defaultCategoryCode={defaultCategoryCode}
        onClose={() => setAddOpen(false)}
        onSaved={loadAll}
      />

      {/* 详细统计 Modal */}
      <Modal
        title="详细统计"
        open={statsOpen}
        onCancel={() => setStatsOpen(false)}
        footer={<Button onClick={() => setStatsOpen(false)}>关闭</Button>}
        width={960}
        destroyOnClose
      >
        <StatsTab vehicle={vehicle} expenses={expenses} />
      </Modal>

      {/* 小熊油耗导入：部分行被跳过时展示原因（前 20 条） */}
      <Modal
        title="部分记录未导入"
        open={skippedOpen}
        onCancel={() => setSkippedOpen(false)}
        footer={<Button onClick={() => setSkippedOpen(false)}>知道了</Button>}
        width={560}
        destroyOnClose
      >
        <div style={{ marginBottom: 8, color: 'rgba(0,0,0,0.65)', fontSize: 13 }}>
          共 {skippedReasons.length} 条未导入，以下为
          {skippedReasons.length > 20 ? '前 20 条' : '全部'}原因：
        </div>
        <ul
          style={{
            maxHeight: 320,
            overflow: 'auto',
            margin: 0,
            paddingLeft: 20,
            fontSize: 13,
            lineHeight: 1.7,
          }}
        >
          {skippedReasons.slice(0, 20).map((reason, i) => (
            <li key={i} style={{ marginBottom: 2, wordBreak: 'break-all' }}>{reason}</li>
          ))}
        </ul>
      </Modal>
    </Card>
  )
}
