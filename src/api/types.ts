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
  /** 最近一次修改用户名的时刻；为 undefined 表示从未改过 */
  usernameChangedAt?: string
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
  /** 该条目是否加密存储了用户名（条目级开关） */
  usernameEncrypted: boolean
  /** 本次请求缺少（或带错）保管箱密钥，敏感字段解不出来 */
  locked: boolean
  password: string  // 可能是 "******" 或明文
  url?: string
  notes?: string
  /** 是否配置了 TOTP 两步验证（密钥本身永不下发） */
  hasTotp: boolean
  createdAt: string
  updatedAt: string
}

/**
 * 保管箱自定义密钥状态。
 * 只暴露「有没有启用」和时间戳，绝不回显密钥/盐/校验值。
 */
export interface VaultKeyStatus {
  enabled: boolean
  /** 本次请求带来的密钥是否正确；未带密钥时为 undefined */
  keyValid?: boolean
  createdAt?: string
  updatedAt?: string
}

/** 保管箱条目当前的 TOTP 验证码 */
export interface VaultTotp {
  code: string
  secondsRemaining: number
  period: number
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
  /** 因重复（同日期 + 同里程）被跳过的条数 */
  duplicates: number
  /** 同步写进 expenses 的「加油」费用记录条数（旧后端没有该字段） */
  expenseSynced?: number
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
  /** 是否启用 LLM 解析：默认 false 走本地正则；true 且服务端启用 LLM 才会调用模型 */
  useLlm?: boolean
}

export interface ImportUploadResponse {
  candidates: ImportCandidate[]
  stats: {
    totalCandidates: number
    highConfidence: number
    lowConfidence: number
  }
  parseMethod: 'llm' | 'regex' | string
}

export interface ImportCommitRequest {
  items: Array<{
    /** 回传候选项自己的 tempId 字符串（例如服务端返回的 "tmp-0"） */
    tempId: string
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

// ============== 待办 / 周期账单 / 车辆保养计划（plan）==============

/** 到期状态：OVERDUE 逾期 / SOON 即将到期 / OK 正常 */
export type PlanStatus = 'OVERDUE' | 'SOON' | 'OK'

export type TodoSource = 'TODO' | 'BILL' | 'INSURANCE' | 'MAINTENANCE'

export type TodoCategory = 'DOC' | 'VEHICLE' | 'BILL' | 'SUBSCRIPTION' | 'OTHER'

export type TodoRepeatType = 'NONE' | 'MONTHLY' | 'YEARLY'

export const TODO_SOURCE_LABEL: Record<TodoSource, string> = {
  TODO: '待办',
  BILL: '周期账单',
  INSURANCE: '车辆保险',
  MAINTENANCE: '保养计划',
}

export const TODO_CATEGORY_LABEL: Record<TodoCategory, string> = {
  DOC: '证件',
  VEHICLE: '车辆',
  BILL: '账单',
  SUBSCRIPTION: '订阅',
  OTHER: '其他',
}

export const TODO_REPEAT_LABEL: Record<TodoRepeatType, string> = {
  NONE: '不重复',
  MONTHLY: '每月',
  YEARLY: '每年',
}

export const PLAN_STATUS_LABEL: Record<PlanStatus, string> = {
  OVERDUE: '已逾期',
  SOON: '即将到期',
  OK: '正常',
}

/** 待办看板条目（把待办 / 周期账单 / 车辆保险 / 保养计划聚合在一起） */
export interface TodoBoardItem {
  source: TodoSource
  refId: number
  title: string
  subtitle?: string | null
  dueDate?: string | null
  daysLeft?: number | null
  status: PlanStatus
  category: TodoCategory
}

export interface TodoBoard {
  items: TodoBoardItem[]
  summary: {
    overdue: number
    soon: number
    total: number
  }
}

export interface TodoItem {
  id: number
  title: string
  note?: string | null
  dueDate: string
  category: TodoCategory
  repeatType: TodoRepeatType
  remindDays: number
  done: boolean
  doneAt?: string | null
  daysLeft?: number | null
  status: PlanStatus
}

export interface TodoItemRequest {
  title: string
  note?: string
  dueDate: string
  category?: TodoCategory
  repeatType?: TodoRepeatType
  remindDays?: number
}

export type RecurringBillFrequency = 'MONTHLY' | 'YEARLY'

export const RECURRING_FREQUENCY_LABEL: Record<RecurringBillFrequency, string> = {
  MONTHLY: '每月',
  YEARLY: '每年',
}

export interface RecurringBill {
  id: number
  name: string
  amount: number
  categoryCode: string
  categoryName?: string | null
  categoryIcon?: string | null
  accountId: number
  accountName?: string | null
  paymentMethod?: LedgerPaymentMethod | null
  frequency: RecurringBillFrequency
  dayOfMonth?: number | null
  monthOfYear?: number | null
  nextDueDate?: string | null
  daysLeft?: number | null
  status: PlanStatus
  autoCreate: boolean
  enabled: boolean
  note?: string | null
}

export interface RecurringBillRequest {
  name: string
  amount: number
  categoryCode: string
  accountId: number
  paymentMethod?: LedgerPaymentMethod
  frequency?: RecurringBillFrequency
  dayOfMonth?: number
  monthOfYear?: number
  nextDueDate?: string
  autoCreate?: boolean
  enabled?: boolean
  note?: string
}

export interface MaintenancePlan {
  id: number
  vehicleId: number
  vehicleName: string
  name: string
  intervalKm?: number | null
  intervalMonths?: number | null
  lastServiceDate?: string | null
  lastServiceOdometer?: number | null
  nextDueDate?: string | null
  nextDueOdometer?: number | null
  currentOdometer?: number | null
  kmLeft?: number | null
  daysLeft?: number | null
  status: PlanStatus
  enabled: boolean
  note?: string | null
}

export interface MaintenancePlanRequest {
  vehicleId: number
  name: string
  intervalKm?: number
  intervalMonths?: number
  lastServiceDate?: string
  lastServiceOdometer?: number
  enabled?: boolean
  note?: string
}

/** 粘贴一句话记账的解析结果（后端已解析成用户自己的类别/账户） */
export interface LedgerQuickParseResult {
  /** true = LLM 解析；false = 本地关键词规则兜底 */
  llm: boolean
  amount: number
  categoryCode: string
  categoryName?: string | null
  categoryIcon?: string | null
  accountId: number
  accountName?: string | null
  paymentMethod?: LedgerPaymentMethod | null
  occurredAt: string
  description?: string | null
  merchant?: string | null
}

/** 与后端 DTO 同名，字段与 LedgerQuickParseResult 完全一致 */
export type LedgerQuickParseResponse = LedgerQuickParseResult

/** 粘贴支付截图识别：OCR 文字 + 与一句话解析同结构的结果 */
export interface LedgerQuickParseImageResult {
  ocrText: string
  parsed: LedgerQuickParseResponse
}

// ============== 记账本：AI 问账 + 周报月报 ==============

export interface LedgerAskResult {
  question: string
  answer: string
  from?: string | null
  to?: string | null
  totalIncome: number
  totalExpense: number
  balance: number
  count: number
}

export type LedgerReportPeriod = 'weekly' | 'monthly'

export interface LedgerReportTopCategory {
  code: string
  name: string
  icon?: string | null
  amount: number
  percent: number
  count: number
}

export interface LedgerReport {
  period: LedgerReportPeriod
  from: string
  to: string
  title: string
  totalIncome: number
  totalExpense: number
  balance: number
  count: number
  avgExpensePerDay: number
  topCategories: LedgerReportTopCategory[]
  narrative: string
  generatedAt: string
}

// ============== 订阅与会员（subscription）==============

export type SubscriptionCycle = 'MONTHLY' | 'QUARTERLY' | 'YEARLY' | 'ONCE'

export const SUBSCRIPTION_CYCLE_LABEL: Record<SubscriptionCycle, string> = {
  MONTHLY: '每月',
  QUARTERLY: '每季度',
  YEARLY: '每年',
  ONCE: '一次性',
}

export interface Subscription {
  id: number
  name: string
  amount: number
  cycle: SubscriptionCycle
  nextRenewAt?: string | null
  daysLeft?: number | null
  status: PlanStatus
  autoRenew: boolean
  category?: string | null
  remindDays: number
  enabled: boolean
  note?: string | null
  yearlyCost: number
}

export interface SubscriptionRequest {
  name: string
  amount: number
  cycle: SubscriptionCycle
  /** 'YYYY-MM-DD'，空则传 undefined（不参与到期提醒） */
  nextRenewAt?: string
  autoRenew: boolean
  category?: string
  remindDays: number
  enabled: boolean
  note?: string
}

// ============== 证件卡包（doc-card）==============

export type DocType =
  | 'ID_CARD'
  | 'PASSPORT'
  | 'DRIVER_LICENSE'
  | 'BANK_CARD'
  | 'SOCIAL_SECURITY'
  | 'VEHICLE_LICENSE'
  | 'OTHER'

export const DOC_TYPE_LABEL: Record<DocType, string> = {
  ID_CARD: '身份证',
  PASSPORT: '护照',
  DRIVER_LICENSE: '驾驶证',
  BANK_CARD: '银行卡',
  SOCIAL_SECURITY: '社保卡',
  VEHICLE_LICENSE: '行驶证',
  OTHER: '其他',
}

export interface DocCard {
  id: number
  name: string
  docType: DocType
  docTypeLabel?: string | null
  holderName?: string | null
  /** 是否保存了号码（为 false 时没有「查看号码」） */
  hasNumber: boolean
  numberMasked?: string | null
  issuedAt?: string | null
  expiresAt?: string | null
  daysLeft?: number | null
  status: PlanStatus
  remindDays: number
  enabled: boolean
  notes?: string | null
}

export interface DocCardRequest {
  name: string
  docType: DocType
  holderName?: string
  /** 修改时：undefined/null = 不改号码，'' = 清空号码 */
  number?: string
  issuedAt?: string
  expiresAt?: string
  remindDays: number
  enabled: boolean
  notes?: string
}

export interface DocCardRevealResponse {
  number: string
}
