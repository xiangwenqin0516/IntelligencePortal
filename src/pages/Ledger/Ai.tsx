import { useState } from 'react'
import {
  Alert, App, Button, Card, DatePicker, Empty, Input, Radio, Space, Spin, Tag,
} from 'antd'
import { FileTextOutlined, RobotOutlined, SendOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { ledgerApi } from '@/api/ledger'
import type { LedgerAskResult, LedgerReport, LedgerReportPeriod } from '@/api/types'
import StatGrid from '@/components/ledger/StatGrid'
import MiniBarChart from '@/components/ledger/MiniBarChart'
import { money } from './common'

/** 示例问题：只点击填入输入框，不自动提交 */
const SAMPLE_QUESTIONS = [
  '上个月餐饮花了多少',
  '本月支出多少',
  '今年一共花了多少',
  '上周支出多少',
]

/** 尽量取后端 message：业务错误在 Error.message，HTTP 错误在 response.data.message */
function errorMessage(e: unknown, fallback: string): string {
  if (e && typeof e === 'object') {
    const data = (e as { response?: { data?: { message?: string } } }).response?.data
    if (data?.message) return data.message
  }
  if (e instanceof Error && e.message) return e.message
  return fallback
}

export default function LedgerAi() {
  const { message } = App.useApp()

  // ---------- AI 问账 ----------
  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState(false)
  const [askResult, setAskResult] = useState<LedgerAskResult | null>(null)
  const [askError, setAskError] = useState('')

  // ---------- 周报 / 月报 ----------
  const [period, setPeriod] = useState<LedgerReportPeriod>('weekly')
  const [reportDate, setReportDate] = useState<Dayjs | null>(dayjs())
  const [reportLoading, setReportLoading] = useState(false)
  const [report, setReport] = useState<LedgerReport | null>(null)
  const [reportError, setReportError] = useState('')

  const onAsk = async () => {
    const q = question.trim()
    if (!q) {
      message.warning('请先输入问题')
      return
    }
    setAsking(true)
    setAskError('')
    setAskResult(null)
    try {
      const r = await ledgerApi.ask(q)
      setAskResult(r)
    } catch (e) {
      setAskError(errorMessage(e, '提问失败，请稍后重试'))
    } finally {
      setAsking(false)
    }
  }

  const onClearAsk = () => {
    setQuestion('')
    setAskResult(null)
    setAskError('')
  }

  const onReport = async () => {
    setReportLoading(true)
    setReportError('')
    try {
      const r = await ledgerApi.report(
        period,
        reportDate ? reportDate.format('YYYY-MM-DD') : undefined,
      )
      setReport(r)
    } catch (e) {
      setReport(null)
      setReportError(errorMessage(e, '生成报告失败，请稍后重试'))
    } finally {
      setReportLoading(false)
    }
  }

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card title={<Space><RobotOutlined />AI 问账</Space>}>
        <Input.TextArea
          rows={3}
          maxLength={200}
          showCount
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="用一句话问我你的账本，如：上个月餐饮花了多少"
        />
        <Space wrap size={8} style={{ marginTop: 8 }}>
          <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>试试：</span>
          {SAMPLE_QUESTIONS.map((q) => (
            <Button key={q} size="small" onClick={() => setQuestion(q)}>
              {q}
            </Button>
          ))}
        </Space>
        <div style={{ marginTop: 12 }}>
          <Space wrap>
            <Button type="primary" icon={<SendOutlined />} loading={asking} onClick={onAsk}>
              提问
            </Button>
            <Button onClick={onClearAsk} disabled={asking}>清空</Button>
            <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
              回答由 AI 根据你的流水生成，仅供参考
            </span>
          </Space>
        </div>

        {askError && (
          <Alert type="error" showIcon message={askError} style={{ marginTop: 12 }} />
        )}

        {asking ? (
          <div style={{ textAlign: 'center', padding: '24px 0' }}>
            <Spin />
            <div style={{ marginTop: 8, color: 'rgba(0,0,0,0.45)' }}>正在思考…</div>
          </div>
        ) : askResult && (
          <div style={{ marginTop: 16, background: '#fafafa', borderRadius: 8, padding: 14 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                flexWrap: 'wrap',
                marginBottom: 8,
              }}
            >
              <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
                问题：{askResult.question || question}
              </span>
              {(askResult.from || askResult.to) && (
                <Tag style={{ margin: 0 }}>
                  {askResult.from || '—'} ~ {askResult.to || '—'}
                </Tag>
              )}
            </div>
            <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.8, marginBottom: 12 }}>
              {askResult.answer || '（没有返回回答内容）'}
            </div>
            <StatGrid
              items={[
                { label: '支出', value: `¥ ${money(askResult.totalExpense)}`, tone: 'expense' },
                { label: '收入', value: `¥ ${money(askResult.totalIncome)}`, tone: 'income' },
                { label: '结余', value: `¥ ${money(askResult.balance)}` },
                {
                  label: '笔数',
                  value: askResult.count ?? 0,
                  sub: askResult.count === 0 ? '区间内没有流水' : undefined,
                },
              ]}
            />
          </div>
        )}
      </Card>

      <Card
        title={<Space><FileTextOutlined />周报 / 月报</Space>}
        extra={
          <Space wrap>
            <Radio.Group
              value={period}
              optionType="button"
              buttonStyle="solid"
              onChange={(e) => setPeriod(e.target.value as LedgerReportPeriod)}
            >
              <Radio.Button value="weekly">周报</Radio.Button>
              <Radio.Button value="monthly">月报</Radio.Button>
            </Radio.Group>
            <DatePicker
              value={reportDate}
              onChange={(d: Dayjs | null) => setReportDate(d)}
              allowClear
              placeholder="默认今天"
            />
            <Button
              type="primary"
              icon={<FileTextOutlined />}
              loading={reportLoading}
              onClick={onReport}
            >
              生成报告
            </Button>
          </Space>
        }
      >
        {reportError && (
          <Alert type="error" showIcon message={reportError} style={{ marginBottom: 12 }} />
        )}

        {reportLoading ? (
          <div style={{ textAlign: 'center', padding: '24px 0' }}>
            <Spin />
            <div style={{ marginTop: 8, color: 'rgba(0,0,0,0.45)' }}>正在生成报告…</div>
          </div>
        ) : !report ? (
          <Empty description="选择周期与日期后点击「生成报告」" />
        ) : (
          <Space direction="vertical" size={16} style={{ width: '100%' }}>
            <Space wrap size={8}>
              <b style={{ fontSize: 16 }}>{report.title}</b>
              <Tag style={{ margin: 0 }}>{report.period === 'monthly' ? '月报' : '周报'}</Tag>
              <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
                {report.from} ~ {report.to}
              </span>
              {report.generatedAt && (
                <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.35)' }}>
                  生成于 {report.generatedAt}
                </span>
              )}
            </Space>

            <StatGrid
              items={[
                { label: '收入', value: `¥ ${money(report.totalIncome)}`, tone: 'income' },
                { label: '支出', value: `¥ ${money(report.totalExpense)}`, tone: 'expense' },
                { label: '结余', value: `¥ ${money(report.balance)}` },
                {
                  label: '日均支出',
                  value: `¥ ${money(report.avgExpensePerDay)}`,
                  sub: `共 ${report.count ?? 0} 笔`,
                },
              ]}
            />

            <Card size="small" title="支出 Top5 类别">
              <MiniBarChart
                items={(report.topCategories || []).slice(0, 5).map((c) => ({
                  key: c.code || c.name,
                  label: c.name,
                  icon: c.icon || undefined,
                  value: Number(c.amount || 0),
                  percent: Number(c.percent || 0),
                  valueText: `¥ ${money(c.amount)} · ${Number(c.percent || 0).toFixed(1)}% · ${c.count ?? 0} 笔`,
                  color: '#cf1322',
                }))}
                emptyText="期间内没有支出"
              />
            </Card>

            {report.narrative && (
              <Card size="small" title="小结">
                <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.8 }}>{report.narrative}</div>
              </Card>
            )}
          </Space>
        )}
      </Card>
    </Space>
  )
}
