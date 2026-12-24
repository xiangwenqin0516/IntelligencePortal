import { useState, type ReactNode } from 'react'
import { Input, Button, Space } from 'antd'
// antd types 缺失，InputProps 用 any 兜底
type InputProps = any
import { CopyOutlined } from '@ant-design/icons'
import { message } from 'antd'
import { autoClearSupported, copyWithAutoClear } from '@/utils/clipboard'

interface PasswordFieldProps extends Omit<InputProps, 'value' | 'onChange'> {
  value?: string
  onChange?: (value: string) => void
  /** 是否显示复制按钮 */
  copyable?: boolean
  /** 输入框右侧附加的按钮/元素（如「生成强密码」），放在 Space.Compact 内与输入框并排 */
  addonAfter?: ReactNode
}

/**
 * 密码输入/显示组件：支持明文/脱敏切换、复制、强度提示。
 * v1 简化：只做显示/隐藏切换。
 */
export default function PasswordField({
  value,
  onChange,
  copyable = true,
  addonAfter,
  ...rest
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)

  return (
    <Space.Compact style={{ width: '100%' }}>
      <Input.Password
        {...rest}
        value={value ?? ''}
        onChange={(e: any) => onChange?.(e.target.value)}
        visibilityToggle={{
          visible,
          onVisibleChange: setVisible,
        }}
        placeholder={rest.placeholder ?? '请输入密码'}
        autoComplete="new-password"
      />
      {copyable && value && (
        <Button
          icon={<CopyOutlined />}
          onClick={async () => {
            const ok = await copyWithAutoClear(value)
            if (ok) {
              message.success(
                autoClearSupported() ? '已复制到剪贴板，30 秒后自动清空' : '已复制到剪贴板'
              )
            } else message.error('复制失败')
          }}
        />
      )}
      {addonAfter}
    </Space.Compact>
  )
}
