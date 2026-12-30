import { useMemo, useState } from 'react'
import type { Item } from '../types/models'
import type { InboxItem } from '../types/models'
import { InboxPage } from './InboxPage'
import { calculateItem, formatInr, isDustCollector } from '../utils/calculations'

type ListView = 'Hall of Fame' | 'Dust Collectors' | 'Retired Archive' | 'Inbox'

export function ListsPage({ items, inboxItems, today, onSelect, onTrackReceipt, onDismissReceipt }: { items: Item[]; inboxItems: InboxItem[]; today: Date; onSelect: (item: Item) => void; onTrackReceipt: (item: InboxItem) => void; onDismissReceipt: (item: InboxItem) => void }) {
  const [view, setView] = useState<ListView>('Hall of Fame')
  const filtered = useMemo(() => {
    if (view === 'Inbox') return []
    if (view === 'Hall of Fame') return items.filter((item) => calculateItem(item, today).isFullyEfficient)
    if (view === 'Dust Collectors') return items.filter((item) => isDustCollector(item, today))
    return items.filter((item) => item.status === 'retired')
  }, [items, today, view])
  const tabs: ListView[] = ['Hall of Fame', 'Dust Collectors', 'Retired Archive', 'Inbox']

  return <section>
    <div className="mb-5"><p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-700">Lifecycle views</p><h1 className="mt-1 text-2xl font-bold">Your items</h1></div>
    <div className="mb-4 grid grid-cols-4 rounded-xl bg-slate-200/70 p-1">{tabs.map((tab) => <button key={tab} onClick={() => setView(tab)} className={`rounded-lg px-1 py-2 text-[10px] font-semibold sm:text-xs ${view === tab ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-600'}`}>{tab === 'Inbox' ? `Inbox${inboxItems.filter((entry) => entry.status === 'pending').length ? ` (${inboxItems.filter((entry) => entry.status === 'pending').length})` : ''}` : tab}</button>)}</div>
    {view === 'Inbox' ? <InboxPage items={inboxItems} onTrack={onTrackReceipt} onDismiss={onDismissReceipt} /> : filtered.length === 0 ? <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center"><p className="font-semibold text-slate-800">Nothing here yet</p><p className="mt-1 text-sm text-slate-500">Items will appear here as you track and use them.</p></div> : <div className="space-y-3">{filtered.map((item) => {
      const summary = calculateItem(item, today)
      return <button key={item.id} onClick={() => onSelect(item)} className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm"><div className="flex items-start justify-between gap-3"><span><span className="text-xs text-slate-500">{item.category}</span><span className="mt-0.5 block font-semibold text-slate-900">{item.name}</span></span><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${view === 'Dust Collectors' ? 'bg-amber-50 text-amber-800' : view === 'Retired Archive' ? 'bg-slate-100 text-slate-700' : 'bg-emerald-50 text-emerald-800'}`}>{view === 'Dust Collectors' ? 'Underused' : view === 'Retired Archive' ? item.retirementReason?.replace('_', ' ') ?? 'Retired' : 'Fully efficient'}</span></div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600"><span>{formatInr(summary.costPerUse)}/use</span><span>{summary.totalUses.toLocaleString('en-IN')} uses</span>{view === 'Hall of Fame' && summary.bonusUses > 0 && <span className="font-medium text-emerald-700">+{summary.bonusUses.toLocaleString('en-IN')} bonus uses</span>}{view === 'Retired Archive' && item.resaleValue > 0 && <span>Recovered {formatInr(item.resaleValue)}</span>}</div>
        {view === 'Dust Collectors' && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">Sell-it estimate at 50% of purchase price: final CPU {formatInr(Math.max(0, item.purchasePrice + item.additionalCosts.reduce((sum, cost) => sum + cost.amount, 0) - item.purchasePrice * 0.5) / Math.max(1, summary.totalUses))}/use</p>}
      </button>
    })}</div>}
  </section>
}
