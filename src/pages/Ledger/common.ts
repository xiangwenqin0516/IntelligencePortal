import dayjs from 'dayjs'
import {
  LEDGER_ACCOUNT_TYPE_LABEL,
  LEDGER_PAYMENT_LABEL,
  LEDGER_PERIOD_LABEL,
  type LedgerAccountType,
  type LedgerBudgetPeriod,
  type LedgerPaymentMethod,
} from '@/api/types'

/** 金额显示：1234.5 -> "1,234.50" */
export function money(n?: number | null): string {
  const v = Number(n ?? 0)
  if (Number.isNaN(v)) return '0.00'
  return v.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** 带符号的金额（支出为负） */
export function signedMoney(n?: number | null): string {
  const v = Number(n ?? 0)
  const sign = v > 0 ? '+' : v < 0 ? '-' : ''
  return sign + money(Math.abs(v))
}

export function accountTypeLabel(t?: string): string {
  return LEDGER_ACCOUNT_TYPE_LABEL[t as LedgerAccountType] || '其他'
}

export function paymentLabel(m?: string): string {
  if (!m) return ''
  return LEDGER_PAYMENT_LABEL[m as LedgerPaymentMethod] || '其他'
}

export function periodLabel(p?: string): string {
  return LEDGER_PERIOD_LABEL[p as LedgerBudgetPeriod] || p || ''
}

/** 当月起止，month 形如 '2026-12' */
export function monthRange(month?: string): { from: string; to: string; label: string } {
  const d = month ? dayjs(month, 'YYYY-MM') : dayjs()
  const start = d.startOf('month')
  const end = d.endOf('month')
  return { from: start.format('YYYY-MM-DD'), to: end.format('YYYY-MM-DD'), label: d.format('YYYY年M月') }
}

/** 上/下一个月的 'YYYY-MM' */
export function shiftMonth(month: string, delta: number): string {
  return dayjs(month, 'YYYY-MM').add(delta, 'month').format('YYYY-MM')
}

/** 今天的 'YYYY-MM-DD' */
export function todayStr(): string {
  return dayjs().format('YYYY-MM-DD')
}

/** 流水展示：转账显示「A → B」，其它显示类别名 */
export function entryTitle(e: {
  type: string
  accountName?: string
  transferAccountName?: string | null
  categoryName?: string
  categoryCode?: string
}): string {
  if (e.type === 'TRANSFER') {
    return `${e.accountName || '?'} → ${e.transferAccountName || '?'}`
  }
  return e.categoryName || e.categoryCode || ''
}

/** 金额颜色 */
export function amountColor(type: string): string {
  if (type === 'EXPENSE') return '#cf1322'
  if (type === 'INCOME') return '#389e0d'
  return '#1677ff'
}
