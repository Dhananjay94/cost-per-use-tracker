# Project Specification: WorthIt — Personal Cost-Per-Use & Asset Lifecycle Tracker

> **Document Purpose:** This is the central technical specification and source of truth for AI coding agents and developers. Follow the architecture, data models, formulas, and phased roadmap strictly. Prioritize simplicity, zero-cost infrastructure, and 3-second frictionless mobile UX.

---

## 1. Product Philosophy & Core Objective

**WorthIt** is a personal, mobile-first Progressive Web App (PWA) designed to track the real-world value extracted from purchases. Instead of traditional expense tracking (which only records money spent), WorthIt tracks **Cost-Per-Use (CPU)** across an item's entire lifecycle—from purchase, through active use or repairs, to retirement or second-hand resale.

### Key UX Principles
1. **3-Second Logging Rule:** The home screen must prioritize instant `+1` logging for active manual items and one-tap **Routine Bundles**. Analytics and charts live on a separate tab.
2. **Passive Items Stay Silent:** Daily/always-on assets (refrigerator, TV, phone, mattress, subscriptions) auto-increment usage based on time elapsed—never forcing manual taps.
3. **Honest Lifecycle Math:** Net cost accounts for purchase price, maintenance/repair add-ons, and second-hand resale recovery.
4. **Personal-First, Zero-Cost:** Designed initially for a single user across multiple devices (Android phone + desktop) at **₹0/month**, with clean data isolation (`userId`) so it can be opened to public users later without a rewrite.

---

## 2. Tech Stack & Zero-Cost Architecture

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Frontend Framework** | React 18+ (Vite + TypeScript) | Fast builds, strict typing for financial math, easy PWA setup. |
| **Styling & UI** | Tailwind CSS + Lucide Icons | Rapid mobile-first UI, lightweight bundle. |
| **Charts** | Recharts (or Chart.js) | Clean, responsive donut/bar charts for the Dashboard. |
| **PWA Support** | `vite-plugin-pwa` | Installable on Android/iOS home screens, offline caching. |
| **Backend & Database** | Firebase Firestore (Spark Free Tier) | Real-time multi-device sync, offline persistence, **never pauses** on inactivity. |
| **Authentication** | Firebase Auth (Google Sign-In) | Instant cross-device sync and phone-change recovery. |
| **Hosting** | Cloudflare Pages (Free Tier) | Unlimited static requests, automatic GitHub deployments. |
| **Voice Input** | Browser Web Speech API (`SpeechRecognition`) | ₹0 native voice-to-text on Chrome/Android. |
| **E-Commerce Sync** | Google Apps Script (Gmail Parser) | ₹0 daily script parsing Amazon/Flipkart/Myntra/subscription receipts into an app Inbox. |

---

## 3. Core Mathematical Formulas (Strict Implementation)

All financial calculations must use exact, deterministic helper functions in `src/utils/calculations.ts`. Default currency is **INR (`₹`)**, configurable in settings.

### 3.1. Total Uses
* **Manual Mode (`trackingMode === 'manual'`):**
  $$\text{Total Uses} = \text{manualUseCount}$$
* **Recurring Mode (`trackingMode === 'recurring'`):**
  * Let $\text{endDate} = \text{status} === \text{'retired'} \text{ ? } \text{retiredAt} \text{ : } \text{today}$.
  * Let $\text{daysElapsed} = \max(1, \lfloor \text{endDate} - \text{purchaseDate} \rfloor \text{ in days})$.
  * Depending on `recurringFrequency`:
    * `'daily'`: $\text{Total Uses} = \text{daysElapsed}$
    * `'weekdays'`: $\text{Total Uses} = \max(1, \lfloor \text{daysElapsed} \times \frac{5}{7} \rfloor)$
    * `'weekly'`: $\text{Total Uses} = \max(1, \lfloor \frac{\text{daysElapsed}}{7} \rfloor)$
    * `'monthly'`: $\text{Total Uses} = \max(1, \lfloor \frac{\text{daysElapsed}}{30} \rfloor)$

### 3.2. Net Cost
Includes the original purchase price plus any logged maintenance/repair costs, minus any resale value recovered upon retirement:
$$\text{Net Cost} = \max\left(0, \; \text{purchasePrice} + \sum \text{additionalCosts} - \text{resaleValue}\right)$$

### 3.3. Cost-Per-Use (CPU)
* If $\text{Total Uses} === 0$: $\text{CPU} = \text{Net Cost}$ (displayed as `"₹{NetCost} (0 uses)"`).
* If $\text{Total Uses} > 0$:
  $$\text{CPU} = \frac{\text{Net Cost}}{\text{Total Uses}}$$

### 3.4. Fair Use Target & Justification Progress
Each item defines a `fairUseTargetUses` (e.g., 100 uses, or 1095 days for a 3-year appliance).
*Note: If the user enters a target ₹/use in the UI, convert and store it as `fairUseTargetUses = Math.ceil(purchasePrice / targetCostPerUse)`.*

* **Justification Ratio (Uncapped):**
  $$\text{Raw Progress} = \frac{\text{Total Uses}}{\text{fairUseTargetUses}}$$
* **Justification Percentage (Capped at 100% for Portfolio Math):**
  $$\text{Justification \%} = \min(100, \; \text{Raw Progress} \times 100)$$
* **Justified Value (in ₹):**
  $$\text{Justified Value} = \text{Net Cost} \times \frac{\text{Justification \%}}{100}$$
  *(Capping at 100% prevents one heavily used item from artificially masking unused impulse purchases in macro charts.)*
* **Bonus Uses:**
  $$\text{Bonus Uses} = \max(0, \; \text{Total Uses} - \text{fairUseTargetUses})$$
* **Is Fully Efficient ("Hall of Fame"):** `Total Uses >= fairUseTargetUses` (or `Net Cost === 0` via full resale recovery).

### 3.5. Dust Collector Criteria
An item is flagged as a **Dust Collector** if:
* `status === 'active'` AND `trackingMode === 'manual'` AND
* (`lastUsedAt` is older than 30 days, OR `lastUsedAt === null` and `purchaseDate` is older than 14 days) AND
* `Justification % < 100`.

---

## 4. Data Schema (TypeScript & Firestore)

All Firestore documents must be scoped under `users/{userId}/...` to guarantee clean multi-user readiness.

```typescript
// Collection: users/{userId}/items/{itemId}
export interface Item {
  id: string;
  name: string;
  category: 'Tech' | 'Appliances' | 'Wardrobe' | 'Gear' | 'Home' | 'Subscriptions' | 'Other';
  purchasePrice: number;         // Original price in INR
  purchaseDate: string;          // ISO date string (YYYY-MM-DD)
  
  // Tracking Configuration
  trackingMode: 'manual' | 'recurring';
  recurringFrequency?: 'daily' | 'weekdays' | 'weekly' | 'monthly';
  manualUseCount: number;        // Incremented on each manual log
  lastUsedAt: string | null;     // ISO timestamp of last manual log
  
  // Fair Use Target
  fairUseTargetUses: number;     // Target uses to reach 100% "Justified"
  
  // Lifecycle & Financials
  additionalCosts: Array<{
    id: string;
    amount: number;
    note: string;                // e.g., "Battery replacement", "Dry cleaning"
    date: string;
  }>;
  status: 'active' | 'retired';
  retiredAt?: string | null;     // ISO date string
  retirementReason?: 'sold' | 'worn_out' | 'broken' | 'donated' | 'lost' | null;
  resaleValue: number;           // Default 0; populated if sold second-hand
  
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// Collection: users/{userId}/usage_logs/{logId}
export interface UsageLog {
  id: string;
  itemId: string;
  timestamp: string;             // ISO timestamp
  source: 'manual_tap' | 'bundle' | 'voice';
  bundleId?: string;
}

// Collection: users/{userId}/bundles/{bundleId}
export interface RoutineBundle {
  id: string;
  name: string;                  // e.g., "Gym Session", "Office Day", "Weekend Trek"
  icon: string;                  // Emoji or Lucide icon name
  itemIds: string[];             // Active manual items to increment by +1
  createdAt: string;
}

// Collection: users/{userId}/inbox/{inboxId}
export interface InboxItem {
  id: string;
  rawTitle: string;              // Parsed from Gmail receipt
  price: number;
  purchaseDate: string;
  vendor: 'Amazon' | 'Flipkart' | 'Myntra' | 'Subscription' | 'Other';
  status: 'pending' | 'imported' | 'dismissed';
  createdAt: string;
}
```

### Category-Smart Fair Use Defaults (UI Presets)
When adding an item, pre-fill sensible defaults based on category (user can override):
* **Appliances:** `recurring` (daily), target = `1095` uses (3 years).
* **Tech:** `recurring` (daily), target = `730` uses (2 years).
* **Wardrobe:** `manual`, target = `50` uses.
* **Gear:** `manual`, target = `20` uses.
* **Subscriptions:** `recurring` (daily), target = `30` uses (or custom billing cycle).

---

## 5. UI Architecture & Screen Specifications

Use a **Bottom Navigation Bar** (4 tabs) for mobile ergonomics + a floating **Voice Mic / Quick Add** action button.

### Tab 1: Quick Log (Home Screen)
* **Top Section — Routine Bundles:** Horizontal scrollable pills (e.g., `🏋️ Gym`, `💻 Office`). Tapping a bundle increments all linked items by `+1` and shows a toast with an **Undo** button.
* **Main Grid — Active Manual Items:** Clean cards sorted by *Most Recently Used* or *Pinned*. Each card shows:
  * Item Name & Category badge
  * Current **Cost-Per-Use** (e.g., `₹42/use`)
  * Thin Justification Progress Bar (0–100%)
  * Large, thumb-friendly **`+1` Button** (tapping logs a use, triggers subtle haptic/visual feedback, and shows a 4-second **Undo** toast).
* **Collapsed Section — Active Recurring Items:** Hidden behind a collapsible accordion (`"Daily & Auto-Tracked (8)"`) so they don't clutter manual logging.

### Tab 2: Lists (Lifecycle Views)
Segmented control at the top switching between 4 views:
1. **Hall of Fame (Fully Efficient):** Active & retired items where `Justification % === 100%`. Highlights `Bonus Uses` and lowest CPU.
2. **Dust Collectors (Underused):** Active manual items untouched for 30+ days. Includes a **"Sell-It Advisor"** hint (e.g., *"Selling this for 50% drops your final cost to ₹X/use"*).
3. **Retired Archive:** All retired items showing final locked-in Net CPU, retirement reason badge, and resale amount recovered.
4. **Inbox (Pending Receipts):** Items pushed from the Gmail sync script with one-tap **Track** (opens pre-filled Add Modal) or **Dismiss**.

### Tab 3: Dashboard (Analytics & Charts)
* **Hero KPI Cards:**
  * Total Net Spent (`₹`)
  * Total Justified Value (`₹` & `%` of Total Net Spent)
  * Total Money Recovered via Resale (`₹`)
* **Chart 1 — Value Justification Donut:** Visual breakdown of `Justified Value` vs. `Remaining Unjustified Value`.
* **Chart 2 — Category Efficiency Bar Chart:** Horizontal bars comparing average Justification % per category (Tech, Wardrobe, Appliances, etc.).
* **Quick Highlights:** MVP Item (lowest CPU) & Highest Cost-Per-Use Active Item.

### Tab 4: Settings & Data
* Google Account status & Sign Out.
* **Manage Routine Bundles** (Create/Edit/Delete).
* **Data Ownership & Backups:**
  * **Export JSON** (full raw backup of items, logs, bundles).
  * **Export CSV** (spreadsheet-friendly item summary).
  * **Import JSON** (restore from backup).
* **Webhook / Inbox Setup Info:** Displays the user's personal endpoint/token for the Gmail Apps Script.

### Key Modals
* **Add / Edit Item Modal:** Name, Price, Date, Category (auto-applies preset), Tracking Mode toggle (`Manual` vs `Recurring`), Fair Use Target (toggle between *Target Uses* or *Target ₹/use*).
* **Item Detail & Lifecycle Sheet:** Full usage history, **Add Repair/Maintenance Cost** button, and **Retire Item** button (prompts for Reason + Resale Value if sold, previews final Net CPU before confirming).

---

## 6. Smart Capture Features

### 6.1. Voice Logging (Web Speech API)
* A floating microphone button on the Home screen invokes `window.SpeechRecognition || window.webkitSpeechRecognition`.
* **Intent 1 — Log Usage:** Phrases like *"Used running shoes"* or *"Gym session"*. Fuzzy-match against active `items` and `bundles` (using lightweight string similarity like Fuse.js). Auto-log `+1` with an Undo toast.
* **Intent 2 — Add Purchase:** Phrases like *"Bought jacket for 3500"* or *"Purchased blender 2200 rupees"*. Regex-extract item name and numeric price, then open the **Add Item Modal** pre-filled for 1-tap confirmation.

### 6.2. E-Commerce Receipt Sync (Google Apps Script)
Provide a standalone script file `scripts/gmail-receipt-sync.gs` in the repo with setup instructions:
* Runs on a daily time-driven trigger in the user's Google Account.
* Searches Gmail for unread/recent order confirmations from `amazon.in`, `flipkart.com`, `myntra.com`, and common subscription invoices.
* Extracts item title, price, and date via regex patterns.
* Writes parsed entries directly to Firestore (`users/{userId}/inbox`) via the Firestore REST API.

---

## 7. Phased Implementation Roadmap (For Coding Agents)

Execute in order. Do not skip ahead until the current phase compiles cleanly and passes basic verification.

* **Phase 1: Project Scaffold & Core Math**
  * Initialize Vite + React + TypeScript + Tailwind + `vite-plugin-pwa`.
  * Configure Firebase Auth (Google Sign-In) and Firestore with offline persistence enabled (`enableIndexedDbPersistence` / `persistentLocalCache`).
  * Implement and unit-test `src/utils/calculations.ts` (all formulas in Section 3).
* **Phase 2: Core CRUD & Quick Log UX**
  * Build Add/Edit Item Modal (Manual + Recurring modes, Category presets).
  * Build Tab 1 (Quick Log Home) with `+1` logging, Undo toast, and collapsible Recurring section.
  * Build Item Detail Sheet with **Add Repair Cost** and **Retire / Resale** flow.
* **Phase 3: Lists, Charts & Backups**
  * Build Tab 2 (Hall of Fame, Dust Collectors, Retired Archive).
  * Build Tab 3 (Dashboard with Recharts Donut + Category Bar charts and KPI cards).
  * Build Tab 4 (JSON/CSV Export & JSON Import).
* **Phase 4: Bundles, Voice & Gmail Inbox**
  * Implement Routine Bundles (CRUD + one-tap bulk logging).
  * Implement Web Speech API voice logging with Fuse.js fuzzy matching.
  * Add Inbox UI tab and provide `scripts/gmail-receipt-sync.gs`.

---

## 8. Agent Guardrails & Coding Standards
1. **Strict TypeScript:** No `any` types in data models or calculation utilities.
2. **Offline-First Resilience:** Ensure Firestore offline caching is enabled so `+1` taps work instantly even on weak mobile data.
3. **Optimistic UI:** Incrementing `+1` or logging a bundle must update the UI immediately without waiting for network round-trips.
4. **Clean Separation:** Keep all Firestore queries in `src/services/db.ts` and all math in `src/utils/calculations.ts` so the backend can be swapped cleanly in the future if needed.
5. **Currency Formatting:** Use `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })` for clean Indian Rupee formatting (e.g., `₹1,25,000`).