import { useCallback, useEffect, useState } from 'react'
import {
  App, Button, Card, Col, DatePicker, Empty, Form, Input, InputNumber, Modal, Popconfirm,
  Row, Select, Space, Switch, Table, Tag,
} from 'antd'
import {
  CheckOutlined, DeleteOutlined, EditOutlined, PlusOutlined, ReloadOutlined, ToolOutlined,
} from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { useNavigate } from 'react-router-dom'
import { fuelApi } from '@/api/fuel'
import { maintenancePlanApi } from '@/api/plan'
import type {
  MaintenancePlan, MaintenancePlanRequest, PlanStatus, Vehicle,
} from '@/api/types'
import { PLAN_STATUS_LABEL } from '@/api/types'
import { daysLeftText, kmLeftText, planStatusColor } from '@/utils/plan'

type PlanFormValues = {
  vehicleId?: number
  name: string
  intervalKm?: number
  intervalMonths?: number
  lastServiceDate?: Dayjs
  lastServiceOdometer?: number
  enabled?: boolean
  note?: string
}

const STATUS_TAG_COLOR: Record<PlanStatus, string> = {
  OVERDUE: 'red',
  SOON: 'orange',
  OK: 'default',
}

/** 间隔文案：每 5000 km / 每 6 个月 / 两者 */
function intervalText(p: MaintenancePlan): string {
  const parts: string[] = []
  if (p.intervalKm != null) parts.push(`每 ${p.intervalKm} km`)
  if (p.intervalMonths != null) parts.push(`每 ${p.intervalMonths} 个月`)
  return parts.join(' / ') || '—'
}

export default function VehicleMaintenance() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [form] = Form.useForm<PlanFormValues>()

  const [plans, setPlans] = useState<MaintenancePlan[]>([])
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [loading, setLoading] = useState(false)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<MaintenancePlan | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [actingId, setActingId] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [list, vs] = await Promise.all([maintenancePlanApi.list(), fuelApi.listVehicles()])
      setPlans(list)
      setVehicles(vs)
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
    form.resetFields()
    form.setFieldsValue({
      vehicleId: vehicles.length === 1 ? vehicles[0].id : undefined,
      enabled: true,
    })
    setModalOpen(true)
  }

  const openEdit = (p: MaintenancePlan) => {
    setEditing(p)
    form.resetFields()
    form.setFieldsValue({
      vehicleId: p.vehicleId,
      name: p.name,
      intervalKm: p.intervalKm ?? undefined,
      intervalMonths: p.intervalMonths ?? undefined,
      lastServiceDate: p.lastServiceDate ? dayjs(p.lastServiceDate) : undefined,
      lastServiceOdometer: p.lastServiceOdometer ?? undefined,
      enabled: p.enabled,
      note: p.note ?? undefined,
    })
    setModalOpen(true)
  }

  const onSubmit = async () => {
    const v = await form.validateFields()
    if (v.intervalKm == null && v.intervalMonths == null) {
      message.warning('里程间隔和时间间隔至少填一个')
      return
    }
    const payload: MaintenancePlanRequest = {
      vehicleId: v.vehicleId as number,
      name: v.name.trim(),
      intervalKm: v.intervalKm != null ? Number(v.intervalKm) : undefined,
      intervalMonths: v.intervalMonths != null ? Number(v.intervalMonths) : undefined,
      lastServiceDate: v.lastServiceDate ? (v.lastServiceDate as Dayjs).format('YYYY-MM-DD') : undefined,
      lastServiceOdometer: v.lastServiceOdometer != null ? Number(v.lastServiceOdometer) : undefined,
      enabled: !!v.enabled,
      note: v.note?.trim() || undefined,
    }
    setSubmitting(true)
    try {
      if (editing) {
        await maintenancePlanApi.update(editing.id, payload)
        message.success('已更新')
      } else {
        await maintenancePlanApi.create(payload)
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

  const onDone = async (p: MaintenancePlan) => {
    setActingId(p.id)
    try {
      await maintenancePlanApi.done(p.id)
      message.success(`「${p.name}」已标记为已保养`)
      await load()
    } catch {
      /* 错误已统一处理 */
    } finally {
      setActingId(null)
    }
  }

  const onDelete = async (p: MaintenancePlan) => {
    try {
      await maintenancePlanApi.remove(p.id)
      message.success('已删除')
      load()
    } catch {
      /* 错误已统一处理 */
    }
  }

  const columns = [
    {
      title: '车辆',
      dataIndex: 'vehicleName',
      key: 'vehicleName',
      width: 120,
    },
    {
      title: '保养项目',
      key: 'name',
      render: (_: unknown, r: MaintenancePlan) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontWeight: 500 }}>{r.name}</span>
          {r.note && <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>{r.note}</span>}
        </Space>
      ),
    },
    {
      title: '周期',
      key: 'interval',
      width: 170,
      render: (_: unknown, r: MaintenancePlan) => intervalText(r),
    },
    {
      title: '上次保养',
      key: 'last',
      width: 170,
      render: (_: unknown, r: MaintenancePlan) => (
        <Space direction="vertical" size={0}>
          <span>{r.lastServiceDate || '—'}</span>
          <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
            {r.lastServiceOdometer != null ? `${r.lastServiceOdometer} km` : '—'}
          </span>
        </Space>
      ),
    },
    {
      title: '下次到期',
      key: 'next',
      width: 170,
      render: (_: unknown, r: MaintenancePlan) => (
        <Space direction="vertical" size={0}>
          <span>{r.nextDueDate || '—'}</span>
          <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
            {r.nextDueOdometer != null ? `${r.nextDueOdometer} km` : '—'}
          </span>
        </Space>
      ),
    },
    {
      title: '剩余',
      key: 'left',
      width: 160,
      render: (_: unknown, r: MaintenancePlan) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontSize: 12, color: planStatusColor(r.status) }}>
            {kmLeftText(r.kmLeft)}
          </span>
          <span style={{ fontSize: 12, color: planStatusColor(r.status) }}>
            {daysLeftText(r.daysLeft)}
          </span>
        </Space>
      ),
    },
    {
      title: '当前里程',
      dataIndex: 'currentOdometer',
      key: 'currentOdometer',
      width: 110,
      render: (v?: number | null) => (v != null ? `${v} km` : '—'),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (s: PlanStatus) => <Tag color={STATUS_TAG_COLOR[s] || 'default'}>{PLAN_STATUS_LABEL[s] || s}</Tag>,
    },
    {
      title: '启用',
      key: 'enabled',
      width: 80,
      render: (_: unknown, r: MaintenancePlan) => (
        <Tag color={r.enabled ? 'green' : 'default'}>{r.enabled ? '启用' : '停用'}</Tag>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 260,
      render: (_: unknown, r: MaintenancePlan) => (
        <Space size={0}>
          <Popconfirm
            title="标记为已保养？"
            description="会把上次保养日期记为今天，上次保养里程记为当前里程"
            okText="标记已保养"
            cancelText="取消"
            onConfirm={() => onDone(r)}
          >
            <Button type="link" size="small" icon={<CheckOutlined />} loading={actingId === r.id}>
              标记已保养
            </Button>
          </Popconfirm>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>
            编辑
          </Button>
          <Popconfirm
            title="删除这条保养计划？"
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
      title={<Space><ToolOutlined />车辆保养计划</Space>}
      extra={
        <Space wrap>
          <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>刷新</Button>
          <Button onClick={() => navigate('/vault/vehicle')}>返回用车</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>新建保养计划</Button>
        </Space>
      }
    >
      <Table
        rowKey="id"
        columns={columns}
        dataSource={plans}
        loading={loading}
        size="middle"
        pagination={false}
        scroll={{ x: 'max-content' }}
        locale={{
          emptyText: (
            <Empty description={vehicles.length ? '还没有保养计划' : '请先在用车页面添加车辆'}>
              {vehicles.length > 0 && (
                <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
                  新建保养计划
                </Button>
              )}
            </Empty>
          ),
        }}
      />

      <Modal
        title={editing ? '编辑保养计划' : '新建保养计划'}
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
                label="车辆"
                name="vehicleId"
                rules={[{ required: true, message: '请选择车辆' }]}
              >
                <Select
                  placeholder="请选择车辆"
                  options={vehicles.map((v) => ({
                    value: v.id,
                    label: v.plateNumber ? `${v.name} · ${v.plateNumber}` : v.name,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="项目名"
                name="name"
                rules={[{ required: true, whitespace: true, message: '请输入项目名' }, { max: 100 }]}
              >
                <Input placeholder="如：机油保养 / 轮胎更换" maxLength={100} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                label="里程间隔（km）"
                name="intervalKm"
                extra="与时间间隔至少填一个"
              >
                <InputNumber min={1} precision={0} style={{ width: '100%' }} placeholder="如：5000" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="时间间隔（月）" name="intervalMonths">
                <InputNumber min={1} max={120} precision={0} style={{ width: '100%' }} placeholder="如：6" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                label="上次保养日期"
                name="lastServiceDate"
                extra="不填则按今天算"
              >
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="上次保养里程（km）"
                name="lastServiceOdometer"
                extra="不填则取该车当前里程"
              >
                <InputNumber min={0} precision={0} style={{ width: '100%' }} placeholder="如：32000" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="启用" name="enabled" valuePropName="checked" extra="停用后不再进入待办看板">
            <Switch />
          </Form.Item>

          <Form.Item label="备注" name="note" rules={[{ max: 200, message: '最多 200 字' }]}>
            <Input.TextArea rows={2} placeholder="选填" maxLength={200} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  )
}
