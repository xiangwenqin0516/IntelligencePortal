/**
 * URL 安全工具：只允许 http/https 协议的绝对 URL 作为可点击链接。
 * 其它协议（javascript:、data:、vbscript:、file: 等）或无法解析的字符串返回 null，
 * 调用方应降级为纯文本渲染。
 */
export function safeHttpUrl(value?: string | null): string | null {
  if (!value) return null
  const trimmed = value.trim()
  if (!trimmed) return null
  try {
    const u = new URL(trimmed)
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      return u.href
    }
  } catch {
    // 不是合法的绝对 URL（例如 example.com 或 javascript:alert(1) 去掉协议后的残片）
  }
  return null
}
