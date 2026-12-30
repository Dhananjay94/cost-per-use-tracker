import { useRef, useState } from 'react'
import { Download, FileDown, FileUp, Pencil, Plus, Trash2, X } from 'lucide-react'
import type { Item, RoutineBundle } from '../types/models'
import { createBackup, createItemsCsv, restoreBackup, type WorthItBackup } from '../services/backups'
import { createId } from '../utils/ids'

function downloadFile(contents: string, filename: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([contents], { type: mime }))
  const link = document.createElement('a')
  link.href = url; link.download = filename; link.click()
  URL.revokeObjectURL(url)
}

export function SettingsPage({ items, bundles, userEmail, onRestore, onBundlesChange, onConnect, onDisconnect }: {
  items: Item[]
  bundles: RoutineBundle[]
  userEmail: string | null
  onRestore: (backup: WorthItBackup) => void
  onBundlesChange: (bundles: RoutineBundle[]) => void
  onConnect: () => void
  onDisconnect: () => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const [bundleForm, setBundleForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [bundleName, setBundleName] = useState('')
  const [bundleIcon, setBundleIcon] = useState('✨')
  const [bundleItemIds, setBundleItemIds] = useState<string[]>([])
  const exportJson = () => downloadFile(JSON.stringify(createBackup(), null, 2), `worthit-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json')
  const exportCsv = () => downloadFile(createItemsCsv(items), `worthit-items-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8')
  const importJson = async (file?: File) => {
    if (!file) return
    try {
      const content: unknown = JSON.parse(await file.text())
      if (!window.confirm('Restore this backup? It replaces the items and local logs currently stored on this device.')) return
      const restored = restoreBackup(content)
      onRestore(restored)
      setMessage(`Restored ${restored.items.length} items.`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not read this backup.')
    } finally {
      if (inputRef.current) inputRef.current.value = ''
    }
  }
  const startBundle = (bundle?: RoutineBundle) => {
    setEditingId(bundle?.id ?? null); setBundleName(bundle?.name ?? ''); setBundleIcon(bundle?.icon ?? '✨')
    setBundleItemIds(bundle?.itemIds ?? []); setBundleForm(true)
  }
  const saveBundle = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const bundle: RoutineBundle = { id: editingId ?? createId(), name: bundleName.trim(), icon: bundleIcon.trim() || '✨', itemIds: bundleItemIds, createdAt: bundles.find((entry) => entry.id === editingId)?.createdAt ?? new Date().toISOString() }
    onBundlesChange([...bundles.filter((entry) => entry.id !== bundle.id), bundle])
    setBundleForm(false)
  }

  return <section className="space-y-5"><div><p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-700">Preferences</p><h1 className="mt-1 text-2xl font-bold">Settings & data</h1></div>
    <article className="rounded-3xl bg-white p-5 shadow-sm"><h2 className="font-semibold">Data ownership</h2><p className="mt-1 text-sm text-slate-600">{import.meta.env.VITE_FIREBASE_PROJECT_ID ? userEmail ? `Signed in as ${userEmail}. Data is scoped to your Google account.` : 'Firebase is configured. Sign in to sync with your Google account.' : 'Local mode is active. Your data is stored in this browser on this device.'}</p><div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600"><span>{items.length} tracked {items.length === 1 ? 'item' : 'items'}</span>{import.meta.env.VITE_FIREBASE_PROJECT_ID && <button onClick={userEmail ? onDisconnect : onConnect} className="font-semibold text-emerald-700">{userEmail ? 'Sign out' : 'Sign in with Google'}</button>}</div></article>
    <article className="rounded-3xl bg-white p-5 shadow-sm"><h2 className="font-semibold">Backups</h2><p className="mt-1 text-sm text-slate-500">Keep a copy of your items, usage logs, and bundles.</p><div className="mt-4 grid grid-cols-1 gap-2"><button onClick={exportJson} className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 font-semibold text-white"><Download size={17} /> Export full JSON backup</button><button onClick={exportCsv} className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-3 font-semibold text-slate-700"><FileDown size={17} /> Export item summary CSV</button><button onClick={() => inputRef.current?.click()} className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-3 font-semibold text-slate-700"><FileUp size={17} /> Import JSON backup</button><input ref={inputRef} type="file" accept="application/json,.json" className="hidden" onChange={(event) => void importJson(event.currentTarget.files?.[0])} /></div>{message && <p role="status" className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">{message}</p>}</article>
    <article className="rounded-3xl bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><div><h2 className="font-semibold">Routine bundles</h2><p className="mt-1 text-sm text-slate-500">Log a set of manual items together.</p></div><button onClick={() => startBundle()} aria-label="Create routine bundle" className="rounded-xl bg-emerald-600 p-2.5 text-white"><Plus size={18} /></button></div>
      {bundleForm && <form onSubmit={saveBundle} className="mt-4 space-y-3 rounded-2xl bg-slate-50 p-4"><div className="flex items-center justify-between"><h3 className="font-semibold">{editingId ? 'Edit bundle' : 'New bundle'}</h3><button type="button" onClick={() => setBundleForm(false)} aria-label="Close bundle form" className="rounded-lg p-1 text-slate-500"><X size={17} /></button></div><div className="grid grid-cols-[4rem_1fr] gap-2"><label className="text-xs font-medium">Icon<input value={bundleIcon} onChange={(event) => setBundleIcon(event.target.value)} maxLength={8} className="field mt-1 text-center" /></label><label className="text-xs font-medium">Bundle name<input required value={bundleName} onChange={(event) => setBundleName(event.target.value)} className="field mt-1" placeholder="Gym session" /></label></div><p className="text-xs font-medium text-slate-600">Choose active manual items</p><div className="max-h-40 space-y-1 overflow-y-auto">{items.filter((item) => item.status === 'active' && item.trackingMode === 'manual').map((item) => <label key={item.id} className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-white"><input type="checkbox" checked={bundleItemIds.includes(item.id)} onChange={(event) => setBundleItemIds((current) => event.target.checked ? [...current, item.id] : current.filter((id) => id !== item.id))} />{item.name}</label>)}</div><button className="w-full rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white">Save bundle</button></form>}
      {bundles.length === 0 ? <p className="mt-4 text-sm text-slate-500">No bundles yet.</p> : <div className="mt-3 divide-y divide-slate-100">{bundles.map((bundle) => <div key={bundle.id} className="flex items-center justify-between gap-2 py-3"><span className="min-w-0"><span className="mr-2">{bundle.icon}</span><span className="font-medium">{bundle.name}</span><span className="ml-2 text-xs text-slate-400">{bundle.itemIds.length} items</span></span><span className="flex shrink-0 gap-1"><button onClick={() => startBundle(bundle)} aria-label={`Edit ${bundle.name}`} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><Pencil size={16} /></button><button onClick={() => onBundlesChange(bundles.filter((entry) => entry.id !== bundle.id))} aria-label={`Delete ${bundle.name}`} className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700"><Trash2 size={16} /></button></span></div>)}</div>}
    </article>
    <article className="rounded-3xl bg-white p-5 shadow-sm"><h2 className="font-semibold">Receipt inbox</h2><p className="mt-1 text-sm text-slate-500">Use the Gmail receipt sync script with the project and account IDs from your Firebase setup.</p><p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">Script: <code>scripts/gmail-receipt-sync.gs</code></p></article>
  </section>
}
