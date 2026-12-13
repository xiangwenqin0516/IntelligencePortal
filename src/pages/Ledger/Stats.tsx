import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button, Card, Col, DatePicker, Row, Space } from 'antd'
import { AccountBookOutlined, ReloadOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { useNavigate } from 'react-router-dom'
import { ledgerApi } from '@/api/ledger'
import type { LedgerBudget, LedgerStats } from '@/api/types'
import MiniBarChart from '@/components/ledger/MiniBarChart'
import MiniColumnChart from '@/components/ledger/MiniColumnChart'
import StatGrid from '@/components/ledger/StatGrid'
import { money, monthRange, shiftMonth } from './common'

export default function LedgerStats() {
  const navigate = useNavigate()
  const [month, setMonth] = useState(dayjs().format('YYYY-MM'))
  const [loading, setLoading] = useState(false)
  const [monthStats, setMonthStats] = useState<LedgerStats | null>(null)
  const [trendStats, setTrendStats] = useState<LedgerStats | null>(null)
  const [budgets, setBudgets] = useState<LedgerBudget[]>([])

  const range = useMemo(() => monthRange(month), [month])
  // 近 6 个月的起点，用于拉月度趋势
  const trendFrom = useMemo(
    () => dayjs(month, 'YYYY-MM').subtract(5, 'month').startOf('month').format('YYYY-MM-DD'),
    [month],
  )

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [m, t, b] = await Promise.all([
        ledgerApi.stats({ from: range.from, to: range.to }),
        ledgerApi.stats({ from: trendFrom, to: range.to }),
        ledgerApi.listBudgets(month),
      ])
      setMonthStats(m)
      setTrendStats(t)
      setBudgets(b)
    } catch {
      /* 错误已统一处理 */
    } finally {
      setLoading(false)
    }
  }, [range.from, range.to, trendFrom, month])

  useEffect(() => { load() }, [load])

  const expenseCats = useMemo(
    () => (monthStats?.byCategory || []).filter((c) => c.kind !== 'INCOME'),
    [monthStats],
  )
  const incomeCats = useMemo(
    () => (monthStats?.byCategory || []).filter((c) => c.kind === 'INCOME'),
    [monthStats],
  )

  const trendItems = useMemo(() => {
    const list = trendStats?.monthlyTrend || []
    const max = Math.max(1, ...list.map((m) => Math.max(Number(m.income || 0), Number(m.expense || 0))))
    return list.map((m) => ({
      key: m.month,
      label: String(m.month).replace(/^\d{4}-/, ''),
      height: Math.round((Math.max(Number(m.income || 0), Number(m.expense || 0)) / max) * 100),
      tip: `${m.month} 收入 ¥${money(m.income)} / 支出 ¥${money(m.expense)}`,
    }))
  }, [trendStats])

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card
        title={<Space><AccountBookOutlined />记账统计</Space>}
        extra={
          <Space>
            <DatePicker
              picker="month"
              allowClear={false}
              style={{ width: 150 }}
              value={dayjs(month, 'YYYY-MM')}
              onChange={(d: Dayjs | null) => d && setMonth(d.format('YYYY-MM'))}
            />
            <Button onClick={() => setMonth(shiftMonth(month, -1))}>上月</Button>
            <Button onClick={() => setMonth(shiftMonth(month, 1))}>下月</Button>
            <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>刷新</Button>
            <Button onClick={() => navigate('/ledger')}>返回账本</Button>
          </Space>
        }
      >
        <StatGrid
          items={[
            { label: '本月支出', value: `¥ ${money(monthStats?.totalExpense)}`, tone: 'expense' },
            { label: '本月收入', value: `¥ ${money(monthStats?.totalIncome)}`, tone: 'income' },
            { label: '结余', value: `¥ ${money(monthStats?.balance)}` },
            {
              label: '日均支出',
              value: `¥ ${money(monthStats?.avgExpensePerDay)}`,
              sub: `共 ${monthStats?.count || 0} 笔`,
            },
          ]}
        />
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title="支出分类" size="small">
            <MiniBarChart
              items={expenseCats.map((c) => ({
                key: c.code,
                label: c.name,
                icon: c.icon,
                value: Number(c.amount || 0),
                percent: Number(c.percent || 0),
                valueText: `¥ ${money(c.amount)}`,
                color: '#cf1322',
              }))}
              emptyText="本月没有支出"
            />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="收入分类" size="small">
            <MiniBarChart
              items={incomeCats.map((c) => ({
                key: c.code,
                label: c.name,
                icon: c.icon,
                value: Number(c.amount || 0),
                percent: Number(c.percent || 0),
                valueText: `¥ ${money(c.amount)}`,
                color: '#389e0d',
              }))}
              emptyText="本月没有收入"
            />
          </Card>
        </Col>
      </Row>

      <Card title="月度趋势（近 6 个月）" size="small">
        <MiniColumnChart items={trendItems} emptyText="还没有趋势数据" />
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title="支付方式分布" size="small">
            <MiniBarChart
              items={(monthStats?.byPaymentMethod || []).map((p) => ({
                key: p.method,
                label: p.label,
                value: Number(p.amount || 0),
                percent: Number(p.percent || 0),
                valueText: `¥ ${money(p.amount)}`,
                color: '#1677ff',
              }))}
              emptyText="本月没有记账"
            />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card
            title="本月预算"
            size="small"
            extra={<Button type="link" onClick={() => navigate('/ledger/budgets')}>管理预算 ›</Button>}
          >
            {budgets.length === 0 ? (
              <div style={{ padding: '24px 0', textAlign: 'center', color: 'rgba(0,0,0,0.35)' }}>
                还没有预算
              </div>
            ) : (
              budgets.map((b) => {
                const pct = Math.min(100, Number(b.usagePercent || 0))
                const color = b.status === 'OVER' ? '#cf1322' : b.status === 'WARNING' ? '#fa8c16' : '#1677ff'
                return (
                  <div key={b.id} style={{ padding: '8px 0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <span>
                        {b.scope === 'CATEGORY'
                          ? `${b.categoryIcon || ''} ${b.categoryName || b.categoryCode}`
                          : '总预算'}
                      </span>
                      <span style={{ color, fontWeight: 600 }}>
                        {b.status === 'OVER' ? '超支' : b.status === 'WARNING' ? '接近上限' : '正常'}
                      </span>
                    </div>
                    <div style={{ height: 6, borderRadius: 999, background: '#f0f2f5', marginTop: 6 }}>
                      <div style={{ height: '100%', width: `${pct}%`, borderRadius: 999, background: color }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'rgba(0,0,0,0.45)', marginTop: 4 }}>
                      <span>已用 ¥ {money(b.used)}</span>
                      <span>预算 ¥ {money(b.amount)} · 剩余 {b.daysLeft} 天</span>
                    </div>
                  </div>
                )
              })
            )}
          </Card>
        </Col>
      </Row>

      <Card title="账户收支" size="small">
        <Row gutter={[16, 16]}>
          {(monthStats?.byAccount || []).map((a) => (
            <Col key={a.accountId} xs={12} md={8} lg={6}>
              <div style={{ background: '#fafafa', borderRadius: 8, padding: '10px 12px' }}>
                <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
                  {a.icon || ''} {a.name}
                </div>
                <div style={{ fontSize: 15, fontWeight: 600, margin: '4px 0' }}>
                  ¥ {money(a.balance)}
                </div>
                <div style={{ fontSize: 11, color: '#cf1322' }}>支出 ¥ {money(a.expense)}</div>
                <div style={{ fontSize: 11, color: '#389e0d' }}>收入 ¥ {money(a.income)}</div>
              </div>
            </Col>
          ))}
        </Row>
        {!monthStats?.byAccount?.length && (
          <div style={{ padding: '16px 0', textAlign: 'center', color: 'rgba(0,0,0,0.35)' }}>
            暂无账户数据
          </div>
        )}
      </Card>
    </Space>
  )
}
