import { expect, request, type APIRequestContext } from '@playwright/test'
import { API_BASE_URL, credentials, type Role } from './env'

/**
 * A second, independent API session. Tests use it to arrange data, to act as "another user"
 * for cross-session checks, to check that the backend enforces permissions, and to clean up.
 */

export interface MapLocation {
  code: string
  kind: 'TRANSFER' | 'STORAGE'
  is_occupied: boolean
  pallet: { id: number; pallet_number: string; barcode: string } | null
}

export interface WarehouseMap {
  occupied: number
  free: number
  storage_capacity: number
  locations: MapLocation[]
}

export class ApiSession {
  private constructor(
    readonly context: APIRequestContext,
    private readonly token: string,
  ) {}

  static async login(role: Role): Promise<ApiSession> {
    const context = await request.newContext({ baseURL: API_BASE_URL })
    const { username, password } = credentials(role)
    const response = await context.post('/api/auth/token/', { data: { username, password } })
    expect(response.status(), `API login as ${role}`).toBe(200)
    const body = (await response.json()) as { access: string }
    return new ApiSession(context, body.access)
  }

  private headers() {
    return { Authorization: `Bearer ${this.token}` }
  }

  get(path: string) {
    return this.context.get(path, { headers: this.headers() })
  }

  post(path: string, data: unknown) {
    return this.context.post(path, { headers: this.headers(), data })
  }

  async map(): Promise<WarehouseMap> {
    const response = await this.get('/api/warehouse/map/')
    expect(response.ok()).toBeTruthy()
    return (await response.json()) as WarehouseMap
  }

  /** Free storage locations right now. Fails clearly if the warehouse is full. */
  async freeLocations(minimum = 1): Promise<string[]> {
    const free = (await this.map()).locations.filter((l) => l.kind === 'STORAGE' && !l.is_occupied).map((l) => l.code)
    expect(free.length, `need at least ${minimum} free storage location(s); unload some stock first`).toBeGreaterThanOrEqual(minimum)
    return free
  }

  async occupiedLocation(): Promise<MapLocation> {
    const occupied = (await this.map()).locations.find((l) => l.kind === 'STORAGE' && l.is_occupied)
    expect(occupied, 'need at least one occupied location').toBeTruthy()
    return occupied!
  }

  async load(location: string, palletNumber: string) {
    const response = await this.post('/api/operations/load/', {
      pallet_number: palletNumber,
      barcode: `${palletNumber}-BC`,
      product_name: 'E2E test item',
      quantity: 5,
      location,
    })
    expect(response.status(), `load ${palletNumber} into ${location}`).toBe(201)
  }

  /** Unload whatever pallet with this number is in stock (cleanup). Missing is fine. */
  async unloadPallet(palletNumber: string) {
    const location = (await this.map()).locations.find((l) => l.pallet?.pallet_number === palletNumber)
    if (!location?.pallet) return
    const response = await this.post('/api/operations/unload/', { location: location.code, pallet_id: location.pallet.id })
    expect(response.ok(), `cleanup unload of ${palletNumber}`).toBeTruthy()
  }

  async dispose() {
    await this.context.dispose()
  }
}
