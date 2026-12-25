import { http } from './client'
import type { ApiResponse, VaultApp, VaultItem } from './types'

export const vaultApi = {
  // apps
  listApps: () => http.get<ApiResponse<VaultApp[]>>('/vault/apps').then((r) => r.data.data),
  createApp: (data: { name: string; description?: string; icon?: string }) =>
    http.post<ApiResponse<VaultApp>>('/vault/apps', data).then((r) => r.data.data),
  updateApp: (id: number, data: Partial<{ name: string; description: string; icon: string }>) =>
    http.put<ApiResponse<VaultApp>>(`/vault/apps/${id}`, data).then((r) => r.data.data),
  deleteApp: (id: number) => http.delete<ApiResponse<void>>(`/vault/apps/${id}`).then((r) => r.data.data),

  // items
  listItems: (params?: { appId?: number; keyword?: string; reveal?: boolean }) =>
    http.get<ApiResponse<VaultItem[]>>('/vault/items', { params }).then((r) => r.data.data),
  getItem: (id: number, reveal = false) =>
    http.get<ApiResponse<VaultItem>>(`/vault/items/${id}`, { params: { reveal } }).then((r) => r.data.data),
  revealItem: (id: number) =>
    http.get<ApiResponse<{ password: string }>>(`/vault/items/${id}/reveal`).then((r) => r.data.data),
  /** 当前 TOTP 验证码（仅配置了 TOTP 的条目可用） */
  getTotp: (id: number) =>
    http
      .get<ApiResponse<import('./types').VaultTotp>>(`/vault/items/${id}/totp`)
      .then((r) => r.data.data),
  createItem: (data: {
    appId: number
    username: string
    password: string
    url?: string
    notes?: string
    /** TOTP 密钥：Base32 或整条 otpauth:// 链接 */
    totpSecret?: string
  }) => http.post<ApiResponse<VaultItem>>('/vault/items', data).then((r) => r.data.data),
  updateItem: (
    id: number,
    data: Partial<{
      appId: number
      username: string
      password: string
      url: string
      notes: string
      /** null = 不改；空字符串 = 清除两步验证；其余按 Base32 / otpauth 链接规范化 */
      totpSecret: string
    }>,
  ) => http.put<ApiResponse<VaultItem>>(`/vault/items/${id}`, data).then((r) => r.data.data),
  deleteItem: (id: number) => http.delete<ApiResponse<void>>(`/vault/items/${id}`).then((r) => r.data.data),

  // P8: 粘贴导入（用户从手机备忘录、邮件等复制内容后粘贴到文本框）
  // skipErrorToast：失败原因（尤其是模型报错原文）由页面用 Alert 完整展示
  // useLlm：显式开关，默认 false 走本地正则；只有 true 且服务端启用 LLM 才调用模型
  parseTextImport: (text: string, source: string | undefined, useLlm: boolean) =>
    http
      .post<ApiResponse<import('./types').ImportUploadResponse>>(
        '/vault/import/text',
        {
          text,
          source,
          useLlm,
        },
        { skipErrorToast: true }
      )
      .then((r) => r.data.data),

  commitImport: (items: import('./types').ImportCommitRequest['items']) =>
    http
      .post<ApiResponse<import('./types').ImportCommitResponse>>('/vault/import/commit', { items })
      .then((r) => r.data.data),
}
