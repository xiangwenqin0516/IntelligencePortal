import { useEffect, useState } from 'react'
import { Card, Table, Button, Space, App, Modal, Form, Input, Popconfirm, Select } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, UserAddOutlined, UserDeleteOutlined } from '@ant-design/icons'
import { groupApi } from '@/api/group'
import { userApi } from '@/api/user'
import type { UserGroup, User } from '@/api/types'
import dayjs from 'dayjs'

export default function AdminGroups() {
  const [groups, setGroups] = useState<UserGroup[]>([])
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState<UserGroup | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [form] = Form.useForm()
  const { message } = App.useApp()

  const load = async () => {
    setLoading(true)
    try {
      setGroups(await groupApi.list())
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
    setModalOpen(true)
  }

  const openEdit = (g: UserGroup) => {
    setEditing(g)
    form.setFieldsValue(g)
    setModalOpen(true)
  }

  const onSubmit = async () => {
    const values = await form.validateFields()
    try {
      if (editing) {
        await groupApi.update(editing.id, values)
        message.success('已更新')
      } else {
        await groupApi.create(values)
        message.success('已创建')
      }
      setModalOpen(false)
      load()
    } catch {}
  }

  const onDelete = async (g: UserGroup) => {
    await groupApi.delete(g.id)
    message.success('已删除')
    load()
  }

  const onAddMember = async (g: UserGroup) => {
    try {
      const pageResult = await userApi.list(0, 1000)
      let selected: number | undefined
      const result = await new Promise<number | undefined>((resolve) => {
        Modal.confirm({
          title: `添加成员到「${g.name}」`,
          content: (
            <Select
              showSearch
              placeholder="选择用户"
              style={{ width: '100%' }}
              optionFilterProp="label"
              options={pageResult.content.map((u: User) => ({
                value: u.id,
                label: `${u.username} (${u.displayName || '-'})`,
              }))}
              onChange={(v: number) => {
                selected = v
              }}
            />
          ),
          okText: '添加',
          cancelText: '取消',
          onOk: () => resolve(selected),
          onCancel: () => resolve(undefined),
        })
      })
      if (!result) return
      await groupApi.addMember(g.id, result)
      message.success('已添加')
      load()
    } catch {
      // ignore
    }
  }

  const onRemoveMember = async (g: UserGroup, userId: number) => {
    await groupApi.removeMember(g.id, userId)
    message.success('已移除')
    load()
  }

  const columns = [
    {
      title: 'ID',
      dataIndex: 'id',
      width: 60,
    },
    {
      title: '名称',
      dataIndex: 'name',
    },
    {
      title: '描述',
      dataIndex: 'description',
      ellipsis: true,
    },
    {
      title: '成员数',
      dataIndex: 'memberIds',
      width: 100,
      render: (v: number[]) => v.length,
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      width: 160,
      render: (v: string) => dayjs(v).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: '操作',
      key: 'actions',
      width: 240,
      render: (_: unknown, r: UserGroup) => (
        <Space>
          <Button type="link" size="small" icon={<UserAddOutlined />} onClick={() => onAddMember(r)}>
            加成员
          </Button>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>
            编辑
          </Button>
          <Popconfirm title="确认删除？" okText="删除" okButtonProps={{ danger: true }} cancelText="取消" onConfirm={() => onDelete(r)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  // 展开行：展示成员列表
  const expandedRowRender = (g: UserGroup) => {
    if (!g.memberIds || g.memberIds.length === 0) {
      return <div className="muted" style={{ padding: '8px 16px' }}>暂无成员</div>
    }
    return (
      <div style={{ padding: '8px 16px' }}>
        <Space wrap>
          {g.memberIds.map((uid) => (
            <span key={uid} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', background: '#f0f0f0', borderRadius: 4 }}>
              用户 #{uid}
              <Button
                type="text"
                size="small"
                danger
                icon={<UserDeleteOutlined />}
                onClick={() => onRemoveMember(g, uid)}
              />
            </span>
          ))}
        </Space>
      </div>
    )
  }

  return (
    <div>
      <Card
        title="用户组"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            新建组
          </Button>
        }
      >
        <Table
          rowKey="id"
          columns={columns}
          dataSource={groups}
          loading={loading}
          expandable={{ expandedRowRender }}
          pagination={false}
          scroll={{ x: 'max-content' }}
        />
      </Card>

      <Modal
        title={editing ? '编辑组' : '新建组'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={onSubmit}
        okText="保存"
        cancelText="取消"
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item name="name" label="名称" rules={[{ required: true, max: 50, message: '请输入名称' }]}>
            <Input placeholder="如：家人、工作" />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={2} maxLength={255} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
