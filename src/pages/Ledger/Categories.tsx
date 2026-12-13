import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  App, Button, Card, Empty, Form, Input, Modal, Popconfirm, Space, Table, Tabs, Tag,
} from 'antd'
import { DeleteOutlined, EditOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { ledgerApi } from '@/api/ledger'
import type { LedgerCategory, LedgerCategoryRequest } from '@/api/types'
import { money } from './common'

export default function LedgerCategories() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [form] = Form.useForm<LedgerCategoryRequest>()

  const [kind, setKind] = useState<'EXPENSE' | 'INCOME'>('EXPENSE')
  const [cats, setCats] = useState<LedgerCategory[]>([])
  const [loading, setLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<LedgerCategory | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setCats(await ledgerApi.listCategories(kind))
    } catch {
      /* 错误已统一处理 */
    } finally {
      setLoading(false)
    }
  }, [kind])

  useEffect(() => { load() }, [load])

  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    form.setFieldsValue({ code: '', name: '', icon: '', kind })
    setModalOpen(true)
  }

  const openEdit = (c: LedgerCategory) => {
    setEditing(c)
    form.resetFields()
    form.setFieldsValue({ code: c.code, name: c.name, icon: c.icon || '', kind: c.kind })
    setModalOpen(true)
  }

  const onSubmit = async () => {
    const v = await form.validateFields()
    setSubmitting(true)
    try {
      if (editing) {
        await ledgerApi.updateCategory(editing.code, {
          name: v.name,
          icon: v.icon,
        })
        message.success('已更新')
      } else {
        await ledgerApi.createCategory({
          code: (v.code || '').toUpperCase(),
          name: v.name,
          icon: v.icon,
          kind: kind,
        })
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

  const onDelete = async (c: LedgerCategory) => {
    try {
      await ledgerApi.deleteCategory(c.code)
      message.success('已删除')
      load()
    } catch {
      /* 错误已统一处理 */
    }
  }

  const columns = useMemo(() => [
    {
      title: '图标',
      dataIndex: 'icon',
      key: 'icon',
      width: 60,
      render: (v?: string) => <span style={{ fontSize: 18 }}>{v || '—'}</span>,
    },
    { title: '名称', dataIndex: 'name', key: 'name' },
    {
      title: '代码',
      dataIndex: 'code',
      key: 'code',
      width: 140,
      render: (v: string) => <code>{v}</code>,
    },
    {
      title: '类型',
      dataIndex: 'isSystem',
      key: 'isSystem',
      width: 90,
      render: (v: boolean) => (v ? <Tag color="blue">系统</Tag> : <Tag>自定义</Tag>),
    },
    {
      title: '笔数',
      dataIndex: 'entryCount',
      key: 'entryCount',
      width: 80,
      align: 'right' as const,
    },
    {
      title: '累计金额',
      dataIndex: 'amountSpent',
      key: 'amountSpent',
      width: 130,
      align: 'right' as const,
      render: (v: number) => `¥ ${money(v)}`,
    },
    {
      title: '操作',
      key: 'actions',
      width: 150,
      render: (_: unknown, r: LedgerCategory) => (
        <Space>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>
            编辑
          </Button>
          {!r.isSystem && (
            <Popconfirm
              title="删除这个类别？"
              description={
                r.entryCount > 0 ? `该类别下已有 ${r.entryCount} 笔流水，不能删除` : '删除后不可恢复'
              }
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
  ], [])

  return (
    <Card
      title="记账类别"
      extra={
        <Space>
          <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>刷新</Button>
          <Button onClick={() => navigate('/ledger')}>返回账本</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>新建自定义类别</Button>
        </Space>
      }
    >
      <Tabs
        activeKey={kind}
        onChange={(k) => setKind(k as 'EXPENSE' | 'INCOME')}
        items={[
          { key: 'EXPENSE', label: '支出类别' },
          { key: 'INCOME', label: '收入类别' },
        ]}
      />
      <Table
        rowKey="code"
        columns={columns}
        dataSource={cats}
        loading={loading}
        size="middle"
        pagination={false}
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
        confirmLoading={submitting}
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
            extra={editing ? '系统预置类别的 code 不可改' : '建议大写英文，如 COFFEE'}
          >
            <Input disabled={!!editing} placeholder="COFFEE" maxLength={50} />
          </Form.Item>
          <Form.Item label="显示名称" name="name" rules={[{ required: true, max: 50 }]}>
            <Input placeholder="如：咖啡" maxLength={50} />
          </Form.Item>
          <Form.Item label="图标" name="icon">
            <Input placeholder="emoji，如 ☕（可选）" maxLength={20} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  )
}
