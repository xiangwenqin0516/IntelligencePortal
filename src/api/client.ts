import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { message } from 'antd'
import type { ApiResponse } from './types'
import { encodeVaultKey, getVaultKey } from '@/utils/vaultKey'

// 允许单个请求跳过全局错误 toast —— 页面想自己展示更完整的错误信息时用
declare module 'axios' {
  export interface AxiosRequestConfig {
    skipErrorToast?: boolean
  }
}

// 用相对路径 /api：dev 时 vite proxy 转发，prod 时 nginx 转发，配置/部署都不需要改 baseURL
const baseURL = import.meta.env.VITE_API_BASE_URL || '/api'

export const http = axios.create({
  baseURL,
  timeout: 15000,
})

// JWT 注入
http.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem('token')
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`
  }
  // 保管箱自定义密钥：只在保管箱接口上带，且用户已在本机保存密钥时才带。
  // 显式设置的同名 header 优先（用于「停用密钥」这类需要指定旧密钥的请求）。
  if (config.headers && !config.headers['X-Vault-Key'] && isVaultPath(config.url)) {
    const vaultKey = getVaultKey()
    if (vaultKey) config.headers['X-Vault-Key'] = encodeVaultKey(vaultKey)
  }
  return config
})

/** 是否保管箱接口：只有保管箱接口才允许带上自定义密钥。 */
function isVaultPath(url?: string): boolean {
  return typeof url === 'string' && url.indexOf('/vault/') !== -1
}

// 统一错误处理 + 数据解包
http.interceptors.response.use(
  (response) => {
    const body = response.data as ApiResponse<unknown>
    if (body && typeof body === 'object' && 'code' in body) {
      if (body.code === 0) return response
      // 业务错误
      if (!response.config.skipErrorToast) {
        message.error(body.message || '操作失败')
      }
      // 把业务码带在错误对象上，调用方可以据此做分支（如保管箱密钥不正确 1104）
      const bizError = new Error(body.message || '操作失败') as Error & { code?: number }
      bizError.code = body.code
      return Promise.reject(bizError)
    }
    return response
  },
  (error: AxiosError<ApiResponse<unknown>>) => {
    const status = error.response?.status
    const msg = error.response?.data?.message || error.message || '网络错误'
    if (status === 401) {
      // token 失效：清掉所有 auth 相关 key（axios 用的 + zustand 持久化的）
      localStorage.removeItem('token')
      localStorage.removeItem('intelligence-auth')
      if (!window.location.pathname.startsWith('/login')) {
        // 用 replace 避免在 history 里留下死循环的中间页
        window.location.replace('/login')
      }
    } else if (status === 403) {
      message.error('没有权限')
    } else if (status && status >= 500) {
      message.error('服务端错误，请稍后再试')
    } else {
      message.error(msg)
    }
    return Promise.reject(error)
  },
)
