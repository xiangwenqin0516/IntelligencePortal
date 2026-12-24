import { http } from './client'
import type {
  ApiResponse,
  MaintenancePlan,
  MaintenancePlanRequest,
  RecurringBill,
  RecurringBillRequest,
  TodoBoard,
  TodoItem,
  TodoItemRequest,
} from './types'

/**
 * 待办 / 周期账单 / 车辆保养计划 接口封装（对应后端 plan 模块）。
 *
 * 所有接口都按当前登录用户过滤；错误由 client 拦截器统一 toast。
 */
export const todoApi = {
  /** 看板：手动待办 + 周期账单 + 车辆保险 + 保养计划 聚合 */
  board: () => http.get<ApiResponse<TodoBoard>>('/todos/board').then((r) => r.data.data),
  list: () => http.get<ApiResponse<TodoItem[]>>('/todos').then((r) => r.data.data),
  create: (data: TodoItemRequest) =>
    http.post<ApiResponse<TodoItem>>('/todos', data).then((r) => r.data.data),
  update: (id: number, data: TodoItemRequest) =>
    http.put<ApiResponse<TodoItem>>(`/todos/${id}`, data).then((r) => r.data.data),
  /** 完成：周期事项后端自动推期，一次性事项置 done */
  complete: (id: number) =>
    http.post<ApiResponse<TodoItem>>(`/todos/${id}/complete`).then((r) => r.data.data),
  remove: (id: number) =>
    http.delete<ApiResponse<void>>(`/todos/${id}`).then((r) => r.data.data),
}

export const recurringBillApi = {
  /** 列表（后端会顺带把到期的自动账单入账） */
  list: () =>
    http.get<ApiResponse<RecurringBill[]>>('/recurring-bills').then((r) => r.data.data),
  create: (data: RecurringBillRequest) =>
    http.post<ApiResponse<RecurringBill>>('/recurring-bills', data).then((r) => r.data.data),
  update: (id: number, data: RecurringBillRequest) =>
    http.put<ApiResponse<RecurringBill>>(`/recurring-bills/${id}`, data).then((r) => r.data.data),
  remove: (id: number) =>
    http.delete<ApiResponse<void>>(`/recurring-bills/${id}`).then((r) => r.data.data),
  /** 立即记一笔并推下一期 */
  confirm: (id: number) =>
    http.post<ApiResponse<RecurringBill>>(`/recurring-bills/${id}/confirm`).then((r) => r.data.data),
}

export const maintenancePlanApi = {
  list: () =>
    http.get<ApiResponse<MaintenancePlan[]>>('/maintenance-plans').then((r) => r.data.data),
  create: (data: MaintenancePlanRequest) =>
    http.post<ApiResponse<MaintenancePlan>>('/maintenance-plans', data).then((r) => r.data.data),
  update: (id: number, data: MaintenancePlanRequest) =>
    http.put<ApiResponse<MaintenancePlan>>(`/maintenance-plans/${id}`, data).then((r) => r.data.data),
  remove: (id: number) =>
    http.delete<ApiResponse<void>>(`/maintenance-plans/${id}`).then((r) => r.data.data),
  /** 标记已保养：上次保养记为今天 + 当前里程 */
  done: (id: number) =>
    http.post<ApiResponse<MaintenancePlan>>(`/maintenance-plans/${id}/done`).then((r) => r.data.data),
}
