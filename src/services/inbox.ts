import type { InboxItem } from '../types/models'
import { isFirebaseConfigured } from './firebaseSettings'

const INBOX_KEY = 'worthit.inbox.v1'

export function loadInbox(): InboxItem[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(INBOX_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed as InboxItem[] : []
  } catch { return [] }
}

export function saveInbox(items: readonly InboxItem[]): void {
  window.localStorage.setItem(INBOX_KEY, JSON.stringify(items))
}

export async function refreshInbox(): Promise<InboxItem[]> {
  const local = loadInbox()
  if (!isFirebaseConfigured) return local
  try {
    const { getCloudInbox } = await import('./firebaseCloud')
    const remote = await getCloudInbox()
    if (remote === null) return local
    const byId = new Map([...remote, ...local].map((item) => [item.id, item]))
    const merged = [...byId.values()]
    saveInbox(merged)
    return merged
  } catch { return local }
}

export async function saveInboxItem(item: InboxItem): Promise<void> {
  const items = loadInbox()
  saveInbox([...items.filter((existing) => existing.id !== item.id), item])
  if (isFirebaseConfigured) {
    try { const { putCloudInboxItem } = await import('./firebaseCloud'); await putCloudInboxItem(item) } catch { /* Keep the local inbox copy. */ }
  }
}
