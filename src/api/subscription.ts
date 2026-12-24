import { http } from './client'
import type { ApiResponse, Subscription, SubscriptionRequest } from './types'

/**
 * 订阅与会员接口封装（对应后端 subscription 模块）。
 *
 * 错误由 client 拦截器统一 toast。
 */
export const subscriptionApi = {
  list: () =>
    http.get<ApiResponse<Subscription[]>>('/subscriptions').then((r) => r.data.data),
  create: (data: SubscriptionRequest) =>
    http.post<ApiResponse<Subscription>>('/subscriptions', data).then((r) => r.data.data),
  update: (id: number, data: SubscriptionRequest) =>
    http.put<ApiResponse<Subscription>>(`/subscriptions/${id}`, data).then((r) => r.data.data),
  /** 标记已续费：下次续费日向后推进一期（一次性订阅会被后端拒绝） */
  renew: (id: number) =>
    http.post<ApiResponse<Subscription>>(`/subscriptions/${id}/renew`).then((r) => r.data.data),
  /** 删除成功时 backend 返回 data = null，解包为 null 属正常 */
  remove: (id: number) =>
    http.delete<ApiResponse<void>>(`/subscriptions/${id}`).then((r) => r.data.data),
}
