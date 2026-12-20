import { http } from './client'
import type { ApiResponse, WxBinding } from './types'

/**
 * 账号安全（已登录态）。
 *
 * 注意：Web 端没有 wx.login()，拿不到微信登录凭证，
 * 所以这里只有「查询绑定状态」和「解绑」，绑定必须回小程序里做。
 */
export const accountApi = {
  wxBinding: () => http.get<ApiResponse<WxBinding>>('/account/wx-binding').then((r) => r.data.data),

  wxUnbind: (password: string) =>
    http.post<ApiResponse<WxBinding>>('/account/wx-unbind', { password }).then((r) => r.data.data),
}
