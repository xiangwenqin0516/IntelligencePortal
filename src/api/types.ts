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
