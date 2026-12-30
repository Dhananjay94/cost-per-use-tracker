export type Category = 'Tech' | 'Appliances' | 'Wardrobe' | 'Gear' | 'Home' | 'Subscriptions' | 'Other'
export type TrackingMode = 'manual' | 'recurring'
export type RecurringFrequency = 'daily' | 'weekdays' | 'weekly' | 'monthly'
export type ItemStatus = 'active' | 'retired'
export type RetirementReason = 'sold' | 'worn_out' | 'broken' | 'donated' | 'lost'

export interface AdditionalCost {
  id: string
  amount: number
  note: string
  date: string
}

export interface Item {
  id: string
  name: string
  category: Category
  purchasePrice: number
  purchaseDate: string
  trackingMode: TrackingMode
  recurringFrequency?: RecurringFrequency
  manualUseCount: number
  lastUsedAt: string | null
  fairUseTargetUses: number
  additionalCosts: AdditionalCost[]
  status: ItemStatus
  retiredAt?: string | null
  retirementReason?: RetirementReason | null
  resaleValue: number
  photoBase64?: string
  notes?: string
  createdAt: string
  updatedAt: string
}

export type UsageSource = 'manual_tap' | 'bundle' | 'voice'
export interface UsageLog {
  id: string
  itemId: string
  timestamp: string
  source: UsageSource
  bundleId?: string
}

export interface RoutineBundle {
  id: string
  name: string
  icon: string
  itemIds: string[]
  createdAt: string
}

export type InboxVendor = 'Amazon' | 'Flipkart' | 'Myntra' | 'Subscription' | 'Other'
export type InboxStatus = 'pending' | 'imported' | 'dismissed'
export interface InboxItem {
  id: string
  rawTitle: string
  price: number
  purchaseDate: string
  vendor: InboxVendor
  status: InboxStatus
  createdAt: string
}

export type LifecycleLabel = 'Active' | 'Retired' | 'Hall of Fame' | 'Dust Collector'

export interface ItemCalculation {
  totalUses: number
  netCost: number
  costPerUse: number
  fairUseProgressPercent: number
  rawFairUseProgressPercent: number
  justifiedValue: number
  bonusUses: number
  isFullyEfficient: boolean
  lifecycleLabel: LifecycleLabel
}

export interface PortfolioCalculation {
  totalNetCost: number
  totalJustifiedValue: number
  justifiedPercent: number
  totalBonusUses: number
  totalResaleValue: number
}
