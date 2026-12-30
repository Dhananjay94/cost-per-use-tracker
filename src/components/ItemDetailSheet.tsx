import { useState } from 'react'
import { Archive, Pencil, Plus, X } from 'lucide-react'
import type { AdditionalCost, Item, RetirementReason } from '../types/models'
import { calculateItem, formatInr } from '../utils/calculations'
import { createId } from '../utils/ids'

const reasons: RetirementReason[] = ['sold', 'worn_out', 'broken', 'donated', 'lost']
const todayString = () => new Date().toISOString().slice(0, 10)

export function ItemDetailSheet({ item, today, onClose, onEdit, onSave }: { item: Item; today: Date; onClose: () => void; onEdit: () => void; onSave: (item: Item) => void }) {
  const [showMaintenance, setShowMaintenance] = useState(false)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [retiring, setRetiring] = useState(false)
  const [reason, setReason] = useState<RetirementReason>('sold')
  const [resale, setResale] = useState('0')
  const result = calculateItem(item, today)
  const retiringItem: Item = { ...item, status: 'retired', retiredAt: todayString(), retirementReason: reason, resaleValue: reason === 'sold' ? Number(resale) || 0 : 0 }
  const preview = calculateItem(retiringItem, today)
  const addCost = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const cost: AdditionalCost = { id: createId(), amount: Number(amount), note: note.trim(), date: todayString() }
    onSave({ ...item, additionalCosts: [...item.additionalCosts, cost], updatedAt: new Date().toISOString() })
    setAmount(''); setNote(''); setShowMaintenance(false)
  }

  return <div className="fixed inset-0 z-30 flex items-end justify-center bg-slate-950/40 sm:items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 pb-8 shadow-xl sm:rounded-3xl" role="dialog" aria-modal="true" aria-labelledby="detail-title">
      <div className="flex items-start justify-between"><div><p className="text-sm text-slate-500">{item.category} · {item.trackingMode === 'manual' ? 'Manual' : `Auto ${item.recurringFrequency ?? 'daily'}`}</p><h2 id="detail-title" className="mt-1 text-2xl font-bold">{item.name}</h2></div><button onClick={onClose} aria-label="Close details" className="rounded-full p-2 text-slate-500 hover:bg-slate-100"><X size={20} /></button></div>
      {item.photoBase64 && <img src={item.photoBase64} alt={`${item.name} photo`} className="mt-4 max-h-64 w-full rounded-2xl bg-slate-50 object-contain" />}
      <div className="mt-5 grid grid-cols-2 gap-3">{[['Cost per use', formatInr(result.costPerUse)], ['Total uses', result.totalUses.toLocaleString('en-IN')], ['Net cost', formatInr(result.netCost)], ['Fair-use progress', `${result.fairUseProgressPercent}%`]].map(([label, value]) => <div key={label} className="rounded-2xl bg-slate-50 p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-xl font-bold">{value}</p></div>)}</div>
      {item.additionalCosts.length > 0 && <div className="mt-5"><h3 className="font-semibold">Maintenance & repairs</h3>{item.additionalCosts.map((cost) => <div key={cost.id} className="mt-2 flex justify-between border-b border-slate-100 py-2 text-sm"><span>{cost.note} · {cost.date}</span><span className="font-medium">{formatInr(cost.amount)}</span></div>)}</div>}
      {showMaintenance && <form onSubmit={addCost} className="mt-5 space-y-3 rounded-2xl bg-slate-50 p-4"><h3 className="font-semibold">Add maintenance cost</h3><input required min="0.01" step="0.01" type="number" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} className="field" placeholder="Amount in ₹" /><input required value={note} onChange={(event) => setNote(event.target.value)} className="field" placeholder="e.g. Battery replacement" /><button className="w-full rounded-xl bg-slate-900 py-3 font-semibold text-white">Save cost</button></form>}
      {retiring && <div className="mt-5 space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4"><h3 className="font-semibold">Retire this item</h3><label className="block text-sm">Reason<select value={reason} onChange={(event) => setReason(event.target.value as RetirementReason)} className="field mt-1">{reasons.map((value) => <option value={value} key={value}>{value.replace('_', ' ')}</option>)}</select></label>{reason === 'sold' && <label className="block text-sm">Resale amount<input min="0" type="number" value={resale} onChange={(event) => setResale(event.target.value)} className="field mt-1" /></label>}<p className="text-sm text-slate-600">Final net cost: <strong>{formatInr(preview.netCost)}</strong> · CPU: <strong>{formatInr(preview.costPerUse)}</strong></p><div className="grid grid-cols-2 gap-2"><button onClick={() => setRetiring(false)} className="rounded-xl bg-white py-3 text-sm font-semibold">Cancel</button><button onClick={() => { onSave({ ...retiringItem, updatedAt: new Date().toISOString() }); setRetiring(false) }} className="rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white">Confirm retirement</button></div></div>}
      <div className="mt-5 grid grid-cols-2 gap-2"><button onClick={onEdit} className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-3 text-sm font-semibold"><Pencil size={16} /> Edit item</button><button onClick={() => setShowMaintenance((open) => !open)} className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-3 text-sm font-semibold"><Plus size={16} /> Add repair cost</button></div>{item.status === 'active' && !retiring && <button onClick={() => setRetiring(true)} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-100 py-3 text-sm font-semibold text-slate-700"><Archive size={16} /> Retire item</button>}
    </section>
  </div>
}
