import { useEffect, useState } from 'react'
import {
  Card, Table, Button, Space, App, Modal, Form, Input, Popconfirm, Tag, Empty,
} from 'antd'
import {
  PlusOutlined, EditOutlined, DeleteOutlined, ArrowLeftOutlined, TagsOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { expenseApi } from '@/api/expense'
import type { ExpenseCategory, ExpenseMetaField } from '@/api/types'

// 把 JSON 字符串里的 fields 解析出来给表单用
function parseFields(json: string): ExpenseMetaField[] {
  try {
    const o = JSON.parse(json)
    return Array.isArray(o?.fields) ? o.fields : []
  } catch { return [] }
}

function fieldsToJson(fields: ExpenseMetaField[]): string {
  return JSON.stringify({ fields }, null, 0)
}

export default function Categories() {
  const navigate = useNavigate()
  const { message } = App.useApp()
  const [categories, setCategories] = useState<ExpenseCategory[]>([])
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState<ExpenseCategory | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [fields, setFields] = useState<ExpenseMetaField[]>([])
  const [form] = Form.useForm()

  const load = async () => {
    setLoading(true)
    try {
      setCategories(await expenseApi.listCategories())
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const openCreate = () => {
    setEditing(null)
    setFields([])
    form.resetFields()
    form.setFieldsValue({ code: '', name: '', icon: '' })
    setModalOpen(true)
  }

  const openEdit = (c: ExpenseCategory) => {
    setEditing(c)
    setFields(parseFields(c.metaSchema))
    form.setFieldsValue({ code: c.code, name: c.name, icon: c.icon || '' })
    setModalOpen(true)
  }

  const onDelete = async (c: ExpenseCategory) => {
    try {
      await expenseApi.deleteCategory(c.code)
      message.success(`已删除「${c.name}」`)
      load()
    } catch {
      // 错误已统一处理
    }
  }

  const onSubmit = async () => {
    const v = await form.validateFields()
    const metaJson = fieldsToJson(fields)
    try {
      if (editing) {
        await expenseApi.updateCategory(editing.code, {
          name: v.name,
          icon: v.icon,
          metaSchema: metaJson,
        })
        message.success('已更新')
      } else {
        await expenseApi.createCategory({
          code: v.code.toUpperCase(),
          name: v.name,
          icon: v.icon,
          metaSchema: metaJson,
        })
        message.success('已创建')
      }
      setModalOpen(false)
      load()
    } catch {
      // 错误已统一处理
    }
  }

  // 增删字段
  const addField = () => {
    setFields([...fields, { key: '', label: '', type: 'string', required: false }])
  }
  const updateField = (i: number, patch: Partial<ExpenseMetaField>) => {
    setFields(fields.map((f, idx) => idx === i ? { ...f, ...patch } : f))
  }
  const removeField = (i: number) => {
    setFields(fields.filter((_, idx) => idx !== i))
  }

  const columns = [
    { title: '图标', dataIndex: 'icon', key: 'icon', width: 60, render: (v?: string) => <span style={{ fontSize: 18 }}>{v || '—'}</span> },
    { title: '名称', dataIndex: 'name', key: 'name' },
    { title: '代码', dataIndex: 'code', key: 'code', width: 130, render: (v: string) => <code>{v}</code> },
    {
      title: '类型',
      dataIndex: 'isSystem',
      key: 'isSystem',
      width: 80,
      render: (v: boolean) => v ? <Tag color="blue">系统</Tag> : <Tag>自定义</Tag>,
    },
    {
      title: '扩展字段',
      key: 'fields',
      render: (_: unknown, r: ExpenseCategory) => {
        const fs = parseFields(r.metaSchema)
        if (fs.length === 0) return <span style={{ color: 'rgba(0,0,0,0.25)' }}>无</span>
        return <span>{fs.length} 个</span>
      },
    },
    {
      title: '排序',
      dataIndex: 'sortOrder',
      key: 'sortOrder',
      width: 70,
      align: 'right' as const,
    },
    {
      title: '操作',
      key: 'actions',
      width: 160,
      render: (_: unknown, r: ExpenseCategory) => (
        <Space>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>
            编辑
          </Button>
          {!r.isSystem && (
            <Popconfirm
              title="删除自定义类别？"
              description="该类别下的所有费用记录也会被删除"
              okText="删除"
              okButtonProps={{ danger: true }}
              cancelText="取消"
              onConfirm={() => onDelete(r)}
            >
              <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ]

  return (
    <Card
      title={
        <Space>
          <Button type="text" size="small" icon={<ArrowLeftOutlined />} onClick={() => navigate('/vault/vehicle')}>
            返回
          </Button>
          <TagsOutlined />
          费用类别管理
        </Space>
      }
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          新建自定义类别
        </Button>
      }
    >
      <Table
        rowKey="code"
        columns={columns}
        dataSource={categories}
        loading={loading}
        pagination={false}
        size="middle"
        scroll={{ x: 'max-content' }}
        locale={{ emptyText: <Empty description="没有类别" /> }}
      />

      <Modal
        title={editing ? `编辑类别：${editing.name}` : '新建自定义类别'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={onSubmit}
        okText="保存"
        cancelText="取消"
        width={720}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            label="类别代码"
            name="code"
            rules={[
              { required: true, message: '请输入代码' },
              { pattern: /^[A-Za-z_]+$/, message: '只能英文/下划线' },
              { max: 50 },
            ]}
            extra={editing ? '系统预置类别的 code 不可改' : '建议大写英文，如 WASH_TICKET'}
          >
            <Input disabled={!!editing} placeholder="WASH" maxLength={50} style={{ textTransform: 'uppercase' }} />
          </Form.Item>
          <Form.Item label="显示名称" name="name" rules={[{ required: true, max: 50 }]}>
            <Input placeholder="如：洗车" maxLength={50} />
          </Form.Item>
          <Form.Item label="图标" name="icon">
            <Input placeholder="emoji，如 🚗（可选）" maxLength={20} />
          </Form.Item>

          <div style={{ background: '#fafafa', padding: 12, borderRadius: 6, marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontSize: 13, color: 'rgba(0,0,0,0.65)' }}>
                扩展字段（除日期/金额/里程/描述/备注外的"特有字段"）
              </span>
              <Button size="small" icon={<PlusOutlined />} onClick={addField}>加字段</Button>
            </div>
            {fields.length === 0 && <div style={{ color: 'rgba(0,0,0,0.45)', fontSize: 12 }}>无扩展字段</div>}
            {fields.map((f, i) => (
              <Space.Compact key={i} style={{ display: 'flex', marginBottom: 8, width: '100%' }}>
                <Input
                  style={{ width: 100 }}
                  placeholder="key"
                  value={f.key}
                  onChange={(e: any) => updateField(i, { key: e.target.value })}
                />
                <Input
                  style={{ width: 140 }}
                  placeholder="显示名"
                  value={f.label}
                  onChange={(e: any) => updateField(i, { label: e.target.value })}
                />
                <select
                  value={f.type}
                  onChange={(e) => updateField(i, { type: e.target.value as any })}
                  style={{ width: 100, padding: '4px 8px', border: '1px solid #d9d9d9' }}
                >
                  <option value="string">文本</option>
                  <option value="number">数字</option>
                  <option value="boolean">布尔</option>
                  <option value="date">日期</option>
                  <option value="select">下拉</option>
                  <option value="text">长文本</option>
                </select>
                <Input
                  style={{ width: 80 }}
                  placeholder="单位"
                  value={f.unit || ''}
                  onChange={(e: any) => updateField(i, { unit: e.target.value })}
                />
                <label style={{ display: 'flex', alignItems: 'center', padding: '0 8px' }}>
                  <input
                    type="checkbox"
                    checked={f.required}
                    onChange={(e) => updateField(i, { required: e.target.checked })}
                  />
                  必填
                </label>
                <Button danger size="small" onClick={() => removeField(i)}>删</Button>
              </Space.Compact>
            ))}
          </div>
        </Form>
      </Modal>
    </Card>
  )
}
