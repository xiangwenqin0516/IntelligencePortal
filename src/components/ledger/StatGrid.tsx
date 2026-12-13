import type { ReactNode } from 'react'

export interface StatGridItem {
  label: string
  value: ReactNode
  sub?: ReactNode
  /** 数值配色：默认 / 收入绿 / 支出红 */
  tone?: 'default' | 'income' | 'expense'
}

const TONE_COLOR: Record<NonNullable<StatGridItem['tone']>, string> = {
  default: 'rgba(0,0,0,0.88)',
  income: '#389e0d',
  expense: '#cf1322',
}

/**
 * 记账本用的统计数字格。
 *
 * 自建组件，不引 echarts，也不抽走 pages/Vehicle/Detail.tsx 里的实现。
 */
export default function StatGrid({ items }: { items: StatGridItem[] }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${Math.min(items.length, 4)}, minmax(0, 1fr))`,
        gap: 12,
      }}
    >
      {items.map((it, i) => (
        <div
          key={i}
          style={{
            background: '#fafafa',
            borderRadius: 8,
            padding: '12px 14px',
            minWidth: 0,
          }}
        >
          <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>{it.label}</div>
          <div
            style={{
              fontSize: 20,
              fontWeight: 600,
              lineHeight: 1.25,
              marginTop: 4,
              color: TONE_COLOR[it.tone || 'default'],
              wordBreak: 'break-all',
            }}
          >
            {it.value}
          </div>
          {it.sub !== undefined && (
            <div style={{ fontSize: 11, color: 'rgba(0,0,0,0.35)', marginTop: 2 }}>{it.sub}</div>
          )}
        </div>
      ))}
    </div>
  )
}
