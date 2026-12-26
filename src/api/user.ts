import { http } from './client'
import type { ApiResponse, User } from './types'

export interface PageResult<T> {
  content: T[]
  totalElements: number
  totalPages: number
  number: number  // 当前页
  size: number
}

export const userApi = {
  list: (page = 0, size = 20) =>
    http.get<ApiResponse<PageResult<User>>>('/users', { params: { page, size } }).then((r) => r.data.data),

  get: (id: number) => http.get<ApiResponse<User>>(`/users/${id}`).then((r) => r.data.data),

  create: (data: {
    username: string
    password: string
    email?: string
    displayName?: string
    role: 'ADMIN' | 'USER'
    status?: number
  }) => http.post<ApiResponse<User>>('/users', data).then((r) => r.data.data),

  update: (id: number, data: Partial<{ username: string; email: string; displayName: string; role: 'ADMIN' | 'USER'; status: number }>) =>
    http.put<ApiResponse<User>>(`/users/${id}`, data).then((r) => r.data.data),

  delete: (id: number) => http.delete<ApiResponse<void>>(`/users/${id}`).then((r) => r.data.data),

  unlock: (id: number) => http.post<ApiResponse<User>>(`/users/${id}/unlock`).then((r) => r.data.data),

  resetPassword: (id: number, newPassword: string) =>
    http
      .post<ApiResponse<void>>(`/users/${id}/reset-password`, { newPassword })
      .then((r) => r.data.data),
}
