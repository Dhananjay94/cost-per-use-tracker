import type { Item, ItemCalculation, PortfolioCalculation } from '../types/models'

const DAY_MS = 86_400_000

function utcDayStart(value: string | Date): number {
  if (value instanceof Date) {
    return Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate())
  }
  const datePart = value.slice(0, 10)
  const [year, month, day] = datePart.split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

export function getTotalUses(item: Item, today: Date = new Date()): number {
  if (item.trackingMode === 'manual') return Math.max(0, Math.floor(item.manualUseCount))

  const end = item.status === 'retired' && item.retiredAt ? item.retiredAt : today
  const daysElapsed = Math.max(1, Math.floor((utcDayStart(end) - utcDayStart(item.purchaseDate)) / DAY_MS))
  switch (item.recurringFrequency ?? 'daily') {
    case 'daily': return daysElapsed
    case 'weekdays': return Math.max(1, Math.floor(daysElapsed * 5 / 7))
    case 'weekly': return Math.max(1, Math.floor(daysElapsed / 7))
    case 'monthly': return Math.max(1, Math.floor(daysElapsed / 30))
  }
}

export function getNetCost(item: Item): number {
  const maintenance = item.additionalCosts.reduce((total, cost) => total + cost.amount, 0)
  return Math.max(0, item.purchasePrice + maintenance - item.resaleValue)
}

export function getCostPerUse(netCost: number, totalUses: number): number {
  return totalUses === 0 ? netCost : netCost / totalUses
}

export function getFairUseProgressPercent(totalUses: number, fairUseTargetUses: number): number {
  if (fairUseTargetUses <= 0) return 100
  return Math.min(100, Math.max(0, totalUses / fairUseTargetUses * 100))
}

export function getBonusUses(totalUses: number, fairUseTargetUses: number): number {
  return Math.max(0, totalUses - fairUseTargetUses)
}

export function isDustCollector(item: Item, today: Date = new Date()): boolean {
  if (item.status !== 'active' || item.trackingMode !== 'manual') return false
  const referenceDate = item.lastUsedAt ?? item.purchaseDate
  const thresholdDays = item.lastUsedAt === null ? 14 : 30
  const ageDays = Math.floor((utcDayStart(today) - utcDayStart(referenceDate)) / DAY_MS)
  const uses = getTotalUses(item, today)
  return ageDays > thresholdDays && getFairUseProgressPercent(uses, item.fairUseTargetUses) < 100
}

export function calculateItem(item: Item, today: Date = new Date()): ItemCalculation {
  const totalUses = getTotalUses(item, today)
  const netCost = getNetCost(item)
  const target = item.fairUseTargetUses
  const rawFairUseProgressPercent = target <= 0 ? 100 : Math.max(0, totalUses / target * 100)
  const fairUseProgressPercent = Math.min(100, rawFairUseProgressPercent)
  const isFullyEfficient = totalUses >= target || netCost === 0
  const lifecycleLabel = item.status === 'retired'
    ? 'Retired'
    : isDustCollector(item, today)
      ? 'Dust Collector'
      : isFullyEfficient ? 'Hall of Fame' : 'Active'

  return {
    totalUses,
    netCost,
    costPerUse: getCostPerUse(netCost, totalUses),
    fairUseProgressPercent,
    rawFairUseProgressPercent,
    justifiedValue: netCost * fairUseProgressPercent / 100,
    bonusUses: getBonusUses(totalUses, target),
    isFullyEfficient,
    lifecycleLabel,
  }
}

export function calculatePortfolio(items: readonly Item[], today: Date = new Date()): PortfolioCalculation {
  const totals = items.reduce((result, item) => {
    const calculation = calculateItem(item, today)
    result.totalNetCost += calculation.netCost
    result.totalJustifiedValue += calculation.justifiedValue
    result.totalBonusUses += calculation.bonusUses
    result.totalResaleValue += item.resaleValue
    return result
  }, { totalNetCost: 0, totalJustifiedValue: 0, totalBonusUses: 0, totalResaleValue: 0 })
  return {
    ...totals,
    totalJustifiedValue: Math.min(totals.totalNetCost, totals.totalJustifiedValue),
    justifiedPercent: totals.totalNetCost === 0 ? 100 : Math.min(100, totals.totalJustifiedValue / totals.totalNetCost * 100),
  }
}

export function formatInr(value: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value)
}
