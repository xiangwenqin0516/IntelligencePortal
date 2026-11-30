import { useEffect, useState } from 'react'
import { Card, Table, Button, Space, App, Modal, Form, Input, Popconfirm, Tag } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons'
import { vaultApi } from '@/api/vault'
import type { VaultApp } from '@/api/types'
import dayjs from 'dayjs'

const EMOJI_OPTIONS = ['📦', '🐙', '💬', '📧', '🎵', '🎬', '🛒', '💰', '🎮', '🔐', '☁️', '🛠️', '🌐', '📱']

export default function VaultApps() {
  const [apps, setApps] = useState<VaultApp[]>([])
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState<VaultApp | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [form] = Form.useForm()
  const { message } = App.useApp()

  const load = async () => {
    setLoading(true)
    try {
      setApps(await vaultApi.listApps())
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    form.setFieldsValue({ icon: '📦' })
    setModalOpen(true)
  }

  const openEdit = (a: VaultApp) => {
    setEditing(a)
    form.setFieldsValue(a)
    setModalOpen(true)
  }

  const onSubmit = async () => {
    const values = await form.validateFields()
    try {
      if (editing) {
        await vaultApi.updateApp(editing.id, values)
        message.success('已更新')
      } else {
        await vaultApi.createApp(values)
        message.success('已创建')
      }
      setModalOpen(false)
      load()
    } catch {
      // 错误已统一处理
    }
  }

  const onDelete = async (a: VaultApp) => {
    await vaultApi.deleteApp(a.id)
    message.success('已删除')
    load()
  }

  const columns = [
    {
      title: '图标',
      dataIndex: 'icon',
      key: 'icon',
      width: 60,
      render: (v?: string) => <span style={{ fontSize: 22 }}>{v || '📦'}</span>,
    },
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
    },
    {
      title: '条目数',
      dataIndex: 'itemCount',
      key: 'itemCount',
      width: 100,
      render: (v: number) => <Tag color={v > 0 ? 'blue' : 'default'}>{v}</Tag>,
    },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 160,
      render: (v: string) => dayjs(v).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: '操作',
      key: 'actions',
      width: 160,
      render: (_: unknown, r: VaultApp) => (
        <Space>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>
            编辑
          </Button>
          <Popconfirm
            title="确认删除"
            description={`删除「${r.name}」会同时删除其下所有条目，是否继续？`}
            okText="删除"
            okButtonProps={{ danger: true }}
            cancelText="取消"
            onConfirm={() => onDelete(r)}
          >
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <Card
        title="应用管理"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            新建应用
          </Button>
        }
      >
        <Table
          rowKey="id"
          columns={columns}
          dataSource={apps}
          loading={loading}
          pagination={false}
          scroll={{ x: 'max-content' }}
        />
      </Card>

      <Modal
        title={editing ? '编辑应用' : '新建应用'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={onSubmit}
        okText="保存"
        cancelText="取消"
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="name"
            label="名称"
            rules={[{ required: true, max: 100, message: '请输入名称（≤100 字符）' }]}
          >
            <Input placeholder="如：GitHub、微信" />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={2} maxLength={255} showCount placeholder="可选" />
          </Form.Item>
          <Form.Item name="icon" label="图标">
            <div>
              <Form.Item name="icon" noStyle>
                <Input style={{ width: 80, textAlign: 'center' }} maxLength={4} />
              </Form.Item>
              <div style={{ marginTop: 8 }}>
                {EMOJI_OPTIONS.map((e) => (
                  <Button
                    key={e}
                    type="text"
                    style={{ fontSize: 22 }}
                    onClick={() => form.setFieldValue('icon', e)}
                  >
                    {e}
                  </Button>
                ))}
              </div>
            </div>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
