/** 后端统一返回结构 */
export interface ApiResponse<T> {
  code: number
  message: string
  data: T
}

export interface User {
  id: number
  username: string
  email?: string
  displayName?: string
  role: 'ADMIN' | 'USER'
  status: number
  createdAt: string
  lastLoginAt?: string
}

export interface UserGroup {
  id: number
  name: string
  description?: string
  createdAt: string
  updatedAt: string
  memberIds: number[]
}

export interface VaultApp {
  id: number
  name: string
  description?: string
  icon?: string
  itemCount: number
  createdAt: string
  updatedAt: string
}

export interface VaultItem {
  id: number
  appId: number
  appName: string
  username: string
  password: string  // 可能是 "******" 或明文
  url?: string
  notes?: string
  createdAt: string
  updatedAt: string
}

export interface LoginResult {
  token: string
  user: User
}

/** 微信绑定状态（后端刻意不回显 openid / unionid） */
export interface WxBinding {
  bound: boolean
  wxBoundAt?: string
  /** 账号是否还有可用登录密码；为 false 时不允许解绑 */
  canUnbind: boolean
}

// ============== 油耗记账（P9）==============
export type FuelType =
  | 'GASOLINE_92'
  | 'GASOLINE_95'
  | 'GASOLINE_98'
  | 'DIESEL'
  | 'ELECTRIC'
  | 'HYBRID'

export const FUEL_TYPE_LABEL: Record<FuelType, string> = {
  GASOLINE_92: '92# 汽油',
  GASOLINE_95: '95# 汽油',
  GASOLINE_98: '98# 汽油',
  DIESEL: '柴油',
  ELECTRIC: '电',
  HYBRID: '混动',
}

export interface Vehicle {
  id: number
  name: string
  plateNumber?: string
  fuelType: FuelType
  tankCapacityL?: number
  recordCount: number
  createdAt: string
  updatedAt: string
}

export interface VehicleRequest {
  name: string
  plateNumber?: string
  fuelType: FuelType
  tankCapacityL?: number
}

export interface FuelRecord {
  id: number
  vehicleId: number
  recordDate: string  // yyyy-MM-dd
  odometerKm: number
  volumeL: number
  pricePerL: number
  totalCost: number
  isFull: boolean
  station?: string
  notes?: string
  consumptionLPer100km?: number | null
  createdAt: string
  updatedAt: string
}

export interface FuelRecordRequest {
  recordDate: string
  odometerKm: number
  volumeL: number
  pricePerL: number
  totalCost?: number  // 缺省时服务端自动算
  isFull?: boolean
  station?: string
  notes?: string
}

export interface FuelStats {
  from?: string
  to?: string
  recordCount: number
  totalSpent: number
  totalVolumeL: number
  totalDistanceKm: number
  avgPricePerL: number
  avgConsumptionLPer100km?: number | null
  bestConsumptionLPer100km?: number | null
  worstConsumptionLPer100km?: number | null
  monthlyTrend: Array<{
    month: string  // yyyy-MM
    spent: number
    volumeL: number
    distanceKm: number
    consumptionLPer100km?: number | null
  }>
}

export interface ImportFuelCsvResponse {
  totalRows: number
  imported: number
  skipped: number
  skippedReasons: string[]
  importedRows: Array<{ id: number; recordDate: string; odometerKm: string }>
}

// ============== 粘贴导入（P8）==============
export interface ImportCandidate {
  tempId: string
  appName: string
  username: string
  password: string
  url?: string
  notes?: string
  confidence: number
  source: string
}

export interface ImportTextRequest {
  text: string
  source?: string  // 可选来源标识，例 "小米备忘录 2024-01-15"
}

export interface ImportUploadResponse {
  candidates: ImportCandidate[]
  stats: {
    totalCandidates: number
    highConfidence: number
    lowConfidence: number
  }
  parseMethod: string
}

export interface ImportCommitRequest {
  items: Array<{
    tempId: number
    appName: string
    username: string
    password: string
    url?: string
    notes?: string
  }>
}

export interface ImportCommitResponse {
  importedCount: number
  newApps: string[]
  skippedCount: number
  skippedReasons: string[]
}

// ============== 记账本（ledger）==============
export type LedgerAccountType =
  | 'CASH' | 'WECHAT' | 'ALIPAY' | 'BANK_CARD' | 'CREDIT_CARD' | 'OTHER'

export type LedgerPaymentMethod = 'CASH' | 'WECHAT' | 'ALIPAY' | 'CARD' | 'OTHER'

export type LedgerEntryType = 'EXPENSE' | 'INCOME' | 'TRANSFER'

export type LedgerCategoryKind = 'EXPENSE' | 'INCOME'

export type LedgerBudgetScope = 'TOTAL' | 'CATEGORY'

export type LedgerBudgetPeriod = 'MONTHLY' | 'WEEKLY' | 'YEARLY'

export type LedgerBudgetStatus = 'OK' | 'WARNING' | 'OVER'

export const LEDGER_ACCOUNT_TYPE_LABEL: Record<LedgerAccountType, string> = {
  CASH: '现金',
  WECHAT: '微信',
  ALIPAY: '支付宝',
  BANK_CARD: '银行卡',
  CREDIT_CARD: '信用卡',
  OTHER: '其他',
}

export const LEDGER_PAYMENT_LABEL: Record<LedgerPaymentMethod, string> = {
  CASH: '现金',
  WECHAT: '微信',
  ALIPAY: '支付宝',
  CARD: '银行卡',
  OTHER: '其他',
}

export const LEDGER_PERIOD_LABEL: Record<LedgerBudgetPeriod, string> = {
  MONTHLY: '每月',
  WEEKLY: '每周',
  YEARLY: '每年',
}

/** 类别扩展字段（来自 ledger_category.metaSchema.fields[].*） */
export interface LedgerMetaField {
  key: string
  label: string
  type: 'number' | 'string' | 'boolean' | 'date' | 'select' | 'text'
  required: boolean
  unit?: string
  options?: string[]
}

export interface LedgerAccount {
  id: number
  name: string
  type: LedgerAccountType
  icon?: string
  currency: string
  initialBalance: number
  creditLimit?: number | null
  /** 实时派生余额 = 期初余额 + 流水累计 */
  balance: number
  isArchived: boolean
  sortOrder: number
  entryCount: number
  createdAt: string
  updatedAt: string
}

export interface LedgerAccountRequest {
  name: string
  type: LedgerAccountType
  icon?: string
  currency?: string
  initialBalance?: number
  creditLimit?: number | null
  isArchived?: boolean
  sortOrder?: number
}

export interface LedgerCategory {
  id: number
  code: string
  name: string
  icon?: string
  kind: LedgerCategoryKind
  sortOrder: number
  isSystem: boolean
  metaSchema: string
  entryCount: number
  amountSpent: number
}

export interface LedgerCategoryRequest {
  code?: string
  name: string
  icon?: string
  kind?: LedgerCategoryKind
  sortOrder?: number
  metaSchema?: string
}

export interface LedgerEntry {
  id: number
  accountId: number
  accountName: string
  accountIcon?: string
  transferAccountId?: number | null
  transferAccountName?: string | null
  categoryCode: string
  categoryName: string
  categoryIcon?: string
  type: LedgerEntryType
  occurredAt: string  // yyyy-MM-dd
  amount: number
  description?: string
  notes?: string
  paymentMethod?: LedgerPaymentMethod
  merchant?: string
  meta: Record<string, any>
  createdAt: string
  updatedAt: string
}

export interface LedgerEntryRequest {
  accountId: number
  transferAccountId?: number | null
  categoryCode: string
  occurredAt: string
  amount: number
  description?: string
  notes?: string
  paymentMethod?: LedgerPaymentMethod
  merchant?: string
  meta?: Record<string, any>
  /** 只有显式传 false 才拦截余额不足；不传默认放行 */
  allowNegative?: boolean
}

export interface LedgerBalanceDetail {
  accountId: number
  accountName: string
  accountIcon?: string
  asOf?: string
  initialBalance: number
  balance: number
  income: number
  expense: number
  transferIn: number
  transferOut: number
}

export interface LedgerBudget {
  id: number
  scope: LedgerBudgetScope
  categoryCode?: string | null
  categoryName?: string | null
  categoryIcon?: string | null
  accountId?: number | null
  accountName?: string | null
  period: LedgerBudgetPeriod
  amount: number
  effectiveFrom: string
  effectiveTo?: string | null
  rollover: boolean
  used: number
  remaining: number
  usagePercent: number
  daysLeft: number
  dailyAvailable: number
  status: LedgerBudgetStatus
  createdAt: string
  updatedAt: string
}

export interface LedgerBudgetRequest {
  scope: LedgerBudgetScope
  categoryCode?: string | null
  accountId?: number | null
  period: LedgerBudgetPeriod
  amount: number
  effectiveFrom: string
  effectiveTo?: string | null
  rollover?: boolean
}

export interface LedgerStats {
  from?: string
  to?: string
  totalIncome: number
  totalExpense: number
  balance: number
  count: number
  avgExpensePerDay: number
  byCategory: Array<{
    code: string
    name: string
    icon?: string
    kind: LedgerCategoryKind
    count: number
    amount: number
    percent: number
  }>
  byPaymentMethod: Array<{
    method: string
    label: string
    count: number
    amount: number
    percent: number
  }>
  byAccount: Array<{
    accountId: number
    name: string
    icon?: string
    expense: number
    income: number
    balance: number
  }>
  monthlyTrend: Array<{
    month: string
    income: number
    expense: number
    balance: number
  }>
  dailyTrend: Array<{
    date: string
    income: number
    expense: number
  }>
}

// ============== 用车管理（费用记账，P9.5）==============

/** 类别扩展字段定义（来自 expense_category.metaSchema.fields[].*) */
export interface ExpenseMetaField {
  key: string
  label: string
  type: 'number' | 'string' | 'boolean' | 'date' | 'select' | 'text'
  required: boolean
  unit?: string
  options?: string[]
}

/** metaSchema 解析后的结构 */
export interface ExpenseMetaSchema {
  fields: ExpenseMetaField[]
}

/** 费用类别 */
export interface ExpenseCategory {
  id: number
  code: string
  name: string
  icon?: string
  sortOrder: number
  isSystem: boolean
  metaSchema: string  // 原始 JSON 字符串
}

/** 单条费用记录 */
export interface Expense {
  id: number
  vehicleId: number
  categoryCode: string
  occurredAt: string  // yyyy-MM-dd
  amount: number
  odometerKm?: number
  description?: string
  notes?: string
  meta: Record<string, any>
  /** 仅 FUEL 类别有 */
  fuelConsumptionLPer100km?: number | null
  createdAt: string
  updatedAt: string
}

/** 费用新增/修改请求 */
export interface ExpenseRequest {
  categoryCode: string
  occurredAt: string
  amount: number
  odometerKm?: number
  description?: string
  notes?: string
  meta?: Record<string, any>
}

/** 跨类别统计 */
export interface ExpenseStats {
  from?: string
  to?: string
  totalCount: number
  totalSpent: number
  totalVolumeL: number
  totalDistanceKm: number
  avgConsumptionLPer100km?: number | null
  byCategory: Record<string, {
    count: number
    spent: number
    amount: number
    distanceKm: number
    recordCount: number
  }>
  monthlyTrend: Array<{
    month: string
    totalSpent: number
    byCategory: Record<string, number>
  }>
}
