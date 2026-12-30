import type { Category, Item, RecurringFrequency, RoutineBundle, UsageLog } from '../types/models'
import { getCostPerUse, getNetCost, getTotalUses } from '../utils/calculations'

const ITEMS_KEY = 'worthit.items.v1'
const LOGS_KEY = 'worthit.usageLogs.v1'
const BUNDLES_KEY = 'worthit.bundles.v1'
const CATEGORIES: Category[] = ['Tech', 'Appliances', 'Wardrobe', 'Gear', 'Home', 'Subscriptions', 'Other']
const FREQUENCIES: RecurringFrequency[] = ['daily', 'weekdays', 'weekly', 'monthly']

export interface WorthItBackup {
  version: 1
  exportedAt: string
  items: Item[]
  usageLogs: UsageLog[]
  bundles: RoutineBundle[]
}

function readArray<T>(key: string): T[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(key) ?? '[]')
    return Array.isArray(value) ? value as T[] : []
  } catch { return [] }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isItem(value: unknown): value is Item {
  if (!isRecord(value)) return false
  const additionalCostsValid = Array.isArray(value.additionalCosts) && value.additionalCosts.every((cost) => isRecord(cost)
    && typeof cost.id === 'string' && typeof cost.amount === 'number' && typeof cost.note === 'string' && typeof cost.date === 'string')
  return typeof value.id === 'string' && typeof value.name === 'string' && CATEGORIES.includes(value.category as Category)
    && typeof value.purchasePrice === 'number' && typeof value.purchaseDate === 'string'
    && (value.trackingMode === 'manual' || value.trackingMode === 'recurring')
    && (value.recurringFrequency === undefined || FREQUENCIES.includes(value.recurringFrequency as RecurringFrequency))
    && typeof value.manualUseCount === 'number' && (typeof value.lastUsedAt === 'string' || value.lastUsedAt === null)
    && typeof value.fairUseTargetUses === 'number' && additionalCostsValid
    && (value.status === 'active' || value.status === 'retired') && typeof value.resaleValue === 'number'
    && (value.photoBase64 === undefined || typeof value.photoBase64 === 'string')
    && typeof value.createdAt === 'string' && typeof value.updatedAt === 'string'
}

function isUsageLog(value: unknown): value is UsageLog {
  return isRecord(value) && typeof value.id === 'string' && typeof value.itemId === 'string'
    && typeof value.timestamp === 'string' && (value.source === 'manual_tap' || value.source === 'bundle' || value.source === 'voice')
}

function isBundle(value: unknown): value is RoutineBundle {
  return isRecord(value) && typeof value.id === 'string' && typeof value.name === 'string'
    && typeof value.icon === 'string' && Array.isArray(value.itemIds) && value.itemIds.every((id) => typeof id === 'string')
    && typeof value.createdAt === 'string'
}

export function createBackup(): WorthItBackup {
  return { version: 1, exportedAt: new Date().toISOString(), items: readArray<Item>(ITEMS_KEY), usageLogs: readArray<UsageLog>(LOGS_KEY), bundles: readArray<RoutineBundle>(BUNDLES_KEY) }
}

export function restoreBackup(value: unknown): WorthItBackup {
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.items) || !Array.isArray(value.usageLogs) || !Array.isArray(value.bundles)) {
    throw new Error('This file is not a supported WorthIt backup.')
  }
  if (!value.items.every(isItem) || !value.usageLogs.every(isUsageLog) || !value.bundles.every(isBundle)) {
    throw new Error('The backup contains invalid item, usage log, or bundle data.')
  }
  const backup: WorthItBackup = {
    version: 1, exportedAt: typeof value.exportedAt === 'string' ? value.exportedAt : new Date().toISOString(),
    items: value.items, usageLogs: value.usageLogs, bundles: value.bundles,
  }
  window.localStorage.setItem(ITEMS_KEY, JSON.stringify(backup.items))
  window.localStorage.setItem(LOGS_KEY, JSON.stringify(backup.usageLogs))
  window.localStorage.setItem(BUNDLES_KEY, JSON.stringify(backup.bundles))
  return backup
}

export function createItemsCsv(items: readonly Item[]): string {
  const quote = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`
  const header = ['Name', 'Category', 'Purchase Price (INR)', 'Purchase Date', 'Tracking Mode', 'Uses', 'Fair Use Target', 'Maintenance (INR)', 'Resale (INR)', 'Net Cost (INR)', 'Cost Per Use (INR)', 'Status']
  const rows = items.map((item) => {
    const maintenance = item.additionalCosts.reduce((sum, cost) => sum + cost.amount, 0)
    const netCost = getNetCost(item)
    const uses = getTotalUses(item)
    return [item.name, item.category, item.purchasePrice, item.purchaseDate, item.trackingMode, uses, item.fairUseTargetUses, maintenance, item.resaleValue, netCost, getCostPerUse(netCost, uses), item.status]
  })
  return [header, ...rows].map((row) => row.map(quote).join(',')).join('\r\n')
}
