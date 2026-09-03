import { http } from './client'
import type { ApiResponse, UserGroup } from './types'

export const groupApi = {
  list: () => http.get<ApiResponse<UserGroup[]>>('/groups').then((r) => r.data.data),

  get: (id: number) => http.get<ApiResponse<UserGroup>>(`/groups/${id}`).then((r) => r.data.data),

  create: (data: { name: string; description?: string }) =>
    http.post<ApiResponse<UserGroup>>('/groups', data).then((r) => r.data.data),

  update: (id: number, data: Partial<{ name: string; description: string }>) =>
    http.put<ApiResponse<UserGroup>>(`/groups/${id}`, data).then((r) => r.data.data),

  delete: (id: number) => http.delete<ApiResponse<void>>(`/groups/${id}`).then((r) => r.data.data),

  addMember: (groupId: number, userId: number) =>
    http.post<ApiResponse<UserGroup>>(`/groups/${groupId}/members`, { userId }).then((r) => r.data.data),

  removeMember: (groupId: number, userId: number) =>
    http.delete<ApiResponse<UserGroup>>(`/groups/${groupId}/members/${userId}`).then((r) => r.data.data),
}
