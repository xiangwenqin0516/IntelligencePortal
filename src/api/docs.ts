import { http } from './client'
import type {
  ApiResponse,
  DocCard,
  DocCardRevealResponse,
  DocCardRequest,
} from './types'

/**
 * 证件卡包接口封装。
 *
 * 列表只下发掩码号码；明文号码必须显式调 reveal（GET /doc-cards/{id}/reveal）。
 * 错误由 client 拦截器统一 toast。
 */
export const docCardApi = {
  list: () =>
    http.get<ApiResponse<DocCard[]>>('/doc-cards').then((r) => r.data.data),
  create: (data: DocCardRequest) =>
    http.post<ApiResponse<DocCard>>('/doc-cards', data).then((r) => r.data.data),
  /** 修改：number 传 undefined/null 表示不改号码，传 '' 表示清空号码 */
  update: (id: number, data: DocCardRequest) =>
    http.put<ApiResponse<DocCard>>(`/doc-cards/${id}`, data).then((r) => r.data.data),
  /** 查看号码明文 */
  reveal: (id: number) =>
    http
      .get<ApiResponse<DocCardRevealResponse>>(`/doc-cards/${id}/reveal`)
      .then((r) => r.data.data),
  /** 删除成功时 backend 返回 data = null，解包为 null 属正常 */
  remove: (id: number) =>
    http.delete<ApiResponse<void>>(`/doc-cards/${id}`).then((r) => r.data.data),
}
