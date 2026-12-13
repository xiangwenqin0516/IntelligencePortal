export interface MiniColumnItem {
  key: string
  label: string
  /** 柱子高度百分比 0-100 */
  height: number
  /** 柱子下方 tooltip 文本 */
  tip?: string
  color?: string
}

/**
 * 记账本用的迷你柱状图（月度趋势）。
 *
 * 单序列，高度由外部按最大值归一化。自建，不引 echarts。
 */
export default function MiniColumnChart({
  items,
  height = 160,
  emptyText = '暂无数据',
}: {
  items: MiniColumnItem[]
  height?: number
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
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: 8,
          height,
          borderBottom: '1px solid #e5e6eb',
          paddingBottom: 4,
        }}
      >
        {items.map((it) => (
          <div
            key={it.key}
            title={it.tip}
            style={{
              flex: 1,
              minWidth: 0,
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-end',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                width: '58%',
                minHeight: 3,
                height: `${Math.max(3, Math.min(100, it.height))}%`,
                background: it.color || 'linear-gradient(180deg, #69b1ff 0%, #1677ff 100%)',
                borderRadius: '4px 4px 0 0',
              }}
            />
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        {items.map((it) => (
          <div
            key={it.key}
            style={{
              flex: 1,
              minWidth: 0,
              textAlign: 'center',
              fontSize: 11,
              color: 'rgba(0,0,0,0.35)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {it.label}
          </div>
        ))}
      </div>
    </div>
  )
}
