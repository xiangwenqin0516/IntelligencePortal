import type { PlanStatus } from '@/api/types'

/** 到期剩余天数文案：负数=已过期，0=今天 */
export function daysLeftText(daysLeft?: number | null): string {
  if (daysLeft === undefined || daysLeft === null) return '—'
  const d = Number(daysLeft)
  if (Number.isNaN(d)) return '—'
  if (d < 0) return `已过期 ${-d} 天`
  if (d === 0) return '今天'
  return `还有 ${d} 天`
}

/** 剩余公里文案：负数=已超过 */
export function kmLeftText(kmLeft?: number | null): string {
  if (kmLeft === undefined || kmLeft === null) return '—'
  const k = Number(kmLeft)
  if (Number.isNaN(k)) return '—'
  if (k < 0) return `已超 ${-k} km`
  return `还剩 ${k} km`
}

/** 状态文字颜色：OVERDUE 红 / SOON 橙 / OK 默认 */
export function planStatusColor(status?: PlanStatus | string): string {
  if (status === 'OVERDUE') return '#cf1322'
  if (status === 'SOON') return '#fa8c16'
  return 'rgba(0,0,0,0.65)'
}
