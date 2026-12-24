import { http } from './client'
import type {
  ApiResponse,
  LedgerAccount,
  LedgerAccountRequest,
  LedgerBalanceDetail,
  LedgerBudget,
  LedgerBudgetRequest,
  LedgerCategory,
  LedgerCategoryRequest,
  LedgerEntry,
  LedgerEntryRequest,
  LedgerStats,
} from './types'

/**
 * 记账本接口封装。
 *
 * 与后端 ledger 模块一一对应；与保管箱 / 用车模块完全独立，
 * 所有接口都按当前登录用户的 user_id 过滤，没有 *_ALL 变体。
 */
export const ledgerApi = {
  // ---------- 账户 ----------
  listAccounts: () =>
    http.get<ApiResponse<LedgerAccount[]>>('/ledger/accounts').then((r) => r.data.data),
  getAccount: (id: number) =>
    http.get<ApiResponse<LedgerAccount>>(`/ledger/accounts/${id}`).then((r) => r.data.data),
  accountBalance: (id: number, asOf?: string) =>
    http
      .get<ApiResponse<LedgerBalanceDetail>>(`/ledger/accounts/${id}/balance`, {
        params: asOf ? { asOf } : undefined,
      })
      .then((r) => r.data.data),
  createAccount: (data: LedgerAccountRequest) =>
    http.post<ApiResponse<LedgerAccount>>('/ledger/accounts', data).then((r) => r.data.data),
  updateAccount: (id: number, data: Partial<LedgerAccountRequest>) =>
    http.put<ApiResponse<LedgerAccount>>(`/ledger/accounts/${id}`, data).then((r) => r.data.data),
  deleteAccount: (id: number) =>
    http.delete<ApiResponse<void>>(`/ledger/accounts/${id}`).then((r) => r.data.data),

  // ---------- 类别 ----------
  listCategories: (kind?: 'EXPENSE' | 'INCOME') =>
    http
      .get<ApiResponse<LedgerCategory[]>>('/ledger/categories', {
        params: kind ? { kind } : undefined,
      })
      .then((r) => r.data.data),
  createCategory: (data: LedgerCategoryRequest) =>
    http.post<ApiResponse<LedgerCategory>>('/ledger/categories', data).then((r) => r.data.data),
  updateCategory: (code: string, data: Partial<LedgerCategoryRequest>) =>
    http.put<ApiResponse<LedgerCategory>>(`/ledger/categories/${code}`, data).then((r) => r.data.data),
  deleteCategory: (code: string) =>
    http.delete<ApiResponse<void>>(`/ledger/categories/${code}`).then((r) => r.data.data),

  // ---------- 流水 ----------
  listEntries: (params?: {
    from?: string
    to?: string
    category?: string
    type?: string
    account?: number
    keyword?: string
  }) =>
    http.get<ApiResponse<LedgerEntry[]>>('/ledger/entries', { params }).then((r) => r.data.data),
  getEntry: (id: number) =>
    http.get<ApiResponse<LedgerEntry>>(`/ledger/entries/${id}`).then((r) => r.data.data),
  createEntry: (data: LedgerEntryRequest) =>
    http.post<ApiResponse<LedgerEntry>>('/ledger/entries', data).then((r) => r.data.data),
  updateEntry: (id: number, data: LedgerEntryRequest) =>
    http.put<ApiResponse<LedgerEntry>>(`/ledger/entries/${id}`, data).then((r) => r.data.data),
  deleteEntry: (id: number) =>
    http.delete<ApiResponse<void>>(`/ledger/entries/${id}`).then((r) => r.data.data),

  // ---------- 粘贴一句话记账（仅解析，保存仍走 createEntry） ----------
  quickParse: (text: string) =>
    http
      .post<ApiResponse<import('./types').LedgerQuickParseResult>>('/ledger/quick-parse', { text })
      .then((r) => r.data.data),

  // ---------- 统计 ----------
  stats: (params?: { from?: string; to?: string; accountId?: number }) =>
    http.get<ApiResponse<LedgerStats>>('/ledger/stats', { params }).then((r) => r.data.data),

  // ---------- 预算 ----------
  listBudgets: (month?: string) =>
    http
      .get<ApiResponse<LedgerBudget[]>>('/ledger/budgets', {
        params: month ? { month } : undefined,
      })
      .then((r) => r.data.data),
  createBudget: (data: LedgerBudgetRequest) =>
    http.post<ApiResponse<LedgerBudget>>('/ledger/budgets', data).then((r) => r.data.data),
  updateBudget: (id: number, data: Partial<LedgerBudgetRequest>) =>
    http.put<ApiResponse<LedgerBudget>>(`/ledger/budgets/${id}`, data).then((r) => r.data.data),
  deleteBudget: (id: number) =>
    http.delete<ApiResponse<void>>(`/ledger/budgets/${id}`).then((r) => r.data.data),
}
