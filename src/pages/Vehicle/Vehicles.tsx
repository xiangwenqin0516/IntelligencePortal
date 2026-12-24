import { useEffect, useState } from 'react'
import {
  Card, Table, Button, Space, App, Modal, Form, Input, Popconfirm, Tag, Select, InputNumber, Statistic, Row, Col, Empty, Descriptions,
} from 'antd'
import {
  PlusOutlined, EditOutlined, DeleteOutlined, ThunderboltOutlined,
  CarOutlined, RightOutlined, ArrowLeftOutlined, EyeOutlined, ToolOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { fuelApi } from '@/api/fuel'
import type { Vehicle, FuelType } from '@/api/types'
import { FUEL_TYPE_LABEL } from '@/api/types'
import dayjs from 'dayjs'

export default function VehicleList() {
  const navigate = useNavigate()
  const { message } = App.useApp()
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState<Vehicle | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [viewing, setViewing] = useState<Vehicle | null>(null)
  const [pickOpen, setPickOpen] = useState(false)
  const [pickVehicleId, setPickVehicleId] = useState<number | undefined>(undefined)
  const [form] = Form.useForm()

  const load = async () => {
    setLoading(true)
    try {
      setVehicles(await fuelApi.listVehicles())
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const openCreate = () => {
    setEditing(null)
    setModalOpen(true)
  }

  const openEdit = (v: Vehicle) => {
    setEditing(v)
    setModalOpen(true)
  }

  const openView = (v: Vehicle) => {
    setViewing(v)
  }

  // Modal 打开时同步 form 数据（编辑带数据，新建重置 + 默认值）
  useEffect(() => {
    if (!modalOpen) return
    if (editing) {
      form.setFieldsValue({
        name: editing.name,
        plateNumber: editing.plateNumber,
        fuelType: editing.fuelType,
        tankCapacityL: editing.tankCapacityL,
      })
    } else {
      form.resetFields()
      form.setFieldsValue({ fuelType: 'GASOLINE_95' as FuelType })
    }
  }, [modalOpen, editing, form])

  const onSubmit = async () => {
    const values = await form.validateFields()
    try {
      if (editing) {
        await fuelApi.updateVehicle(editing.id, values)
        message.success('已更新')
      } else {
        await fuelApi.createVehicle(values)
        message.success('已添加')
      }
      setModalOpen(false)
      load()
    } catch {
      // 错误已统一处理
    }
  }

  const onDelete = async (v: Vehicle) => {
    try {
      await fuelApi.deleteVehicle(v.id)
      message.success(`已删除「${v.name}」及其所有加油记录`)
      load()
    } catch {
      // 错误已统一处理
    }
  }

  const totalRecords = vehicles.reduce((sum, v) => sum + v.recordCount, 0)

  /**
   * 高频操作：记一笔（油耗 / 车辆费用）。
   * 只有一辆车时直接进详情并打开记录弹窗，多辆时先让用户选车。
   */
  const onQuickRecord = () => {
    if (!vehicles.length) {
      message.warning('先添加一辆车，再开始记一笔')
      return
    }
    if (vehicles.length === 1) {
      navigate(`/vault/vehicle/${vehicles[0].id}?add=1`)
      return
    }
    setPickVehicleId(vehicles[0].id)
    setPickOpen(true)
  }

  const onPickConfirm = () => {
    if (!pickVehicleId) return
    setPickOpen(false)
    navigate(`/vault/vehicle/${pickVehicleId}?add=1`)
  }

  const columns = [
    {
      title: '车辆',
      key: 'name',
      render: (_: unknown, r: Vehicle) => (
        <a onClick={() => navigate(`/vault/vehicle/${r.id}`)}>
          <Space>
            <CarOutlined style={{ color: '#1677ff' }} />
            <b>{r.name}</b>
            {r.plateNumber && <Tag>{r.plateNumber}</Tag>}
          </Space>
        </a>
      ),
    },
    {
      title: '燃料类型',
      dataIndex: 'fuelType',
      key: 'fuelType',
      width: 110,
      render: (v: FuelType) => <Tag color={v === 'ELECTRIC' ? 'green' : 'orange'}>{FUEL_TYPE_LABEL[v]}</Tag>,
    },
    {
      title: '油箱容量',
      dataIndex: 'tankCapacityL',
      key: 'tankCapacityL',
      width: 110,
      render: (v?: number) => (v != null ? `${v} L` : '—'),
    },
    {
      title: '加油记录',
      dataIndex: 'recordCount',
      key: 'recordCount',
      width: 110,
      render: (n: number) => <Tag color={n > 0 ? 'blue' : 'default'}>{n} 条</Tag>,
    },
    {
      title: '添加于',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 140,
      render: (v: string) => dayjs(v).format('YYYY-MM-DD'),
    },
    {
      title: '操作',
      key: 'actions',
      width: 240,
      render: (_: unknown, r: Vehicle) => (
        <Space>
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => openView(r)}>
            详情
          </Button>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>
            编辑
          </Button>
          <Popconfirm
            title="确认删除？"
            description={`将同时删除 ${r.name} 下的所有加油记录（${r.recordCount} 条）`}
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
      title={
        <Space>
          <ThunderboltOutlined />
          油耗记账
        </Space>
      }
      extra={
        <Space>
          <Button icon={<ToolOutlined />} onClick={() => navigate('/vehicle/maintenance')}>
            保养计划
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={onQuickRecord}>
            记一笔
          </Button>
          <Button icon={<PlusOutlined />} onClick={openCreate}>
            添加车辆
          </Button>
        </Space>
      }
    >
      {vehicles.length > 0 && (
        <Row gutter={16} style={{ marginBottom: 16 }}>
          <Col span={6}>
            <Statistic title="我的车辆" value={vehicles.length} suffix="辆" />
          </Col>
          <Col span={6}>
            <Statistic title="加油记录总数" value={totalRecords} suffix="条" />
          </Col>
          <Col span={12}>
            <div style={{ color: 'rgba(0,0,0,0.45)', fontSize: 12, paddingTop: 8 }}>
              点击车辆名称进入详情，查看该车的加油记录和油耗统计；右上角「记一笔」可直接记油耗
            </div>
          </Col>
        </Row>
      )}

      <Table
        rowKey="id"
        columns={columns}
        dataSource={vehicles}
        loading={loading}
        pagination={false}
        scroll={{ x: 'max-content' }}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="还没有添加车辆"
            >
              <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
                添加第一辆车
              </Button>
            </Empty>
          ),
        }}
      />

      <Modal
        title="记一笔 · 选择车辆"
        open={pickOpen}
        onCancel={() => setPickOpen(false)}
        onOk={onPickConfirm}
        okText="去记账"
        cancelText="取消"
        destroyOnClose
      >
        <Select
          style={{ width: '100%' }}
          value={pickVehicleId}
          onChange={setPickVehicleId}
          placeholder="选择要记账的车辆"
          options={vehicles.map((v) => ({
            value: v.id,
            label: v.plateNumber ? `${v.name} · ${v.plateNumber}` : v.name,
          }))}
        />
      </Modal>

      <Modal
        title={editing ? `编辑车辆：${editing.name}` : '添加车辆'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={onSubmit}
        okText="保存"
        cancelText="取消"
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            label="车辆名称"
            name="name"
            rules={[{ required: true, message: '请输入名称' }, { max: 64 }]}
          >
            <Input placeholder="例：我的思域 / 公司车" maxLength={64} />
          </Form.Item>
          <Form.Item label="车牌号" name="plateNumber" rules={[{ max: 16 }]}>
            <Input placeholder="例：京A12345（可选）" maxLength={16} />
          </Form.Item>
          <Form.Item
            label="燃料类型"
            name="fuelType"
            rules={[{ required: true }]}
          >
            <Select
              options={(Object.keys(FUEL_TYPE_LABEL) as FuelType[]).map((k) => ({
                value: k,
                label: FUEL_TYPE_LABEL[k],
              }))}
            />
          </Form.Item>
          <Form.Item
            label="油箱容量（L）"
            name="tankCapacityL"
            tooltip="电车可不填"
          >
            <InputNumber
              min={0}
              max={9999}
              step={0.1}
              style={{ width: '100%' }}
              placeholder="例：47"
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* 详情（只读）弹窗 */}
      <Modal
        title={viewing ? `车辆详情：${viewing.name}` : '车辆详情'}
        open={!!viewing}
        onCancel={() => setViewing(null)}
        footer={[
          <Button key="close" onClick={() => setViewing(null)}>关闭</Button>,
          <Button
            key="records"
            type="primary"
            icon={<RightOutlined />}
            disabled={!viewing}
            onClick={() => {
              if (viewing) {
                setViewing(null)
                navigate(`/vault/vehicle/${viewing.id}`)
              }
            }}
          >
            查看加油记录
          </Button>,
        ]}
        width={560}
      >
        {viewing && (
          <Descriptions column={1} bordered size="middle">
            <Descriptions.Item label="车辆名称">{viewing.name}</Descriptions.Item>
            <Descriptions.Item label="车牌号">{viewing.plateNumber || '—'}</Descriptions.Item>
            <Descriptions.Item label="燃料类型">
              <Tag color={viewing.fuelType === 'ELECTRIC' ? 'green' : 'orange'}>
                {FUEL_TYPE_LABEL[viewing.fuelType as FuelType]}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="油箱容量">
              {viewing.tankCapacityL != null ? `${viewing.tankCapacityL} L` : '—'}
            </Descriptions.Item>
            <Descriptions.Item label="加油记录数">
              <Tag color={viewing.recordCount > 0 ? 'blue' : 'default'}>{viewing.recordCount} 条</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="添加于">{dayjs(viewing.createdAt).format('YYYY-MM-DD HH:mm')}</Descriptions.Item>
            <Descriptions.Item label="最近更新">{dayjs(viewing.updatedAt).format('YYYY-MM-DD HH:mm')}</Descriptions.Item>
          </Descriptions>
        )}
      </Modal>

      <div style={{ marginTop: 16, textAlign: 'right' }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/vault')}>
          回到保管箱
        </Button>
      </div>
    </Card>
  )
}
