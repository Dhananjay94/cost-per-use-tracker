import { describe, expect, it } from 'vitest'
import type { Item } from '../types/models'
import { calculateItem, calculatePortfolio, getCostPerUse, getNetCost, getTotalUses, isDustCollector } from './calculations'

const today = new Date('2025-02-01T12:00:00.000Z')

function makeItem(overrides: Partial<Item> = {}): Item {
  return {
    id: 'item-1', name: 'Test item', category: 'Other', purchasePrice: 1000,
    purchaseDate: '2025-01-01', trackingMode: 'manual', manualUseCount: 10,
    lastUsedAt: '2025-01-31T10:00:00.000Z', fairUseTargetUses: 20,
    additionalCosts: [], status: 'active', resaleValue: 0,
    createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-31T10:00:00.000Z',
    ...overrides,
  }
}

describe('getTotalUses', () => {
  it('returns the manual count, including zero', () => {
    expect(getTotalUses(makeItem({ manualUseCount: 0 }), today)).toBe(0)
    expect(getTotalUses(makeItem({ manualUseCount: 7 }), today)).toBe(7)
  })

  it('counts a recurring item bought today as at least one use', () => {
    const item = makeItem({ trackingMode: 'recurring', recurringFrequency: 'daily', purchaseDate: '2025-02-01' })
    expect(getTotalUses(item, today)).toBe(1)
  })

  it('applies each recurring frequency deterministically', () => {
    const item = makeItem({ trackingMode: 'recurring', purchaseDate: '2025-01-01' })
    expect(getTotalUses({ ...item, recurringFrequency: 'daily' }, today)).toBe(31)
    expect(getTotalUses({ ...item, recurringFrequency: 'weekdays' }, today)).toBe(22)
    expect(getTotalUses({ ...item, recurringFrequency: 'weekly' }, today)).toBe(4)
    expect(getTotalUses({ ...item, recurringFrequency: 'monthly' }, today)).toBe(1)
  })

  it('stops recurring uses at retiredAt', () => {
    const item = makeItem({ trackingMode: 'recurring', recurringFrequency: 'daily', status: 'retired', retiredAt: '2025-01-05' })
    expect(getTotalUses(item, today)).toBe(4)
  })
})

describe('financial calculations', () => {
  it('includes maintenance and subtracts resale, never going below zero', () => {
    const item = makeItem({ purchasePrice: 1000, resaleValue: 250, additionalCosts: [{ id: 'repair', amount: 300, note: 'Repair', date: '2025-01-10' }] })
    expect(getNetCost(item)).toBe(1050)
    expect(getNetCost(makeItem({ purchasePrice: 100, resaleValue: 150 }))).toBe(0)
  })

  it('returns net cost per use when use count is zero', () => {
    expect(getCostPerUse(900, 0)).toBe(900)
  })

  it('keeps fair use capped while preserving bonus uses', () => {
    const calculation = calculateItem(makeItem({ manualUseCount: 25, fairUseTargetUses: 20 }), today)
    expect(calculation.fairUseProgressPercent).toBe(100)
    expect(calculation.rawFairUseProgressPercent).toBe(125)
    expect(calculation.bonusUses).toBe(5)
    expect(calculation.lifecycleLabel).toBe('Hall of Fame')
  })

  it('counts resale recovery above purchase price as fully efficient', () => {
    const calculation = calculateItem(makeItem({ purchasePrice: 1000, resaleValue: 1200, manualUseCount: 0 }), today)
    expect(calculation.netCost).toBe(0)
    expect(calculation.isFullyEfficient).toBe(true)
    expect(calculation.costPerUse).toBe(0)
  })

  it('caps portfolio justified value and percentage at the total net cost', () => {
    const items = [
      makeItem({ id: 'used', purchasePrice: 100, manualUseCount: 200, fairUseTargetUses: 10 }),
      makeItem({ id: 'unused', purchasePrice: 900, manualUseCount: 0, fairUseTargetUses: 10 }),
    ]
    const result = calculatePortfolio(items, today)
    expect(result.totalNetCost).toBe(1000)
    expect(result.totalJustifiedValue).toBe(100)
    expect(result.justifiedPercent).toBe(10)
    expect(result.totalBonusUses).toBe(190)
  })
})

describe('Dust Collector classification', () => {
  it('uses 30 days after last use and 14 days when never used', () => {
    expect(isDustCollector(makeItem({ lastUsedAt: '2025-01-01T00:00:00.000Z' }), today)).toBe(true)
    expect(isDustCollector(makeItem({ lastUsedAt: '2025-01-02T00:00:00.000Z' }), today)).toBe(false)
    expect(isDustCollector(makeItem({ lastUsedAt: null, purchaseDate: '2025-01-17' }), today)).toBe(true)
  })

  it('does not classify retired, recurring, or fully justified items as dust collectors', () => {
    expect(isDustCollector(makeItem({ status: 'retired', lastUsedAt: '2025-01-01T00:00:00.000Z' }), today)).toBe(false)
    expect(isDustCollector(makeItem({ trackingMode: 'recurring', lastUsedAt: '2025-01-01T00:00:00.000Z' }), today)).toBe(false)
    expect(isDustCollector(makeItem({ manualUseCount: 20, lastUsedAt: '2025-01-01T00:00:00.000Z' }), today)).toBe(false)
  })
})
