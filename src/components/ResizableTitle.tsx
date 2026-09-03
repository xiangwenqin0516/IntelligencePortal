import { useState, useRef, useCallback, type CSSProperties, type ReactNode } from 'react'

interface ResizableTitleProps {
  /** 当前列宽 */
  width?: number
  /** 最小列宽（防止拖到看不见） */
  minWidth?: number
  /** 列宽变化回调 */
  onResize?: (width: number) => void
  children: ReactNode
}

/**
 * 表格列头包装组件：在 AntD Table 的 column.title 上使用，
 * 让列头右侧出现可拖拽的手柄。
 *
 * 用法：
 *   {
 *     title: <ResizableTitle width={widths.col1} onResize={w => updateWidth('col1', w)}>列名</ResizableTitle>,
 *     width: widths.col1,
 *   }
 */
export function ResizableTitle({ width, minWidth = 60, onResize, children }: ResizableTitleProps) {
  const [active, setActive] = useState(false)
  const [hovered, setHovered] = useState(false)
  const startX = useRef(0)
  const startWidth = useRef(0)

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    // 阻止冒泡到 AntD 默认的列排序点击
    e.stopPropagation()
    e.preventDefault()
    setActive(true)
    startX.current = e.clientX
    startWidth.current = width ?? 100

    const onMove = (e: MouseEvent) => {
      const dx = e.clientX - startX.current
      const newWidth = Math.max(minWidth, startWidth.current + dx)
      onResize?.(newWidth)
    }

    const onUp = () => {
      setActive(false)
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }

    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }, [width, minWidth, onResize])

  const wrapperStyle: CSSProperties = {
    position: 'relative',
    userSelect: active ? 'none' : 'auto',
    width: '100%',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
  }

  const handleStyle: CSSProperties = {
    position: 'absolute',
    top: 0,
    right: -4,
    bottom: 0,
    width: 8,
    cursor: 'col-resize',
    zIndex: 1,
    background: hovered || active ? 'rgba(22, 119, 255, 0.15)' : 'transparent',
    transition: active ? 'none' : 'background 0.15s',
  }

  return (
    <div
      style={wrapperStyle}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {children}
      <div style={handleStyle} onMouseDown={onMouseDown} />
    </div>
  )
}
