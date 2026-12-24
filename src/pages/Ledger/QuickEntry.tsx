import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  App, Button, Card, Col, DatePicker, Empty, Form, Input, InputNumber, Row, Select,
  Space, Spin, Tag,
} from 'antd'
import {
  ArrowLeftOutlined, CheckOutlined, FileImageOutlined, ThunderboltOutlined,
} from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { useNavigate } from 'react-router-dom'
import { ledgerApi } from '@/api/ledger'
import type {
  LedgerAccount, LedgerCategory, LedgerEntryRequest, LedgerPaymentMethod,
  LedgerQuickParseResult,
} from '@/api/types'
import { LEDGER_PAYMENT_LABEL } from '@/api/types'

type QuickFormValues = {
  amount?: number
  categoryCode?: string
  accountId?: number
  paymentMethod?: LedgerPaymentMethod
  occurredAt?: Dayjs
  description?: string
  merchant?: string
  notes?: string
}

const MAX_TEXT = 500

export default function LedgerQuickEntry() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [form] = Form.useForm<QuickFormValues>()

  const [text, setText] = useState('')
  const [parsing, setParsing] = useState(false)
  const [imageParsing, setImageParsing] = useState(false)
  // 图片识别返回的 OCR 原文；文本解析时为 null（不展示）
  const [ocrText, setOcrText] = useState<string | null>(null)
  const [result, setResult] = useState<LedgerQuickParseResult | null>(null)
  const [saving, setSaving] = useState(false)
  const imageInputRef = useRef<HTMLInputElement>(null)

  const [accounts, setAccounts] = useState<LedgerAccount[]>([])
  const [categories, setCategories] = useState<LedgerCategory[]>([])

  useEffect(() => {
    let cancelled = false
    Promise.all([ledgerApi.listAccounts(), ledgerApi.listCategories()])
      .then(([accs, cats]) => {
        if (cancelled) return
        setAccounts(accs)
        setCategories(cats)
      })
      .catch(() => {
        /* 错误已统一处理 */
      })
    return () => {
      cancelled = true
    }
  }, [])

  // 把解析结果回填成草稿（文本解析与图片识别的 parsed 结构完全一致）
  const applyParsed = async (r: LedgerQuickParseResult) => {
    // 解析可能比类别/账户列表先返回，这里兜底再拉一次，保证预填的下拉值能显示成名称
    let accs = accounts
    let cats = categories
    if (accs.length === 0 || cats.length === 0) {
      const [a, c] = await Promise.all([ledgerApi.listAccounts(), ledgerApi.listCategories()])
      accs = a
      cats = c
      setAccounts(a)
      setCategories(c)
    }
    setResult(r)
    form.resetFields()
    form.setFieldsValue({
      amount: r.amount != null ? Number(r.amount) : undefined,
      categoryCode: cats.some((c) => c.code === r.categoryCode) ? r.categoryCode : undefined,
      accountId: accs.some((a) => a.id === r.accountId) ? r.accountId : accs[0]?.id,
      paymentMethod: (r.paymentMethod || undefined) as LedgerPaymentMethod | undefined,
      occurredAt: r.occurredAt ? dayjs(r.occurredAt) : dayjs(),
      description: r.description || undefined,
      merchant: r.merchant || undefined,
    })
  }

  const onParse = async () => {
    const raw = text.trim()
    if (!raw) {
      message.warning('请先粘贴或输入一句话')
      return
    }
    if (raw.length > MAX_TEXT) {
      message.warning(`最多 ${MAX_TEXT} 字`)
      return
    }
    setParsing(true)
    try {
      const r = await ledgerApi.quickParse(raw)
      setOcrText(null)
      await applyParsed(r)
    } catch {
      /* 错误已统一处理 */
    } finally {
      setParsing(false)
    }
  }

  // 选择支付截图 → 上传识别 → 回填草稿（失败时由拦截器 toast 后端 message，与文本解析一致）
  const onPickImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    // 先清空 input 的值，保证同一张图再次选择也能触发 change
    e.target.value = ''
    if (!file) return
    setImageParsing(true)
    try {
      const r = await ledgerApi.quickParseImage(file)
      setOcrText(r.ocrText || '')
      await applyParsed(r.parsed)
    } catch {
      /* 错误已统一处理 */
    } finally {
      setImageParsing(false)
    }
  }

  const onSave = async () => {
    const v = await form.validateFields()
    const payload: LedgerEntryRequest = {
      accountId: v.accountId as number,
      categoryCode: v.categoryCode as string,
      occurredAt: (v.occurredAt as Dayjs).format('YYYY-MM-DD'),
      amount: Number(v.amount),
      description: v.description?.trim() || undefined,
      notes: v.notes?.trim() || undefined,
      merchant: v.merchant?.trim() || undefined,
      paymentMethod: v.paymentMethod,
      meta: {},
      allowNegative: true,
    }
    setSaving(true)
    try {
      await ledgerApi.createEntry(payload)
      message.success('已记账')
      setText('')
      setResult(null)
      form.resetFields()
    } catch {
      /* 错误已统一处理 */
    } finally {
      setSaving(false)
    }
  }

  const onReset = () => {
    setText('')
    setOcrText(null)
    setResult(null)
    form.resetFields()
  }

  const accountOptions = accounts.map((a) => ({
    value: a.id,
    label: `${a.icon || ''} ${a.name}`,
  }))
  const categoryOptions = categories.map((c) => ({
    value: c.code,
    label: `${c.icon || ''} ${c.name}`,
  }))

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card
        title={<Space><ThunderboltOutlined />粘贴一句话记账</Space>}
        extra={
          <Space wrap>
            <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/ledger')}>
              返回账本
            </Button>
          </Space>
        }
      >
        <Input.TextArea
          rows={4}
          maxLength={MAX_TEXT}
          showCount
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="粘贴或输入一句话，如：昨天中午和同事吃饭花了 86.5 元，微信支付"
        />
        <Space style={{ marginTop: 12 }} wrap>
          <Button
            type="primary"
            icon={<ThunderboltOutlined />}
            loading={parsing}
            onClick={onParse}
          >
            识别
          </Button>
          <Button
            icon={<FileImageOutlined />}
            loading={imageParsing}
            onClick={() => imageInputRef.current?.click()}
          >
            {imageParsing ? '正在识别图片…' : '识别支付截图'}
          </Button>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={onPickImage}
          />
          <Button onClick={onReset}>清空</Button>
          <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
            识别只生成草稿，确认无误后点「保存」才会真正记账
          </span>
        </Space>
      </Card>

      <Card
        title="识别结果预览"
        extra={
          result && (
            <Tag color={result.llm ? 'blue' : 'default'}>{result.llm ? 'AI 解析' : '本地规则解析'}</Tag>
          )
        }
      >
        {(parsing || imageParsing) && !result ? (
          <div style={{ textAlign: 'center', padding: '24px 0' }}>
            <Spin />
            <div style={{ marginTop: 8, color: 'rgba(0,0,0,0.45)' }}>
              {imageParsing ? '正在识别图片…' : '正在识别...'}
            </div>
          </div>
        ) : !result ? (
          <Empty description="先在上方输入一句话并点击「识别」，或直接选择支付截图" />
        ) : (
          <>
            {ocrText !== null && (
              <div style={{ marginBottom: 12, maxWidth: 720 }}>
                <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)', marginBottom: 4 }}>识别文字：</div>
                <div
                  style={{
                    maxHeight: 120,
                    overflow: 'auto',
                    background: '#fafafa',
                    border: '1px solid #f0f0f0',
                    borderRadius: 6,
                    padding: '8px 10px',
                    fontSize: 12,
                    lineHeight: 1.6,
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-all',
                    color: 'rgba(0,0,0,0.65)',
                  }}
                >
                  {ocrText || '（未识别到文字）'}
                </div>
              </div>
            )}
            <Form form={form} layout="vertical" preserve={false} style={{ maxWidth: 720 }}>
            <Row gutter={12}>
              <Col xs={24} sm={8}>
                <Form.Item
                  label="金额"
                  name="amount"
                  rules={[{ required: true, message: '请输入金额' }]}
                >
                  <InputNumber min={0.01} step={1} precision={2} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item
                  label="类别"
                  name="categoryCode"
                  rules={[{ required: true, message: '请选择类别' }]}
                >
                  <Select
                    placeholder="请选择类别"
                    options={categoryOptions}
                    showSearch
                    optionFilterProp="label"
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item
                  label="账户"
                  name="accountId"
                  rules={[{ required: true, message: '请选择账户' }]}
                >
                  <Select placeholder="请选择账户" options={accountOptions} />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={12}>
              <Col xs={24} sm={8}>
                <Form.Item label="支付方式" name="paymentMethod">
                  <Select
                    allowClear
                    placeholder="选填"
                    options={(Object.keys(LEDGER_PAYMENT_LABEL) as LedgerPaymentMethod[]).map((k) => ({
                      value: k,
                      label: LEDGER_PAYMENT_LABEL[k],
                    }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item
                  label="日期"
                  name="occurredAt"
                  rules={[{ required: true, message: '请选择日期' }]}
                >
                  <DatePicker style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item label="商户" name="merchant">
                  <Input placeholder="选填" maxLength={100} />
                </Form.Item>
              </Col>
            </Row>

            <Form.Item label="摘要" name="description">
              <Input placeholder="选填" maxLength={200} />
            </Form.Item>
            <Form.Item label="备注" name="notes">
              <Input.TextArea rows={2} placeholder="选填" />
            </Form.Item>

            <Form.Item>
              <Space>
                <Button
                  type="primary"
                  icon={<CheckOutlined />}
                  loading={saving}
                  onClick={onSave}
                >
                  保存
                </Button>
                <Button onClick={onReset}>取消</Button>
              </Space>
            </Form.Item>
          </Form>
          </>
        )}
      </Card>
    </Space>
  )
}
