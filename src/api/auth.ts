import { http } from './client'
import type { ApiResponse, LoginResult, User } from './types'

export const authApi = {
  register: (data: {
    username: string
    password: string
    email?: string
    displayName?: string
  }) => http.post<ApiResponse<LoginResult>>('/auth/register', data).then((r) => r.data.data),

  login: (username: string, password: string) =>
    http.post<ApiResponse<LoginResult>>('/auth/login', { username, password }).then((r) => r.data.data),

  me: () => http.get<ApiResponse<User>>('/auth/me').then((r) => r.data.data),

  /** 修改自己的昵称与用户名（用户名全局唯一 + 30 天冷却） */
  updateProfile: (data: { username?: string; displayName?: string }) =>
    http.put<ApiResponse<User>>('/auth/profile', data).then((r) => r.data.data),

  changePassword: (oldPassword: string, newPassword: string) =>
    http.post<ApiResponse<void>>('/auth/change-password', { oldPassword, newPassword }).then((r) => r.data.data),
}
