# ShopIt - Users Frontend Storefront

> **Direct Retail & Wholesale Marketplace for Nigeria**  
> High-performance Next.js App Router customer storefront connected to a native PHP + MySQL / TiDB Cloud REST API with zero mock data.

---

## Overview

The **ShopIt Users Frontend** provides customers and enterprise procurement officers with an interactive shopping platform for consumer groceries, office equipment, industrial tools, solar power systems, and everyday essentials. All pricing, currency standards, and taxes are strictly anchored in **Nigerian Naira (`₦`)**.

---

## Features & Modules

- **3D Isometric Interactive Hero Showcase (`HeroCommerce3DShowcase`)**:
  - Located on the right side of the hero section next to *"Quality goods..."*.
  - Built with pure CSS 3D transforms (`[perspective: 1400px]`, `[transform-style: preserve-3d]`) with live mouse-hover tilt responsiveness.
  - Interactive 3D layered ShopIt Cargo Crate cube with rendered front, right, and top faces with electric lime (`#e0ee56`) accents.
  - Floating verified metrics (Live verified catalog SKUs and active category hubs).
  - **Live Dispatch Ticker powered by Real Past Orders**: Directly queries recent orders from the database, cycling order numbers, destinations across Nigeria (`Ikeja`, `Wuse II`, `GRA Port Harcourt`, `Bodija`), item summaries, and delivery statuses.
- **Product Supply Intake Dates**:
  - Displays the exact date at which each product was added to supply on every product card in catalog and home views (`added 14 Oct 2024`).
  - Full product detail view features an **"Added to Supply"** audit specification row alongside real-time warehouse stock counts.
- **Dedicated In-App Legal & Policy Views**:
  - **Privacy Policy View**: Dynamic legal disclosure pulling corporate registration (`rc_number`), company name, HQ address, and contact points from live database settings.
  - **Delivery & Returns View**: Complete logistics breakdown covering Lagos 24–48h express dispatch, nationwide 2–5 day fulfillment, package inspection, and 7-day return guarantee.
  - **Smart Redirection**: If an external URL is configured in Admin Settings for `privacy_policy_url` or `delivery_returns_url`, clicking opens the destination in a new tab; otherwise, navigates smoothly to the in-app view.
- **Unified Bootstrap Architecture**:
  - Storefront hydrates settings, categories, products, platform stats, and past orders in a single round-trip via `GET /api/storefront/init.php`.
- **Zero Hardcoded Fallbacks**:
  - The storefront contains no hardcoded fallback strings or mock counts. Branding, contact details, social links, and count cards hydrate purely from the live API.
- **🇳🇬 Pure Naira Currency Standard**:
  - Multi-method checkout supporting direct Bank Transfer (with dynamic 30-minute virtual accounts), Debit Cards, and Corporate Invoicing with standard 7.5% Nigerian VAT.
- **Chained Growth & Referral System**:
  - Built-in referral codes (`?ref=CODE`) automatically applying 20% welcome discounts upon registration, with real-time countdown timers on active reward coupons.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript (Strict typing, 0 errors)
- **Styling**: Tailwind CSS with custom ShopIt palette (`#14212b` Navy Slate, `#e0ee56` Electric Lime, `#9a4e2c` Terracotta)
- **3D & Graphics**: Pure CSS 3D Transforms (`preserve-3d`, perspective projection, translateZ/rotateX/rotateY)
- **Icons**: Lucide React
- **Backend API**: PHP 8.x + MySQL / TiDB Cloud

---

## Getting Started

### 1. Prerequisites
- **Node.js**: v18+ installed
- **Backend API**: Running locally at `http://localhost/ecommerce-api` or on Render

### 2. Installation & Setup
```bash
cd "Users Frontend"
npm install
```

### 3. Running the Dev Server
```powershell
npm run dev
```
The application will start on **[http://localhost:3000](http://localhost:3000)**.

### 4. Production Build & Validation
```bash
npx tsc --noEmit     # Verify TypeScript types (0 errors)
npm run build        # Build optimized production bundle
npm run start        # Start production server
```

---

## Project Structure

```
Users Frontend/
├── app/
│   ├── globals.css         # Tailwind directives and theme variables
│   ├── layout.tsx          # Root layout, viewport, metadata, and SVG favicons
│   ├── page.tsx            # Main application controller with Hero 3D showcase, catalog, and views
│   └── icon.svg            # Branded vector favicon
├── components/
│   ├── StorefrontHeader.tsx # Responsive navigation, search, and dynamic branding
│   ├── StorefrontFooter.tsx # Dynamic links, company HQ, and policy redirection
│   └── ui/
│       └── skeleton.tsx    # Shimmer wave skeleton components
├── lib/
│   ├── api.ts              # Centralized fetch wrapper for backend REST API
│   ├── auth.ts             # Client-side session and auth storage
│   ├── settings.ts         # Zero-fallback empty defaults
│   ├── types.ts            # TypeScript interfaces (Product, Category, Order, RecentDispatch, SiteSettings)
│   └── utils.ts            # Currency formatter (`money()`) and helpers
├── package.json
└── tsconfig.json
```
