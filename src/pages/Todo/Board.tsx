import { useCallback, useEffect, useState } from 'react'
import {
  App, Button, Card, Col, DatePicker, Empty, Form, Input, InputNumber, Modal, Popconfirm,
  Row, Select, Space, Table, Tag, Tooltip,
} from 'antd'
import {
  CheckOutlined, CheckSquareOutlined, DeleteOutlined, EditOutlined, PlusOutlined,
  ReloadOutlined, ScheduleOutlined, ToolOutlined,
} from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { useNavigate } from 'react-router-dom'
import { maintenancePlanApi, recurringBillApi, todoApi } from '@/api/plan'
import type {
  PlanStatus, TodoBoard, TodoBoardItem, TodoCategory, TodoItem, TodoItemRequest,
  TodoRepeatType, TodoSource,
} from '@/api/types'
import {
  PLAN_STATUS_LABEL, TODO_CATEGORY_LABEL, TODO_REPEAT_LABEL, TODO_SOURCE_LABEL,
} from '@/api/types'
import StatGrid from '@/components/ledger/StatGrid'
import { daysLeftText, planStatusColor } from '@/utils/plan'

type TodoFormValues = {
  title: string
  dueDate?: Dayjs
  category?: TodoCategory
  repeatType?: TodoRepeatType
  remindDays?: number
  note?: string
}

const STATUS_TAG_COLOR: Record<PlanStatus, string> = {
  OVERDUE: 'red',
  SOON: 'orange',
  OK: 'default',
}

const SOURCE_TAG_COLOR: Record<TodoSource, string> = {
  TODO: 'blue',
  BILL: 'purple',
  INSURANCE: 'cyan',
  MAINTENANCE: 'gold',
}

export default function TodoBoardPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [form] = Form.useForm<TodoFormValues>()

  const [board, setBoard] = useState<TodoBoard | null>(null)
  const [todos, setTodos] = useState<TodoItem[]>([])
  const [loading, setLoading] = useState(false)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<TodoItem | null>(null)
  const [submitting, setSubmitting] = useState(false)
  // 正在处理中的行（避免重复点击），形如 "BILL-12"
  const [actingKey, setActingKey] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [b, list] = await Promise.all([todoApi.board(), todoApi.list()])
      setBoard(b)
      setTodos(list)
    } catch {
      /* 错误已统一处理 */
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  // ---------- 新建 / 编辑待办 ----------
  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    form.setFieldsValue({
      dueDate: dayjs(),
      category: 'OTHER',
      repeatType: 'NONE',
      remindDays: 3,
    })
    setModalOpen(true)
  }

  const openEdit = (row: TodoBoardItem) => {
    const todo = todos.find((t) => t.id === row.refId)
    if (!todo) {
      message.warning('未找到该待办的完整信息，已刷新列表')
      load()
      return
    }
    setEditing(todo)
    form.resetFields()
    form.setFieldsValue({
      title: todo.title,
      dueDate: dayjs(todo.dueDate),
      category: todo.category,
      repeatType: todo.repeatType,
      remindDays: todo.remindDays,
      note: todo.note ?? undefined,
    })
    setModalOpen(true)
  }

  const onSubmit = async () => {
    const v = await form.validateFields()
    const payload: TodoItemRequest = {
      title: v.title.trim(),
      dueDate: (v.dueDate as Dayjs).format('YYYY-MM-DD'),
      category: v.category,
      repeatType: v.repeatType,
      remindDays: v.remindDays != null ? Number(v.remindDays) : undefined,
      note: v.note?.trim() || undefined,
    }
    setSubmitting(true)
    try {
      if (editing) {
        await todoApi.update(editing.id, payload)
        message.success('已更新')
      } else {
        await todoApi.create(payload)
        message.success('已新建待办')
      }
      setModalOpen(false)
      load()
    } catch {
      /* 错误已统一处理 */
    } finally {
      setSubmitting(false)
    }
  }

  // ---------- 行操作 ----------
  const runAction = async (key: string, fn: () => Promise<unknown>, okMsg: string) => {
    setActingKey(key)
    try {
      await fn()
      message.success(okMsg)
      await load()
    } catch {
      /* 错误已统一处理 */
    } finally {
      setActingKey(null)
    }
  }

  const onCompleteTodo = (row: TodoBoardItem) =>
    runAction(`${row.source}-${row.refId}`, () => todoApi.complete(row.refId), '已完成')

  const onDeleteTodo = (row: TodoBoardItem) =>
    runAction(`${row.source}-${row.refId}`, () => todoApi.remove(row.refId), '已删除')

  const onConfirmBill = (row: TodoBoardItem) =>
    runAction(`${row.source}-${row.refId}`, () => recurringBillApi.confirm(row.refId), '已确认入账')

  const onMaintenanceDone = (row: TodoBoardItem) =>
    runAction(`${row.source}-${row.refId}`, () => maintenancePlanApi.done(row.refId), '已标记为已保养')

  const columns = [
    {
      title: '来源',
      dataIndex: 'source',
      key: 'source',
      width: 100,
      render: (s: TodoSource) => <Tag color={SOURCE_TAG_COLOR[s]}>{TODO_SOURCE_LABEL[s] || s}</Tag>,
    },
    {
      title: '事项',
      key: 'title',
      render: (_: unknown, r: TodoBoardItem) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontWeight: 500 }}>{r.title}</span>
          {r.subtitle && (
            <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>{r.subtitle}</span>
          )}
        </Space>
      ),
    },
    {
      title: '到期日',
      dataIndex: 'dueDate',
      key: 'dueDate',
      width: 120,
      render: (d?: string | null) => d || '—',
    },
    {
      title: '剩余',
      key: 'daysLeft',
      width: 140,
      render: (_: unknown, r: TodoBoardItem) => (
        <span style={{ color: planStatusColor(r.status) }}>{daysLeftText(r.daysLeft)}</span>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (s: PlanStatus) => <Tag color={STATUS_TAG_COLOR[s] || 'default'}>{PLAN_STATUS_LABEL[s] || s}</Tag>,
    },
    {
      title: '操作',
      key: 'actions',
      width: 230,
      render: (_: unknown, r: TodoBoardItem) => {
        const key = `${r.source}-${r.refId}`
        const busy = actingKey === key
        if (r.source === 'TODO') {
          return (
            <Space size={0}>
              <Button
                type="link"
                size="small"
                icon={<CheckOutlined />}
                loading={busy}
                onClick={() => onCompleteTodo(r)}
              >
                完成
              </Button>
              <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>
                编辑
              </Button>
              <Popconfirm
                title="删除这条待办？"
                okText="删除"
                okButtonProps={{ danger: true }}
                cancelText="取消"
                onConfirm={() => onDeleteTodo(r)}
              >
                <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
              </Popconfirm>
            </Space>
          )
        }
        if (r.source === 'BILL') {
          return (
            <Button
              type="link"
              size="small"
              icon={<CheckOutlined />}
              loading={busy}
              onClick={() => onConfirmBill(r)}
            >
              确认入账
            </Button>
          )
        }
        if (r.source === 'MAINTENANCE') {
          return (
            <Button
              type="link"
              size="small"
              icon={<CheckOutlined />}
              loading={busy}
              onClick={() => onMaintenanceDone(r)}
            >
              标记已保养
            </Button>
          )
        }
        return (
          <Tooltip title="车辆保险到期由加油/费用记录中的保险到期日推算，请到用车页面维护">
            <span style={{ color: 'rgba(0,0,0,0.35)', fontSize: 12 }}>—</span>
          </Tooltip>
        )
      },
    },
  ]

  const summary = board?.summary

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card
        title={<Space><CheckSquareOutlined />待办看板</Space>}
        extra={
          <Space wrap>
            <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>刷新</Button>
            <Button icon={<ScheduleOutlined />} onClick={() => navigate('/ledger/bills')}>周期账单</Button>
            <Button icon={<ToolOutlined />} onClick={() => navigate('/vehicle/maintenance')}>保养计划</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>新建待办</Button>
          </Space>
        }
      >
        <div style={{ marginBottom: 16 }}>
          <StatGrid
            items={[
              { label: '已逾期', value: summary?.overdue ?? 0, tone: 'expense' },
              { label: '即将到期', value: summary?.soon ?? 0 },
              { label: '总数', value: summary?.total ?? 0 },
            ]}
          />
        </div>

        <Table
          rowKey={(r: TodoBoardItem) => `${r.source}-${r.refId}`}
          columns={columns}
          dataSource={board?.items || []}
          loading={loading}
          size="middle"
          pagination={false}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: <Empty description="暂无待办事项" /> }}
        />
      </Card>

      <Modal
        title={editing ? '编辑待办' : '新建待办'}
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
          <Form.Item
            label="标题"
            name="title"
            rules={[{ required: true, whitespace: true, message: '请输入标题' }, { max: 100, message: '最多 100 字' }]}
          >
            <Input placeholder="如：年检 / 交房租" maxLength={100} />
          </Form.Item>
          <Form.Item
            label="到期日"
            name="dueDate"
            rules={[{ required: true, message: '请选择到期日' }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Row gutter={12}>
            <Col span={8}>
              <Form.Item label="分类" name="category">
                <Select
                  options={(Object.keys(TODO_CATEGORY_LABEL) as TodoCategory[]).map((k) => ({
                    value: k,
                    label: TODO_CATEGORY_LABEL[k],
                  }))}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="重复" name="repeatType">
                <Select
                  options={(Object.keys(TODO_REPEAT_LABEL) as TodoRepeatType[]).map((k) => ({
                    value: k,
                    label: TODO_REPEAT_LABEL[k],
                  }))}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                label="提前提醒（天）"
                name="remindDays"
                tooltip="到期前多少天开始算「即将到期」"
              >
                <InputNumber min={0} max={365} precision={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item label="备注" name="note" rules={[{ max: 500, message: '最多 500 字' }]}>
            <Input.TextArea rows={3} placeholder="选填" maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  )
}
