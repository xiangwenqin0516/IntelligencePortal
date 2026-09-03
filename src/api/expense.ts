import { http } from './client'
import type {
  ApiResponse, Expense, ExpenseRequest, ExpenseStats, ExpenseCategory,
} from './types'

export const expenseApi = {
  // 类别
  listCategories: () =>
    http.get<ApiResponse<ExpenseCategory[]>>('/expense-categories').then((r) => r.data.data),
  createCategory: (data: { code: string; name: string; icon?: string; metaSchema?: string }) =>
    http.post<ApiResponse<ExpenseCategory>>('/expense-categories', data).then((r) => r.data.data),
  updateCategory: (code: string, data: { name?: string; icon?: string; metaSchema?: string }) =>
    http.put<ApiResponse<ExpenseCategory>>(`/expense-categories/${code}`, data).then((r) => r.data.data),
  deleteCategory: (code: string) =>
    http.delete<ApiResponse<void>>(`/expense-categories/${code}`).then((r) => r.data.data),

  // 记录
  listExpenses: (vehicleId: number, categoryCode?: string) =>
    http
      .get<ApiResponse<Expense[]>>(`/vehicles/${vehicleId}/expenses`, {
        params: categoryCode ? { category: categoryCode } : undefined,
      })
      .then((r) => r.data.data),
  createExpense: (vehicleId: number, data: ExpenseRequest) =>
    http.post<ApiResponse<Expense>>(`/vehicles/${vehicleId}/expenses`, data).then((r) => r.data.data),
  updateExpense: (id: number, data: ExpenseRequest) =>
    http.put<ApiResponse<Expense>>(`/expenses/${id}`, data).then((r) => r.data.data),
  deleteExpense: (id: number) =>
    http.delete<ApiResponse<void>>(`/expenses/${id}`).then((r) => r.data.data),

  // 统计
  stats: (vehicleId: number, from?: string, to?: string) =>
    http
      .get<ApiResponse<ExpenseStats>>(`/vehicles/${vehicleId}/expense-stats`, {
        params: { from, to },
      })
      .then((r) => r.data.data),
}
