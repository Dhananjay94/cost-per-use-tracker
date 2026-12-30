import { isFirebaseConfigured } from './firebaseSettings'
import type { Item, RoutineBundle, UsageLog } from '../types/models'
import { createId } from '../utils/ids'

const ITEMS_KEY = 'worthit.items.v1'
const LOGS_KEY = 'worthit.usageLogs.v1'
const BUNDLES_KEY = 'worthit.bundles.v1'

function readLocal<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return []
    const value: unknown = JSON.parse(raw)
    return Array.isArray(value) ? value as T[] : []
  } catch { return [] }
}

function writeLocal<T>(key: string, values: readonly T[]): void {
  window.localStorage.setItem(key, JSON.stringify(values))
}

export async function loadItems(): Promise<Item[]> {
  const localItems = readLocal<Item>(ITEMS_KEY)
  if (!isFirebaseConfigured) return localItems
  try {
    const { getCloudItems } = await import('./firebaseCloud')
    const remoteItems = await getCloudItems()
    if (remoteItems === null) return localItems
    const byId = new Map([...remoteItems, ...localItems].map((item) => [item.id, item]))
    const merged = [...byId.values()]
    writeLocal(ITEMS_KEY, merged)
    const remoteIds = new Set(remoteItems.map((item) => item.id))
    const { putCloudItem } = await import('./firebaseCloud')
    await Promise.all(localItems.filter((item) => !remoteIds.has(item.id)).map(putCloudItem))
    return merged
  } catch { return localItems }
}

export async function saveItem(item: Item): Promise<void> {
  const items = readLocal<Item>(ITEMS_KEY)
  writeLocal(ITEMS_KEY, [...items.filter((existing) => existing.id !== item.id), item])
  if (isFirebaseConfigured) {
    try { const { putCloudItem } = await import('./firebaseCloud'); await putCloudItem(item) } catch { /* Local copy remains available offline. */ }
  }
}

export async function saveUsageLog(log: UsageLog): Promise<void> {
  writeLocal(LOGS_KEY, [...readLocal<UsageLog>(LOGS_KEY), log])
  if (isFirebaseConfigured) {
    try { const { putCloudLog } = await import('./firebaseCloud'); await putCloudLog(log) } catch { /* Local copy remains available offline. */ }
  }
}

export async function removeUsageLog(logId: string): Promise<void> {
  writeLocal(LOGS_KEY, readLocal<UsageLog>(LOGS_KEY).filter((log) => log.id !== logId))
  if (isFirebaseConfigured) {
    try { const { deleteCloudLog } = await import('./firebaseCloud'); await deleteCloudLog(logId) } catch { /* Local copy remains available offline. */ }
  }
}

export function createUsageLog(itemId: string, timestamp: string): UsageLog {
  return { id: createId(), itemId, timestamp, source: 'manual_tap' }
}

export async function loadBundles(): Promise<RoutineBundle[]> {
  const local = readLocal<RoutineBundle>(BUNDLES_KEY)
  if (!isFirebaseConfigured) return local
  try {
    const { getCloudBundles, syncCloudBundles } = await import('./firebaseCloud')
    const remote = await getCloudBundles()
    if (remote === null) return local
    const byId = new Map([...remote, ...local].map((bundle) => [bundle.id, bundle]))
    const merged = [...byId.values()]
    writeLocal(BUNDLES_KEY, merged)
    await syncCloudBundles(merged)
    return merged
  } catch { return local }
}

export async function saveBundles(bundles: readonly RoutineBundle[]): Promise<void> {
  writeLocal(BUNDLES_KEY, bundles)
  if (isFirebaseConfigured) {
    try { const { syncCloudBundles } = await import('./firebaseCloud'); await syncCloudBundles(bundles) } catch { /* Local bundles remain available offline. */ }
  }
}
