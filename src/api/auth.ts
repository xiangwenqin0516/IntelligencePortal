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

  changePassword: (oldPassword: string, newPassword: string) =>
    http.post<ApiResponse<void>>('/auth/change-password', { oldPassword, newPassword }).then((r) => r.data.data),
}
