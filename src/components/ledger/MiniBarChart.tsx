export interface MiniBarItem {
  key: string
  label: React.ReactNode
  value: number
  /** 0-100 */
  percent: number
  icon?: React.ReactNode
  /** 右侧显示的文本，默认用 value */
  valueText?: string
  color?: string
}

const DEFAULT_COLOR = '#1677ff'

/**
 * 记账本用的横向条形图（分类占比 / 支付方式分布）。
 *
 * 自建，不引 echarts。
 */
export default function MiniBarChart({
  items,
  emptyText = '暂无数据',
}: {
  items: MiniBarItem[]
  emptyText?: string
}) {
  if (!items.length) {
    return (
      <div style={{ padding: '24px 0', textAlign: 'center', color: 'rgba(0,0,0,0.35)' }}>
        {emptyText}
      </div>
    )
  }

  return (
    <div>
      {items.map((it, i) => (
        <div key={it.key} style={{ padding: '8px 0', borderBottom: i === items.length - 1 ? 'none' : '1px solid #f0f1f3' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              fontSize: 13,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
              {it.icon && <span style={{ fontSize: 15 }}>{it.icon}</span>}
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {it.label}
              </span>
            </span>
            <span style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
              {it.valueText ?? it.value}
            </span>
          </div>
          <div
            style={{
              height: 6,
              borderRadius: 999,
              background: '#f0f2f5',
              overflow: 'hidden',
              marginTop: 6,
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${Math.max(0, Math.min(100, it.percent))}%`,
                borderRadius: 999,
                background: it.color || DEFAULT_COLOR,
                transition: 'width .3s',
              }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
