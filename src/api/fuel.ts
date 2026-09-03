import { http } from './client'
import type {
  ApiResponse, Vehicle, VehicleRequest, FuelRecord, FuelRecordRequest, FuelStats,
  ImportFuelCsvResponse,
} from './types'

export const fuelApi = {
  // 车辆
  listVehicles: () => http.get<ApiResponse<Vehicle[]>>('/vehicles').then((r) => r.data.data),
  getVehicle: (id: number) => http.get<ApiResponse<Vehicle>>(`/vehicles/${id}`).then((r) => r.data.data),
  createVehicle: (data: VehicleRequest) =>
    http.post<ApiResponse<Vehicle>>('/vehicles', data).then((r) => r.data.data),
  updateVehicle: (id: number, data: VehicleRequest) =>
    http.put<ApiResponse<Vehicle>>(`/vehicles/${id}`, data).then((r) => r.data.data),
  deleteVehicle: (id: number) =>
    http.delete<ApiResponse<void>>(`/vehicles/${id}`).then((r) => r.data.data),

  // 加油记录
  listRecords: (vehicleId: number) =>
    http.get<ApiResponse<FuelRecord[]>>(`/vehicles/${vehicleId}/fuel-records`).then((r) => r.data.data),
  createRecord: (vehicleId: number, data: FuelRecordRequest) =>
    http.post<ApiResponse<FuelRecord>>(`/vehicles/${vehicleId}/fuel-records`, data).then((r) => r.data.data),
  updateRecord: (id: number, data: FuelRecordRequest) =>
    http.put<ApiResponse<FuelRecord>>(`/fuel-records/${id}`, data).then((r) => r.data.data),
  deleteRecord: (id: number) =>
    http.delete<ApiResponse<void>>(`/fuel-records/${id}`).then((r) => r.data.data),

  // 统计
  stats: (vehicleId: number, from?: string, to?: string) =>
    http
      .get<ApiResponse<FuelStats>>(`/vehicles/${vehicleId}/stats`, {
        params: { from, to },
      })
      .then((r) => r.data.data),

  // 小熊油耗 CSV 批量导入
  importCsv: (vehicleId: number, file: File) => {
    const form = new FormData()
    form.append('file', file)
    return http
      .post<ApiResponse<ImportFuelCsvResponse>>(
        `/vehicles/${vehicleId}/fuel-records/import-csv`,
        form,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      )
      .then((r) => r.data.data)
  },
}
