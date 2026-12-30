import { useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Item } from '../types/models'
import { calculateItem, calculatePortfolio, formatInr } from '../utils/calculations'

const COLORS = ['#059669', '#e2e8f0']

export function DashboardPage({ items, today }: { items: Item[]; today: Date }) {
  const portfolio = useMemo(() => calculatePortfolio(items, today), [items, today])
  const categories = useMemo(() => {
    const totals = new Map<string, { total: number; count: number }>()
    for (const item of items) {
      const previous = totals.get(item.category) ?? { total: 0, count: 0 }
      totals.set(item.category, { total: previous.total + calculateItem(item, today).fairUseProgressPercent, count: previous.count + 1 })
    }
    return [...totals.entries()].map(([category, value]) => ({ category, percent: Math.round(value.total / value.count) })).sort((a, b) => b.percent - a.percent)
  }, [items, today])
  const active = items.filter((item) => item.status === 'active')
  const ranked = active.map((item) => ({ item, cpu: calculateItem(item, today).costPerUse })).sort((a, b) => a.cpu - b.cpu)
  const recovered = items.reduce((sum, item) => sum + item.resaleValue, 0)
  const donutData = [{ name: 'Justified', value: portfolio.totalJustifiedValue }, { name: 'Unjustified', value: Math.max(0, portfolio.totalNetCost - portfolio.totalJustifiedValue) }]

  return <section className="space-y-5"><div><p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-700">Your portfolio</p><h1 className="mt-1 text-2xl font-bold">Dashboard</h1></div>
    <div className="grid grid-cols-2 gap-3"><article className="rounded-2xl bg-white p-4 shadow-sm"><p className="text-xs text-slate-500">Total net spent</p><p className="mt-1 text-xl font-bold">{formatInr(portfolio.totalNetCost)}</p></article><article className="rounded-2xl bg-white p-4 shadow-sm"><p className="text-xs text-slate-500">Money recovered</p><p className="mt-1 text-xl font-bold">{formatInr(recovered)}</p></article><article className="col-span-2 rounded-2xl bg-emerald-700 p-4 text-white shadow-sm"><p className="text-xs text-emerald-100">Total justified value</p><div className="mt-1 flex items-baseline justify-between"><p className="text-2xl font-bold">{formatInr(portfolio.totalJustifiedValue)}</p><p className="text-sm font-semibold text-emerald-100">{Math.round(portfolio.justifiedPercent)}% of net spent</p></div></article></div>
    <article className="rounded-3xl bg-white p-4 shadow-sm"><h2 className="font-semibold">Value justification</h2><div className="mt-3 h-56">{portfolio.totalNetCost > 0 ? <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={donutData} dataKey="value" nameKey="name" innerRadius={58} outerRadius={85} paddingAngle={2} stroke="none">{donutData.map((entry, index) => <Cell key={entry.name} fill={COLORS[index]} />)}</Pie><Tooltip formatter={(value) => formatInr(Number(value))} /></PieChart></ResponsiveContainer> : <div className="grid h-full place-items-center text-sm text-slate-500">Add items to see your portfolio breakdown.</div>}</div><div className="flex justify-center gap-5 text-xs text-slate-600"><span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-emerald-600" />Justified {formatInr(portfolio.totalJustifiedValue)}</span><span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-slate-200" />Remaining {formatInr(Math.max(0, portfolio.totalNetCost - portfolio.totalJustifiedValue))}</span></div></article>
    <article className="rounded-3xl bg-white p-4 shadow-sm"><h2 className="font-semibold">Category efficiency</h2>{categories.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">Category comparisons will appear here.</p> : <div className="mt-4 h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={categories} layout="vertical" margin={{ top: 0, right: 12, left: 12, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" horizontal={false} /><XAxis type="number" domain={[0, 100]} tickFormatter={(value: number) => `${value}%`} tick={{ fontSize: 11 }} /><YAxis type="category" dataKey="category" width={88} tick={{ fontSize: 11 }} /><Tooltip formatter={(value) => [`${value}%`, 'Average justified']} /><Bar dataKey="percent" fill="#059669" radius={[0, 6, 6, 0]} barSize={20} /></BarChart></ResponsiveContainer></div>}</article>
    <article className="rounded-3xl bg-white p-4 shadow-sm"><h2 className="font-semibold">Quick highlights</h2>{ranked.length === 0 ? <p className="mt-3 text-sm text-slate-500">Active items will appear here after you add them.</p> : <div className="mt-3 space-y-3">{ranked[0] && <div className="flex justify-between gap-3"><span><span className="block text-xs text-slate-500">Lowest CPU</span><span className="font-semibold">{ranked[0].item.name}</span></span><span className="self-end font-semibold text-emerald-700">{formatInr(ranked[0].cpu)}/use</span></div>}{ranked.length > 1 && <div className="flex justify-between gap-3 border-t border-slate-100 pt-3"><span><span className="block text-xs text-slate-500">Highest CPU</span><span className="font-semibold">{ranked[ranked.length - 1]?.item.name}</span></span><span className="self-end font-semibold text-slate-700">{formatInr(ranked[ranked.length - 1]?.cpu ?? 0)}/use</span></div>}</div>}</article>
  </section>
}
