import { useState } from 'react'
import { X } from 'lucide-react'
import type { Category, Item, RecurringFrequency, TrackingMode } from '../types/models'
import { compressImage } from '../utils/imageCompression'

export const categories: Category[] = ['Tech', 'Appliances', 'Wardrobe', 'Gear', 'Home', 'Subscriptions', 'Other']
const frequencies: RecurringFrequency[] = ['daily', 'weekdays', 'weekly', 'monthly']
const presets: Record<Category, { mode: TrackingMode; frequency: RecurringFrequency; target: number }> = {
  Appliances: { mode: 'recurring', frequency: 'daily', target: 1095 },
  Tech: { mode: 'recurring', frequency: 'daily', target: 730 },
  Wardrobe: { mode: 'manual', frequency: 'daily', target: 50 },
  Gear: { mode: 'manual', frequency: 'daily', target: 20 },
  Home: { mode: 'manual', frequency: 'daily', target: 30 },
  Subscriptions: { mode: 'recurring', frequency: 'daily', target: 30 },
  Other: { mode: 'manual', frequency: 'daily', target: 30 },
}

export interface ItemFormValues {
  name: string
  category: Category
  purchasePrice: number
  purchaseDate: string
  trackingMode: TrackingMode
  recurringFrequency: RecurringFrequency
  fairUseTargetUses: number
  notes?: string
  photoBase64?: string
}

export function ItemForm({ item, seed, onClose, onSave }: { item?: Item; seed?: Partial<ItemFormValues>; onClose: () => void; onSave: (values: ItemFormValues) => void }) {
  const initialCategory = item?.category ?? 'Other'
  const initialPreset = presets[initialCategory]
  const [name, setName] = useState(seed?.name ?? item?.name ?? '')
  const [category, setCategory] = useState(initialCategory)
  const [purchasePrice, setPurchasePrice] = useState(seed?.purchasePrice !== undefined ? String(seed.purchasePrice) : item ? String(item.purchasePrice) : '')
  const [purchaseDate, setPurchaseDate] = useState(seed?.purchaseDate ?? item?.purchaseDate ?? new Date().toISOString().slice(0, 10))
  const [trackingMode, setTrackingMode] = useState(item?.trackingMode ?? initialPreset.mode)
  const [frequency, setFrequency] = useState(item?.recurringFrequency ?? initialPreset.frequency)
  const [target, setTarget] = useState(String(item?.fairUseTargetUses ?? initialPreset.target))
  const [targetMode, setTargetMode] = useState<'uses' | 'cost'>('uses')
  const [targetCost, setTargetCost] = useState('')
  const [notes, setNotes] = useState(item?.notes ?? '')
  const [photoBase64, setPhotoBase64] = useState(item?.photoBase64)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const [formError, setFormError] = useState('')
  const price = Number(purchasePrice) || 0
  const targetUses = targetMode === 'cost' ? Math.max(1, Math.ceil(price / Math.max(Number(targetCost) || 1, 0.01))) : Math.max(1, Number(target) || 1)
  const changeCategory = (nextCategory: Category) => {
    const preset = presets[nextCategory]
    setCategory(nextCategory); setTrackingMode(preset.mode); setFrequency(preset.frequency); setTarget(String(preset.target))
  }
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!name.trim()) { setFormError('Enter an item name.'); return }
    if (purchasePrice.trim() === '' || !Number.isFinite(price) || price < 0) { setFormError('Enter a valid purchase price.'); return }
    if (!purchaseDate) { setFormError('Choose a purchase date.'); return }
    if (targetMode === 'cost' && (!Number.isFinite(Number(targetCost)) || Number(targetCost) <= 0)) { setFormError('Enter a target cost per use greater than ₹0.'); return }
    if (targetMode === 'uses' && (!Number.isFinite(Number(target)) || Number(target) <= 0)) { setFormError('Enter a fair-use target of at least 1 use.'); return }
    setFormError('')
    onSave({ name: name.trim(), category, purchasePrice: price, purchaseDate, trackingMode, recurringFrequency: frequency, fairUseTargetUses: targetUses, notes: notes.trim() || undefined, photoBase64 })
  }
  const choosePhoto = async (file?: File) => {
    if (!file) return
    setPhotoBusy(true); setPhotoError('')
    try { setPhotoBase64(await compressImage(file)) }
    catch (error) { setPhotoError(error instanceof Error ? error.message : 'Could not process this photo.') }
    finally { setPhotoBusy(false) }
  }

  return <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/40 sm:items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="max-h-[94vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 pb-8 shadow-xl sm:rounded-3xl" role="dialog" aria-modal="true" aria-labelledby="item-form-title">
      <div className="mb-5 flex items-center justify-between"><h2 id="item-form-title" className="text-xl font-bold">{item ? 'Edit item' : 'Track a purchase'}</h2><button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-2 text-slate-500 hover:bg-slate-100"><X size={20} /></button></div>
      <form noValidate className="space-y-4" onSubmit={submit}>
        <label className="block text-sm font-medium">Item name<input autoFocus required value={name} onChange={(event) => setName(event.target.value)} className="field mt-1" placeholder="e.g. Running shoes" /></label>
        <div><span className="text-sm font-medium">Photo <span className="font-normal text-slate-400">(optional)</span></span><input type="file" accept="image/*" capture="environment" aria-label="Take or choose an item photo" onChange={(event) => void choosePhoto(event.currentTarget.files?.[0])} className="mt-2 block w-full text-sm text-slate-600 file:mr-3 file:rounded-xl file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:font-semibold file:text-slate-700" />{photoBusy && <p className="mt-2 text-xs text-slate-500">Compressing photo…</p>}{photoError && <p role="alert" className="mt-2 text-xs text-rose-700">{photoError}</p>}{photoBase64 && <div className="mt-3 flex items-start gap-3"><img src={photoBase64} alt="Item photo preview" className="h-20 w-20 rounded-xl object-cover" /><button type="button" onClick={() => { setPhotoBase64(undefined); setPhotoError('') }} className="rounded-lg px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50">Remove photo</button></div>}<p className="mt-1 text-xs text-slate-500">Compressed on this device to fit within 50 KB.</p></div>
        <div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Category<select value={category} onChange={(event) => changeCategory(event.target.value as Category)} className="field mt-1">{categories.map((value) => <option key={value}>{value}</option>)}</select></label><label className="text-sm font-medium">Purchase price<input required min="0" type="number" inputMode="decimal" value={purchasePrice} onChange={(event) => setPurchasePrice(event.target.value)} className="field mt-1" /></label></div>
        <label className="block text-sm font-medium">Purchase date<input required type="date" value={purchaseDate} onChange={(event) => setPurchaseDate(event.target.value)} className="field mt-1" /></label>
        <div><span className="text-sm font-medium">Usage tracking</span><div className="mt-2 grid grid-cols-2 rounded-xl bg-slate-100 p-1"><button type="button" onClick={() => setTrackingMode('manual')} className={`rounded-lg py-2 text-sm font-semibold ${trackingMode === 'manual' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500'}`}>Manual</button><button type="button" onClick={() => setTrackingMode('recurring')} className={`rounded-lg py-2 text-sm font-semibold ${trackingMode === 'recurring' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500'}`}>Recurring</button></div></div>
        {trackingMode === 'recurring' && <label className="block text-sm font-medium">Auto-use frequency<select value={frequency} onChange={(event) => setFrequency(event.target.value as RecurringFrequency)} className="field mt-1">{frequencies.map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}</select></label>}
        <div><div className="flex items-center justify-between"><span className="text-sm font-medium">Fair-use target</span><div className="flex rounded-lg bg-slate-100 p-0.5 text-xs"><button type="button" onClick={() => setTargetMode('uses')} className={`rounded-md px-2 py-1 ${targetMode === 'uses' ? 'bg-white shadow-sm' : 'text-slate-500'}`}>Uses</button><button type="button" onClick={() => setTargetMode('cost')} className={`rounded-md px-2 py-1 ${targetMode === 'cost' ? 'bg-white shadow-sm' : 'text-slate-500'}`}>₹/use</button></div></div>
          {targetMode === 'uses' ? <input aria-label="Target uses" required min="1" type="number" value={target} onChange={(event) => setTarget(event.target.value)} className="field mt-1" /> : <input aria-label="Target rupees per use" required min="0.01" step="0.01" type="number" value={targetCost} onChange={(event) => setTargetCost(event.target.value)} className="field mt-1" />}
          <p className="mt-1 text-xs text-slate-500">Stored target: {targetUses.toLocaleString('en-IN')} uses</p></div>
        <label className="block text-sm font-medium">Notes <span className="font-normal text-slate-400">(optional)</span><textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} className="field mt-1 resize-y" /></label>
        {formError && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{formError}</p>}
        <button type="submit" disabled={photoBusy} className="w-full rounded-2xl bg-emerald-600 py-3.5 font-semibold text-white disabled:opacity-50">{photoBusy ? 'Processing photo…' : item ? 'Save changes' : 'Add item'}</button>
      </form>
    </section>
  </div>
}
