import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import Fuse from 'fuse.js'
import { BarChart3, ChevronDown, CirclePlus, Home, List, Mic, Plus, RotateCcw, Settings } from 'lucide-react'
import { ItemDetailSheet } from './components/ItemDetailSheet'
import { ItemForm, type ItemFormValues } from './components/ItemForm'
import { ListsPage } from './components/ListsPage'
import { SettingsPage } from './components/SettingsPage'
import { createUsageLog, loadBundles, loadItems, removeUsageLog, saveBundles, saveItem, saveUsageLog } from './services/db'
import { isFirebaseConfigured } from './services/firebaseSettings'
import { connectGoogle, disconnectGoogle, observeAccount } from './services/account'
import { loadInbox, refreshInbox, saveInboxItem } from './services/inbox'
import type { WorthItBackup } from './services/backups'
import type { InboxItem, Item, RoutineBundle } from './types/models'
import type { SpeechWindow } from './types/speech'
import { calculateItem, formatInr } from './utils/calculations'
import { createId } from './utils/ids'

interface UndoState { itemsBefore: Item[]; logIds: string[]; message: string }
type AppTab = 'home' | 'lists' | 'dashboard' | 'settings'
const DashboardPage = lazy(() => import('./components/DashboardPage').then((module) => ({ default: module.DashboardPage })))
interface VoiceTarget { kind: 'item' | 'bundle'; id: string; name: string }

export default function App() {
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [formItem, setFormItem] = useState<Item | null | undefined>(undefined)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [showRecurring, setShowRecurring] = useState(false)
  const [toast, setToast] = useState<UndoState | null>(null)
  const [now, setNow] = useState(() => new Date())
  const [tab, setTab] = useState<AppTab>('home')
  const [bundles, setBundles] = useState<RoutineBundle[]>([])
  const [inboxItems, setInboxItems] = useState<InboxItem[]>(() => loadInbox())
  const [accountEmail, setAccountEmail] = useState<string | null>(null)
  const [formSeed, setFormSeed] = useState<Partial<ItemFormValues> | undefined>()
  const [trackingInboxId, setTrackingInboxId] = useState<string | null>(null)
  const [voiceListening, setVoiceListening] = useState(false)
  const [voiceMessage, setVoiceMessage] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let mounted = true
    const refresh = () => {
      void Promise.all([loadItems(), refreshInbox(), loadBundles()]).then(([loaded, inbox, routines]) => { if (mounted) { setItems(loaded); setInboxItems(inbox); setBundles(routines) } }).catch(() => undefined).finally(() => { if (mounted) setLoading(false) })
    }
    const stop = observeAccount((user) => { if (mounted) { setAccountEmail(user?.email ?? null); refresh() } })
    return () => { mounted = false; stop() }
  }, [])
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 60_000); return () => window.clearInterval(timer) }, [])
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(null), 4000); return () => window.clearTimeout(timer) }, [toast])
  useEffect(() => { if (!notice) return; const timer = window.setTimeout(() => setNotice(''), 3500); return () => window.clearTimeout(timer) }, [notice])

  const persist = useCallback((item: Item) => {
    setItems((current) => [...current.filter((existing) => existing.id !== item.id), item])
    void saveItem(item)
  }, [])
  const updateBundles = (next: RoutineBundle[]) => { setBundles(next); void saveBundles(next) }
  const restoreState = (backup: WorthItBackup) => { setItems(backup.items); setBundles(backup.bundles); void saveBundles(backup.bundles); backup.items.forEach((item) => { void saveItem(item) }) }
  const manualItems = useMemo(() => items.filter((item) => item.status === 'active' && item.trackingMode === 'manual').sort((a, b) => (b.lastUsedAt ?? b.purchaseDate).localeCompare(a.lastUsedAt ?? a.purchaseDate)), [items])
  const recurringItems = useMemo(() => items.filter((item) => item.status === 'active' && item.trackingMode === 'recurring'), [items])
  const detailItem = items.find((item) => item.id === detailId) ?? null

  const logUse = (item: Item) => {
    const timestamp = new Date().toISOString()
    const updated = { ...item, manualUseCount: item.manualUseCount + 1, lastUsedAt: timestamp, updatedAt: timestamp }
    const log = createUsageLog(item.id, timestamp)
    setItems((current) => current.map((entry) => entry.id === item.id ? updated : entry))
    setToast({ itemsBefore: [item], logIds: [log.id], message: `${item.name} logged` })
    void saveItem(updated)
    void saveUsageLog(log)
    if ('vibrate' in navigator) navigator.vibrate?.(12)
  }
  const logBundle = (bundle: RoutineBundle) => {
    const linked = bundle.itemIds.flatMap((id) => {
      const item = items.find((entry) => entry.id === id && entry.status === 'active' && entry.trackingMode === 'manual')
      return item ? [item] : []
    })
    if (linked.length === 0) { setVoiceMessage('This bundle has no active manual items.'); return }
    const timestamp = new Date().toISOString()
    const logs = linked.map((item) => ({ ...createUsageLog(item.id, timestamp), source: 'bundle' as const, bundleId: bundle.id }))
    const changed = linked.map((item) => ({ ...item, manualUseCount: item.manualUseCount + 1, lastUsedAt: timestamp, updatedAt: timestamp }))
    setItems((current) => current.map((item) => changed.find((entry) => entry.id === item.id) ?? item))
    changed.forEach((item) => { void saveItem(item) })
    logs.forEach((log) => { void saveUsageLog(log) })
    setToast({ itemsBefore: linked, logIds: logs.map((log) => log.id), message: `${bundle.name} logged · ${linked.length} items` })
    if ('vibrate' in navigator) navigator.vibrate?.(18)
  }
  const undo = () => {
    if (!toast) return
    setItems((current) => current.map((item) => toast.itemsBefore.find((before) => before.id === item.id) ?? item))
    toast.itemsBefore.forEach((item) => { void saveItem(item) })
    toast.logIds.forEach((id) => { void removeUsageLog(id) })
    setToast(null)
  }
  const saveForm = (values: ItemFormValues) => {
    const wasEditing = Boolean(formItem)
    const timestamp = new Date().toISOString()
    const item: Item = formItem ? {
      ...formItem, ...values, recurringFrequency: values.trackingMode === 'recurring' ? values.recurringFrequency : undefined, updatedAt: timestamp,
    } : {
      id: createId(), ...values, recurringFrequency: values.trackingMode === 'recurring' ? values.recurringFrequency : undefined,
      manualUseCount: 0, lastUsedAt: null, additionalCosts: [], status: 'active', resaleValue: 0, createdAt: timestamp, updatedAt: timestamp,
    }
    persist(item)
    if (values.trackingMode === 'recurring') setShowRecurring(true)
    setNotice(wasEditing ? `${item.name} updated.` : `${item.name} added.`)
    if (trackingInboxId) {
      const inbox = inboxItems.find((entry) => entry.id === trackingInboxId)
      if (inbox) { const imported = { ...inbox, status: 'imported' as const }; setInboxItems((current) => current.map((entry) => entry.id === imported.id ? imported : entry)); void saveInboxItem(imported) }
    }
    setTrackingInboxId(null); setFormSeed(undefined)
    setFormItem(undefined)
  }

  const startTrackingReceipt = (receipt: InboxItem) => {
    setFormSeed({ name: receipt.rawTitle, purchasePrice: receipt.price, purchaseDate: receipt.purchaseDate })
    setTrackingInboxId(receipt.id); setFormItem(null)
  }
  const dismissReceipt = (receipt: InboxItem) => {
    const dismissed = { ...receipt, status: 'dismissed' as const }
    setInboxItems((current) => current.map((entry) => entry.id === dismissed.id ? dismissed : entry))
    void saveInboxItem(dismissed)
  }

  const handleVoiceText = (transcript: string) => {
    setVoiceMessage('')
    const cleaned = transcript.trim()
    const purchase = cleaned.match(/^(?:i\s+)?(?:bought|purchased|got)\s+(.+?)(?:\s+(?:for|at)\s+|\s+)(?:₹|rs\.?\s*)?([\d,]+(?:\.\d+)?)(?:\s*(?:rupees|rs\.?|inr))?$/i)
    if (purchase) {
      const name = purchase[1]?.trim()
      const price = Number(purchase[2]?.replaceAll(',', ''))
      if (name && Number.isFinite(price)) { setFormSeed({ name, purchasePrice: price, purchaseDate: new Date().toISOString().slice(0, 10) }); setTrackingInboxId(null); setFormItem(null); setVoiceMessage(`Purchase ready: ${name}`); return }
    }
    const phrase = cleaned.replace(/^(?:i\s+)?(?:used|use|log|logged)\s+(?:my\s+)?/i, '').trim()
    const targets: VoiceTarget[] = [
      ...items.filter((item) => item.status === 'active' && item.trackingMode === 'manual').map((item) => ({ kind: 'item' as const, id: item.id, name: item.name })),
      ...bundles.map((bundle) => ({ kind: 'bundle' as const, id: bundle.id, name: bundle.name })),
    ]
    const match = new Fuse(targets, { keys: ['name'], threshold: 0.38, ignoreLocation: true }).search(phrase)[0]?.item
    if (!match) { setVoiceMessage(`I couldn’t match “${phrase}” to an item or bundle.`); return }
    if (match.kind === 'bundle') {
      const bundle = bundles.find((entry) => entry.id === match.id)
      if (bundle) { logBundle(bundle); setVoiceMessage(`Logged ${bundle.name}.`) }
    } else {
      const item = items.find((entry) => entry.id === match.id)
      if (item) { logUse(item); setVoiceMessage(`Logged ${item.name}.`) }
    }
  }

  const startVoice = () => {
    const speechWindow = window as SpeechWindow
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
    if (!Recognition) { setVoiceMessage('Voice input is unavailable in this browser.'); return }
    const recognition = new Recognition()
    recognition.lang = 'en-IN'; recognition.continuous = false; recognition.interimResults = false
    recognition.onresult = (event) => { const transcript = event.results[0]?.[0]?.transcript; if (transcript) handleVoiceText(transcript) }
    recognition.onerror = () => setVoiceMessage('Voice input could not start. Check microphone access and try again.')
    recognition.onend = () => setVoiceListening(false)
    try { setVoiceMessage(''); setVoiceListening(true); recognition.start() } catch { setVoiceListening(false); setVoiceMessage('Voice input could not start.') }
  }

  return <main className="mx-auto min-h-screen max-w-lg px-4 pb-28 pt-7 sm:px-5">
    {notice && <div role="status" className="fixed left-4 right-4 top-4 z-50 mx-auto max-w-lg rounded-2xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white shadow-lg">{notice}</div>}
    {tab === 'home' && <>
    <header className="mb-6 flex items-center justify-between"><div><p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700">WorthIt</p><h1 className="mt-1 text-2xl font-bold text-slate-900">Quick log</h1></div><button onClick={() => setFormItem(null)} className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm"><CirclePlus size={17} /> Add item</button></header>
    {!isFirebaseConfigured && <div className="mb-5 rounded-2xl border border-sky-100 bg-sky-50 px-4 py-3 text-sm text-sky-900">Local mode · your items are saved on this device.</div>}
    {tab === 'home' && bundles.length > 0 && <div className="mb-5"><p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Routine bundles</p><div className="flex gap-2 overflow-x-auto pb-1">{bundles.map((bundle) => <button key={bundle.id} onClick={() => logBundle(bundle)} className="shrink-0 rounded-full border border-emerald-100 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-800 shadow-sm">{bundle.icon} {bundle.name}</button>)}</div></div>}
    {tab === 'home' && voiceMessage && <div role="status" className="mb-4 rounded-xl bg-slate-100 px-3 py-2 text-sm text-slate-700">{voiceMessage}</div>}
    {loading ? <div className="rounded-3xl bg-white p-8 text-center text-slate-500">Loading your items…</div> : <>
      {manualItems.length > 0 ? <section aria-label="Manual items" className="space-y-3">{manualItems.map((item) => {
        const summary = calculateItem(item, now)
        return <article key={item.id} className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-start justify-between gap-3"><button onClick={() => setDetailId(item.id)} className="min-w-0 flex-1 text-left"><span className="text-xs font-medium text-slate-500">{item.category}</span><h2 className="truncate text-lg font-semibold text-slate-900">{item.name}</h2><span className="mt-1 block text-sm font-semibold text-slate-700">{formatInr(summary.costPerUse)}<span className="font-normal text-slate-400"> / use</span></span></button><button aria-label={`Log use of ${item.name}`} onClick={() => logUse(item)} className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-emerald-600 text-2xl font-medium text-white shadow-sm active:scale-95">+1</button></div><button onClick={() => setDetailId(item.id)} className="mt-3 block w-full text-left"><div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${summary.fairUseProgressPercent}%` }} /></div><div className="mt-1.5 flex justify-between text-xs text-slate-500"><span>{summary.fairUseProgressPercent}% justified</span><span>{summary.totalUses.toLocaleString('en-IN')} uses</span></div></button></article>
      })}</section> : <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center"><p className="font-semibold text-slate-800">Start with something you use</p><p className="mt-1 text-sm text-slate-500">Add an item to track its cost per use.</p><button onClick={() => setFormItem(null)} className="mt-4 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white">Add your first item</button></div>}
      <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white"><button onClick={() => setShowRecurring((open) => !open)} aria-expanded={showRecurring} className="flex w-full items-center justify-between px-4 py-4 text-left"><span className="font-semibold text-slate-800">Daily & auto-tracked <span className="font-normal text-slate-500">({recurringItems.length})</span></span><ChevronDown size={19} className={`text-slate-500 transition-transform ${showRecurring ? 'rotate-180' : ''}`} /></button>{showRecurring && <div className="border-t border-slate-100 px-4">{recurringItems.length === 0 ? <p className="py-4 text-sm text-slate-500">No recurring items yet.</p> : recurringItems.map((item) => { const summary = calculateItem(item, now); return <button key={item.id} onClick={() => setDetailId(item.id)} className="flex w-full items-center justify-between border-b border-slate-100 py-3 text-left last:border-0"><span><span className="block font-medium">{item.name}</span><span className="text-xs text-slate-500">Auto {item.recurringFrequency} · {summary.totalUses} uses</span></span><span className="text-sm font-semibold text-slate-700">{formatInr(summary.costPerUse)}/use</span></button> })}</div>}</section>
    </>}
    <div className="fixed bottom-20 right-4 z-10 flex gap-2 sm:right-[max(1.25rem,calc((100vw-32rem)/2))]"><button onClick={startVoice} aria-label={voiceListening ? 'Listening for voice command' : 'Voice log'} className={`grid h-12 w-12 place-items-center rounded-full text-white shadow-lg ${voiceListening ? 'animate-pulse bg-rose-600' : 'bg-slate-800'}`}><Mic size={20} /></button><button onClick={() => { setFormSeed(undefined); setTrackingInboxId(null); setFormItem(null) }} aria-label="Quick add item" className="grid h-12 w-12 place-items-center rounded-full bg-emerald-600 text-white shadow-lg"><Plus size={24} /></button></div>
    </>}
    {tab === 'lists' && <ListsPage items={items} inboxItems={inboxItems} today={now} onSelect={(item) => setDetailId(item.id)} onTrackReceipt={startTrackingReceipt} onDismissReceipt={dismissReceipt} />}
    {tab === 'dashboard' && <Suspense fallback={<div className="rounded-3xl bg-white p-8 text-center text-slate-500">Loading charts…</div>}><DashboardPage items={items} today={now} /></Suspense>}
    {tab === 'settings' && <SettingsPage items={items} bundles={bundles} userEmail={accountEmail} onBundlesChange={updateBundles} onRestore={restoreState} onConnect={() => { void connectGoogle().catch((error: unknown) => setVoiceMessage(error instanceof Error ? error.message : 'Google sign in failed.')) }} onDisconnect={() => { void disconnectGoogle() }} />}
    {toast && <div role="status" className="fixed bottom-20 left-4 right-20 z-20 flex items-center justify-between rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-xl sm:left-[max(1.25rem,calc((100vw-32rem)/2))]"><span>{toast.message}</span><button onClick={undo} className="flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-2 font-semibold"><RotateCcw size={14} /> Undo</button></div>}
    <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur"><div className="mx-auto grid max-w-lg grid-cols-4">{([{ id: 'home', label: 'Quick Log', icon: Home }, { id: 'lists', label: 'Lists', icon: List }, { id: 'dashboard', label: 'Dashboard', icon: BarChart3 }, { id: 'settings', label: 'Settings', icon: Settings }] as const).map(({ id, label, icon: Icon }) => <button key={id} onClick={() => setTab(id)} className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium ${tab === id ? 'text-emerald-700' : 'text-slate-500'}`} aria-current={tab === id ? 'page' : undefined}><Icon size={19} strokeWidth={tab === id ? 2.5 : 1.8} />{label}</button>)}</div></nav>
    {formItem !== undefined && <ItemForm item={formItem ?? undefined} seed={formSeed} onClose={() => { setFormItem(undefined); setFormSeed(undefined); setTrackingInboxId(null) }} onSave={saveForm} />}
    {detailItem && <ItemDetailSheet item={detailItem} today={now} onClose={() => setDetailId(null)} onEdit={() => { setFormItem(detailItem); setDetailId(null) }} onSave={(item) => { persist(item); setDetailId(item.id) }} />}
  </main>
}
