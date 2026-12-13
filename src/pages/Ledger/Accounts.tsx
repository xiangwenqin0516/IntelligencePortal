import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  App, Button, Card, Empty, Form, Input, InputNumber, Modal, Popconfirm, Select, Space,
  Switch, Table, Tag,
} from 'antd'
import { DeleteOutlined, EditOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { ledgerApi } from '@/api/ledger'
import type { LedgerAccount, LedgerAccountRequest } from '@/api/types'
import { accountTypeLabel, money } from './common'

const ACCOUNT_TYPES = [
  { value: 'CASH', label: '现金' },
  { value: 'WECHAT', label: '微信' },
  { value: 'ALIPAY', label: '支付宝' },
  { value: 'BANK_CARD', label: '银行卡' },
  { value: 'CREDIT_CARD', label: '信用卡' },
  { value: 'OTHER', label: '其他' },
]

export default function LedgerAccounts() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [form] = Form.useForm<LedgerAccountRequest>()

  const [accounts, setAccounts] = useState<LedgerAccount[]>([])
  const [loading, setLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<LedgerAccount | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setAccounts(await ledgerApi.listAccounts())
    } catch {
      /* 错误已统一处理 */
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    form.setFieldsValue({ name: '', type: 'BANK_CARD', icon: '', isArchived: false })
    setModalOpen(true)
  }

  const openEdit = (a: LedgerAccount) => {
    setEditing(a)
    form.resetFields()
    form.setFieldsValue({
      name: a.name,
      type: a.type,
      icon: a.icon || '',
      initialBalance: a.initialBalance,
      creditLimit: a.creditLimit ?? undefined,
      isArchived: a.isArchived,
    })
    setModalOpen(true)
  }

  const onSubmit = async () => {
    const v = await form.validateFields()
    setSubmitting(true)
    try {
      if (editing) {
        await ledgerApi.updateAccount(editing.id, v)
        message.success('已更新')
      } else {
        await ledgerApi.createAccount(v)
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

  const onArchive = async (a: LedgerAccount) => {
    try {
      await ledgerApi.updateAccount(a.id, { isArchived: !a.isArchived })
      message.success(a.isArchived ? '已恢复' : '已归档')
      load()
    } catch {
      /* 错误已统一处理 */
    }
  }

  const onDelete = async (a: LedgerAccount) => {
    try {
      await ledgerApi.deleteAccount(a.id)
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
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      render: (_: unknown, r: LedgerAccount) => (
        <Space>
          <span>{r.name}</span>
          {r.isArchived && <Tag>已归档</Tag>}
        </Space>
      ),
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 100,
      render: (v: string) => accountTypeLabel(v),
    },
    {
      title: '期初余额',
      dataIndex: 'initialBalance',
      key: 'initialBalance',
      width: 130,
      align: 'right' as const,
      render: (v: number) => `¥ ${money(v)}`,
    },
    {
      title: '当前余额',
      dataIndex: 'balance',
      key: 'balance',
      width: 140,
      align: 'right' as const,
      render: (v: number) => (
        <span style={{ fontWeight: 600, color: Number(v) < 0 ? '#cf1322' : undefined }}>
          ¥ {money(v)}
        </span>
      ),
    },
    {
      title: '流水',
      dataIndex: 'entryCount',
      key: 'entryCount',
      width: 80,
      align: 'right' as const,
    },
    {
      title: '操作',
      key: 'actions',
      width: 210,
      render: (_: unknown, r: LedgerAccount) => (
        <Space size={0}>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>
            编辑
          </Button>
          <Button type="link" size="small" onClick={() => onArchive(r)}>
            {r.isArchived ? '恢复' : '归档'}
          </Button>
          <Popconfirm
            title="删除这个账户？"
            description={
              r.entryCount > 0 ? `该账户下已有 ${r.entryCount} 笔流水，建议改为归档` : '删除后不可恢复'
            }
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
      title="记账账户"
      extra={
        <Space>
          <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>刷新</Button>
          <Button onClick={() => navigate('/ledger')}>返回账本</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>新建账户</Button>
        </Space>
      }
    >
      <Table
        rowKey="id"
        columns={columns}
        dataSource={accounts}
        loading={loading}
        size="middle"
        pagination={false}
        scroll={{ x: 'max-content' }}
        locale={{ emptyText: <Empty description="没有账户" /> }}
      />

      <Modal
        title={editing ? `编辑账户：${editing.name}` : '新建账户'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={onSubmit}
        okText="保存"
        cancelText="取消"
        confirmLoading={submitting}
        width={520}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item label="账户名称" name="name" rules={[{ required: true, max: 50 }]}>
            <Input placeholder="如：招行储蓄卡" maxLength={50} />
          </Form.Item>
          <Form.Item label="账户类型" name="type" rules={[{ required: true }]}>
            <Select options={ACCOUNT_TYPES} />
          </Form.Item>
          <Form.Item label="图标" name="icon">
            <Input placeholder="emoji，如 💳（可选）" maxLength={20} />
          </Form.Item>
          <Form.Item
            label="期初余额"
            name="initialBalance"
            extra="当前余额 = 期初余额 + 全部流水累计，不用手动维护"
          >
            <InputNumber style={{ width: '100%' }} precision={2} />
          </Form.Item>
          <Form.Item label="信用额度" name="creditLimit" extra="信用卡额度，选填">
            <InputNumber style={{ width: '100%' }} precision={2} min={0} />
          </Form.Item>
          <Form.Item
            label="归档"
            name="isArchived"
            valuePropName="checked"
            extra="归档后不能在上面记账，但历史流水和余额仍然保留"
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  )
}
