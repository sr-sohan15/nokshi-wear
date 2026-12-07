# Nokshi Wear (Nokshi Atelier)

A full-stack TypeScript e-commerce platform for **Nokshi Wear** (`NOKSHI ATELIER`), built with a multi-package architecture covering the customer storefront (`web`), executive ERP & merchandising dashboard (`admin`), and REST API backend (`server`).

---

## Tech Stack

* **Frontend (`web` & `admin`):** Next.js (App Router), TypeScript, Tailwind CSS, Framer Motion, Progressive Web App (PWA)
* **Backend (`server`):** Node.js, Express.js, TypeScript, MongoDB (Mongoose), Zod, JWT Authentication
* **AI Integration:** Groq API (`llama-3.1-8b-instant` / dynamic model routing) for bilingual customer styling chat & admin product drafting

---

## Key Features

### Customer Storefront (`web`)
* **Catalog & Discovery:** Product browsing, filtering, live search, category/collection views, and dynamic product detail pages (`product/[id]`).
* **Cart, Wishlist & Checkout:** Persistent shopping bag (`cart.tsx`) and wishlist (`wish.ts`), inside/outside Dhaka delivery calculation, promo/coupon validation, and payment options (`COD`, `bKash`, `Nagad`).
* **Account & Order Tracking:** Email/password & Google Sign-In authentication, forgot/reset password flows, order history tracking (`orders`), and store policy pages (`policy`).
* **Bilingual & PWA Ready:** Seamless Bangla/English localization (`i18n.tsx`), AI fashion assistant chat widget (`ChatWidget.tsx` + `/api/ai/chat`), toast notifications, and standalone PWA install prompt (`InstallPrompt.tsx`).

### Executive ERP Console (`admin`)
* **Secure Admin Gate (`AdminLoginGate.tsx`):** Role-verified admin authentication via email/password (with attempt lockout timer & reset flow) and Google Sign-In.
* **Dashboard Modules (`AdminDashboard.tsx` & `dashboard/*`):**
  * **Overview (`OverviewTab.tsx`):** Revenue metrics, AOV, inventory valuation, low-stock & review alerts, CSV exports, and AI executive insights.
  * **Orders & Dispatch (`OrdersTab.tsx`):** Order lifecycle management (`pending`, `confirmed`, `shipped`, `delivered`, `cancelled`), courier/tracking metadata, and printable invoices.
  * **Catalog & AI Studio (`CatalogTab.tsx`):** Product management, inline stock/status updates, bulk actions, and AI product drafting.
  * **Customers CRM (`CustomersTab.tsx`):** Buyer segmentation, order counts, LTV/AOV tracking, and quick contact actions.
  * **Operations (`OperationsTab.tsx`):** Live store settings, coupon management, review moderation, and security/audit logs.
* **PWA Install & Updates (`InstallPrompt.tsx`):** Standalone app install prompt (including iOS guidance) and service worker (`sw.js`) update support.

### REST API Backend (`server`)
* **Validated Config & Lifecycle (`config.ts`, `server.ts`):** Zod environment validation, MongoDB/Mongoose connection handling, graceful shutdown, and initial database seeding (`seed-winter.ts`).
* **Order & Inventory Engine (`order.route.ts`):** Atomic stock deduction on order creation, automatic stock restoration/re-deduction on cancellation/re-activation, order risk scoring, and notifications (`notify.ts`).
* **Domain Routes & Automation:** Modular routes for authentication, products, coupons, reviews, settings, AI, and scheduled automation (`auth.route.ts`, `product.route.ts`, `coupon.route.ts`, `review.route.ts`, `settings.route.ts`, `ai.route.ts`, `automation.route.ts`, `jobs.ts`).

---

## Project Structure

```text
nokshi-wear/
├── admin/                        # Next.js Admin ERP Console (Port 3001)
│   ├── app/
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── dashboard/
│   │   │   ├── CatalogTab.tsx
│   │   │   ├── CustomersTab.tsx
│   │   │   ├── OperationsTab.tsx
│   │   │   ├── OrdersTab.tsx
│   │   │   ├── OverviewTab.tsx
│   │   │   └── types.ts
│   │   ├── AdminDashboard.tsx
│   │   ├── AdminLoginGate.tsx
│   │   └── InstallPrompt.tsx
│   ├── lib/
│   │   ├── api.ts
│   │   └── types.ts
│   ├── public/
│   │   ├── icon-192.png
│   │   ├── icon-512.png
│   │   ├── manifest.json
│   │   └── sw.js
│   ├── next.config.ts
│   └── package.json
├── server/                       # Express + TypeScript + MongoDB API (Port 5000)
│   ├── src/
│   │   ├── data/
│   │   │   └── winter-products.json
│   │   ├── ai.route.ts
│   │   ├── app.ts
│   │   ├── auth.route.ts
│   │   ├── automation.route.ts
│   │   ├── claude.ts
│   │   ├── config.ts
│   │   ├── coupon.route.ts
│   │   ├── jobs.ts
│   │   ├── middleware.ts
│   │   ├── models.ts
│   │   ├── notify.ts
│   │   ├── order.route.ts
│   │   ├── product.route.ts
│   │   ├── review.route.ts
│   │   ├── seed-winter.ts
│   │   ├── server.ts
│   │   └── settings.route.ts
│   ├── .env.example
│   ├── tsconfig.json
│   └── package.json
├── web/                          # Next.js Customer Storefront (Port 3000)
│   ├── app/
│   │   ├── api/ai/chat/route.ts
│   │   ├── cart/page.tsx
│   │   ├── forgot/page.tsx
│   │   ├── login/page.tsx
│   │   ├── orders/page.tsx
│   │   ├── policy/page.tsx
│   │   ├── product/[id]/page.tsx
│   │   ├── reset/page.tsx
│   │   ├── wishlist/page.tsx
│   │   ├── error.tsx
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   ├── loading.tsx
│   │   ├── not-found.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── ChatWidget.tsx
│   │   ├── DynamicContactBlock.tsx
│   │   ├── Footer.tsx
│   │   ├── GoogleButton.tsx
│   │   ├── HeartIcon.tsx
│   │   ├── Hero.tsx
│   │   ├── InstallPrompt.tsx
│   │   ├── Navbar.tsx
│   │   ├── ProductCard.tsx
│   │   ├── ProductView.tsx
│   │   ├── Reveal.tsx
│   │   ├── ReviewDialog.tsx
│   │   └── Shop.tsx
│   ├── lib/
│   │   ├── api.ts
│   │   ├── cart.tsx
│   │   ├── i18n.tsx
│   │   ├── toast.tsx
│   │   ├── types.ts
│   │   ├── winterDemo.ts
│   │   └── wish.ts
│   ├── public/
│   │   ├── icon-192.png
│   │   ├── icon-512.png
│   │   └── manifest.json
│   ├── .env.example
│   ├── next.config.mjs
│   └── package.json
├── .gitignore
└── README.md
