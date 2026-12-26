# **TastyHub — Full-Stack E-Commerce Food Ordering & Delivery Ecosystem**

[![React](https://img.shields.io/badge/React-v19.0.0-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-v5.7_/_v5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PrimeReact](https://img.shields.io/badge/PrimeReact-v10.9-06B6D4?style=for-the-badge&logo=primereact&logoColor=white)](https://primereact.org/)
[![Node.js](https://img.shields.io/badge/Node.js-v20-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express.js-v5.1-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_v9-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Google Gemini AI](https://img.shields.io/badge/Google_Gemini-AI_Assistant-8E75C2?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev/)
[![Razorpay](https://img.shields.io/badge/Razorpay-Payment_Gateway-0C2340?style=for-the-badge&logo=razorpay&logoColor=white)](https://razorpay.com/)

**TastyHub** is an enterprise-grade, full-stack food ordering and delivery web application designed to deliver an intuitive, high-performance dining-at-home experience. Built around a modern emerald-and-white visual identity, TastyHub unifies three interconnected portals — **Customer Experience**, **Delivery Partner Ecosystem**, and **Enterprise Admin Suite** — backed by an AI-powered conversational dining assistant (**TastyBot**), real-time order tracking, multi-gateway payments, and live system telemetry.

---

## 📑 **Table of Contents**

- [Tech Stack & Architecture](#-tech-stack--architecture)
- [Key Features & Capabilities](#-key-features--capabilities)
  - [1. Customer Dining & E-Commerce Portal](#1-customer-dining--e-commerce-portal)
  - [2. TastyBot — AI Dining Assistant (Google Gemini)](#2-tastybot--ai-dining-assistant-google-gemini)
  - [3. Cart, Multi-Payment & Checkout Engine](#3-cart-multi-payment--checkout-engine)
  - [4. Delivery Partner Ecosystem & Executive Portal](#4-delivery-partner-ecosystem--executive-portal)
  - [5. Enterprise Admin & Operations Suite](#5-enterprise-admin--operations-suite)
  - [6. Real-Time System Telemetry & Diagnostics](#6-real-time-system-telemetry--diagnostics)
  - [7. Authentication, Sessions & Security Architecture](#7-authentication-sessions--security-architecture)
- [Architecture & Workflow Diagram](#-architecture--workflow-diagram)
- [Project Directory Structure](#-project-directory-structure)
- [Environment Configuration](#-environment-configuration)
- [Installation & Local Setup](#-installation--local-setup)
- [Quality Assurance & Verification](#-quality-assurance--verification)
- [Author](#-author)

---

## ⚡ **Tech Stack & Architecture**

TastyHub leverages an end-to-end TypeScript architecture across client and server to enforce strict type contracts, eliminate runtime exceptions, and provide rapid development cycles.

| Layer | Technology | Key Capabilities & Architectural Role |
|---|---|---|
| **Frontend SPA** | **React 19** & **Vite 6** | Fast Single-Page Application (SPA) with lightning-fast Hot Module Replacement (HMR), context-driven global state (`AuthContext`), and modular routing via `react-router-dom` v7. |
| **Type Safety** | **TypeScript 5.7 (Client) / 5.8 (Server)** | Strict compiler settings (`strict: true` across both `Client` and `Server`; `noUnusedLocals: true` and `noUnusedParameters: true` in `Client/tsconfig.app.json`). Clean ESLint setup in `Client`. |
| **UI Design System** | **PrimeReact 10, PrimeIcons & GSAP** | Accessible, responsive design system. Leverages `<DataTable>`, `<Dialog>`, `<Carousel>`, `<Timeline>`, `<Card>`, `<Tag>`, `<Rating>`, `<Toast>`, and `<Sidebar>` styled with emerald-green accents and GSAP micro-animations. |
| **AI Dining Assistant** | **Google Gemini AI (`@google/genai`)** | Powers **TastyBot** with contextual Retrieval-Augmented Generation (RAG) over dishes, active coupons, combos, user orders, and dietary preferences. |
| **Backend Framework** | **Node.js & Express 5** | RESTful API built on MVC architecture with TypeScript, Helmet security headers, strict CORS allowlists, anti-CSRF custom headers (`X-Requested-With`, `X-TH-Client`, `X-Request-Id`), request body sanitization, rate limiting (Redis with MongoDB fallback), and centralized production-safe error handling. |
| **Database & ODM** | **MongoDB & Mongoose 9 (`mongodb` v7)** | Distributed document database hosting Users, Sessions, Products, Carts, Orders, Combos, Coupons, Gift Cards, Reviews, Inquiries, and Telemetry. Atomic conditional updates prevent double-spend/replay races; unique sparse `paymentId` indexes protect payments. |
| **Authentication** | **HttpOnly Access & Rotating Refresh Tokens + Google OAuth 2.0** | Zero browser `localStorage`/`sessionStorage` token storage. Issues short-lived `15m` `HttpOnly` access JWTs (`type: 'access'`, `tokenVersion` revocation) plus rotating SHA-256-hashed `HttpOnly` refresh cookies (`POST /api/auth/refresh` with reuse detection), and Google Social Sign-In with `email_verified` and CSRF `state` verification. |
| **Payment Gateway** | **Razorpay SDK** | Real-time payment orders, server-side catalog price recalculation, amount verification (≤ 1 paisa rounding tolerance), and cross-endpoint payment replay protection across Orders and Gift Cards. |
| **Email Communications** | **Brevo SDK v6 (`@getbrevo/brevo`)** | Zero-dependency transactional email client for order updates, welcome onboarding, gift cards, inquiries, and SHA-256-hashed 6-digit OTP codes with one-time reset tokens. |
| **Push Notifications** | **Firebase Admin v14** | Modular Firebase Cloud Messaging integration (`firebase-admin/app`, `firebase-admin/messaging`) for order lifecycle alerts and scheduled deal notifications. |
| **Media Storage** | **Cloudinary SDK** | Cloud-based media storage for user avatars (with magic-byte image content signature verification against MIME spoofing) and menu/banner images (protocol-validated URLs). |
| **Backups** | **AES-256-GCM Encrypted Snapshots** | Automated scheduled & manual streaming gzip NDJSON backups encrypted at rest (`THENC1` format) with `BACKUP_ENCRYPTION_KEY`, stored on Google Drive or local disk (`Server/backups/`). |
| **Document Generation** | **jsPDF v4 & jspdf-autotable v5** | Client-side dynamic PDF compilation for itemized customer invoices and admin analytics reports. |
| **Data Visualization** | **Chart.js & react-chartjs-2** | Interactive multi-axis charts, telemetry graphs, and sales analytics across weekly, monthly, and yearly metrics. |

---

## 🌟 **Key Features & Capabilities**

### 1. Customer Dining & E-Commerce Portal

*   **Interactive Food Store & Catalog**:
    *   **MNC-Style Quick Filter Pills**: One-click toggles (e.g., *"Pure Veg"*, *"4.5+ Rating"*, *"Under ₹300"*, *"Non-Veg"*) for instant category filtering.
    *   **Advanced Filter Panel**: Expandable filter drawer with slider/number price ranges (`minPrice` / `maxPrice`), minimum star ratings, category filters, and sorting (price low-to-high, high-to-low, newest).
    *   **Unified Aspect-Ratio Cards**: Clean product cards with standardized 200px imagery, category tags, price discounts, ratings, and instant add-to-cart/wishlist triggers.
*   **Comprehensive Food Details Dialog**:
    *   Responsive **900px detail modal** available across Home, Store, New Arrivals, and Deals.
    *   Displays calorie metrics, allergen advisories, age recommendations, dashed amber ingredient tag grids, and authenticated customer reviews with star ratings.
*   **Wishlist & Favorites Suite**:
    *   Dedicated **Wishlist Page** (`/user/wishlist`) allowing users to save their favorite dishes.
    *   Responsive multi-column grid layout with smooth hover elevation, instant removal, and one-click transfer into the shopping cart.
*   **Order Tracking & Interactive Delivery Stepper**:
    *   **Horizontal Progress Stepper**: Built using PrimeReact `<Timeline>` with green progress indicators, active spinning loaders (`pi pi-spin pi-spinner`) for active cooking/transit steps, and assigned carrier cards.
    *   **Client-Side PDF Invoices**: Instant generation and download of formatted, printable tax invoices via `jspdf` and `jspdf-autotable`.
    *   **Order Cancellation & Instant Refund**: Cancel pending orders with instant refunds credited back to the customer's in-app wallet or source payment method.
*   **Customer Profile & Account Hub**:
    *   **Tabbed Dashboard**: 4 structured tabs for *Account Details*, *Order History*, *Gift Cards*, and *Dynamic Coupons*.
    *   **Profile Picture Management**: Upload custom avatar photos directly to Cloudinary with interactive camera button and spinner status feedback.
    *   **Saved Addresses**: Manage multiple shipping addresses that automatically pre-fill during checkout.
    *   **Security Actions**: Update password, review login sessions, and manage account preferences.

---

### 2. TastyBot — AI Dining Assistant (Google Gemini)

*   **Intelligent Conversational Agent**:
    *   Embedded floating chat widget available across all customer-facing routes with a personalized greeting teaser and animated toggle.
    *   Powered by the official **Google Gemini API** (`@google/genai`) to provide fast, context-aware culinary suggestions.
*   **Contextual Retrieval-Augmented Generation (RAG)**:
    *   Retrieves live catalog data: dishes, categories, spice levels, calorie counts, and ingredients.
    *   Injects active promotional coupons, limited-time combo deals, and frequently asked questions (FAQs).
    *   Understands authenticated customer context (current cart contents, recent order history, delivery addresses).
*   **Persistent Conversation History**:
    *   Maintains conversation continuity across page reloads via session storage for guests and MongoDB database persistence (`ChatHistory` collection) for authenticated users.
    *   Options to view, continue, or clear chat transcripts at any time.

---

### 3. Cart, Multi-Payment & Checkout Engine

*   **Smart Shopping Cart**:
    *   Persistent cart synchronized with MongoDB for authenticated customers and preserved across sessions.
    *   Quantity increment/decrement controls, real-time item subtotal updates, and empty state navigation.
*   **Multi-Method Payment & Checkout**:
    *   **Razorpay Online Payments**: Seamless credit/debit card, UPI, and NetBanking checkouts with cryptographic verification.
    *   **Cash on Delivery (COD)**: Pay upon food arrival.
    *   **In-App Wallet**: Redeem accumulated balances directly toward order totals.
    *   **Gift Card Application**: Apply 16-digit gift vouchers with instant balance deduction.
    *   **Promotional Coupons**: Auto-calculate percentage and flat discounts against minimum cart thresholds.
    *   **Free Delivery Calculator**: Dynamic delivery fee calculations with progress bar showing remaining amount required for free shipping (e.g., orders above ₹200).
*   **Celebration Experience**:
    *   Full-screen confetti explosion powered by `canvas-confetti` upon successful order placement.

---

### 4. Delivery Partner Ecosystem & Executive Portal

*   **Partner Landing & Onboarding Page (`/delivery`)**:
    *   Dedicated landing page showcasing partner benefits, weekly earning potential, flexible shifts, requirements, and an onboarding registration funnel.
*   **Real-Time Carrier Duty Control**:
    *   Toggle between **Online** and **Offline** states directly from the delivery dashboard to control order assignment availability.
*   **Active Transits & Fulfillment Pipeline**:
    *   Live queue of assigned delivery orders with customer delivery address, contact phone shortcut, and itemized food manifests.
    *   One-click delivery progress pipeline: `Accepted` ➔ `Preparing` ➔ `Pickup` ➔ `Out for Delivery` ➔ `Delivered`.
*   **Dynamic Earnings & Bank Payouts**:
    *   **Calculated Lifetime Earnings**: Dynamic calculation based on completed deliveries (`completedDeliveries * ₹30`).
    *   **Withdrawable Balance Ledger**: Automatically deducts pending and approved payouts in real time.
    *   **Bank Transfer Requests**: Structured payout dialog collecting Accountant Name, Account Number, and IFSC Code (enforcing a ₹100 minimum threshold).
    *   **Withdrawal History Table**: Track historical payout requests with color-coded status badges (`Pending`, `Approved`, `Rejected`).

---

### 5. Enterprise Admin & Operations Suite

*   **Executive Performance Analytics (`/admin/home`)**:
    *   Real-time revenue, order count, and customer metrics displayed through interactive **Chart.js** bar charts.
    *   Dual-axis layouts with custom bar dimensions (`barPercentage: 0.6`) across weekly, monthly, and yearly intervals.
*   **Order Operations Center (`/admin/ordermanagement`)**:
    *   Filter and search customer orders with real-time delivery status updates.
    *   Assign available delivery executives to incoming orders.
    *   Trigger order cancellations, process instant customer refunds, and generate PDF invoices on demand.
*   **Menu & Product Engineering (`/admin/productspage`)**:
    *   Full CRUD control over catalog items: add dish titles, descriptions, pricing, discount rates, high-res images, categories, calorie counts, and ingredient lists.
*   **Customer Relationship Management (CRM) (`/admin/customers`)**:
    *   Comprehensive customer directory displaying user profiles, registration dates, active orders, verification status, and wallet balances.
*   **Support Inquiries Desk (`/admin/inquiries`)**:
    *   Review customer inquiries submitted via the Contact page.
    *   Filter inquiries by resolution state and send direct email/in-app responses back to the customer.
*   **Delivery Partner Management (`/admin/delivery`)**:
    *   Review, approve, and manage delivery partner accounts.
    *   Process carrier bank withdrawal requests (`Pending`, `Approved`, `Rejected`).
*   **Promotions & Deals Hub**:
    *   **Dynamic Coupons & Discounts (`/admin/coupons`)**: Tabbed hub (`?tab=coupons` / `?tab=discounts`) to create promo codes with percentage discounts, minimum cart thresholds, expiry dates, and catalog-level discounts.
    *   **Combo Deals (`/admin/combodeals`)**: Bundle multiple dishes into limited-time feast packages with access limits and expiration countdowns.
    *   **Gift Cards Management (`/admin/giftcards`)**: Issue and track custom gift voucher batches.
*   **Dining & Banners Operations (`/admin/restaurants`)**:
    *   Tabbed management (`?tab=restaurants` / `?tab=banners`) to manage featured partner restaurants and dynamic hero promotional banners.
*   **Database Backup & Restore (`/admin/backup`)**:
    *   Trigger manual streaming gzip NDJSON backups (AES-256-GCM encrypted at rest when `BACKUP_ENCRYPTION_KEY` is configured), manage scheduled backups, browse Google Drive or local snapshots, and restore selected collections.
*   **Live Admin Notifications Drawer**:
    *   Slide-out drawer polling every 30 seconds for real-time alerts on new orders and carrier withdrawal requests with unread counters and 1-click "Mark as Read".

---

### 6. Real-Time System Telemetry & Diagnostics

Accessible to administrators at `/admin/systemstats`, this module provides live operational health metrics:

*   **System Health Monitor**: Live statuses for API availability, MongoDB database connectivity, and round-trip ping latency (in ms).
*   **API Traffic & Throughput Analytics**:
    *   Total requests handled, currently active requests, and HTTP status code distribution (2xx, 3xx, 4xx, 5xx).
    *   Response time metrics: Average, minimum, and maximum latency across all requests.
    *   Endpoint profiling table identifying request volume, average latency, and error counts per route.
*   **MongoDB Diagnostics**:
    *   Collection statistics, document counts (Users, Products, Orders, Restaurants), raw data size, index size, and average object footprint.
*   **Real-Time Request Stream**:
    *   Live feed of recent HTTP requests detailing HTTP method, path, response status code, latency (ms), client IP address, and timestamp.

---

### 7. Authentication, Sessions & Security Architecture

*   **Role-Based Access Control (RBAC) & Route Guards**:
    *   Strict backend middleware (`protect` + `authorizeRoles`) separating `user`, `admin`, and `delivery_executive` roles, plus resource-ownership checks on orders, cart, favorites, reviews, and notifications.
    *   Frontend route guard allowing direct access to `/`, `/user/home`, `/user/auth`, `/auth/callback`, `/admin*`, and `/delivery*`, protecting customer account routes, and showing a custom centered 404 page (`/not_found.jpg`) for any unavailable URL.
*   **HttpOnly Short-Lived Access Token + Rotating Refresh Token**:
    *   No JWTs or remember tokens are ever stored in `localStorage` or `sessionStorage`, and tokens are never returned in JSON auth responses.
    *   Short-lived `15m` `HttpOnly` access JWTs (`HS256`, `type: 'access'`, `tokenVersion` revocation) paired with SHA-256-hashed rotating `HttpOnly` refresh cookies (`path: '/api/auth'`) with automatic single-flight Axios refresh and reuse revocation.
    *   Logout, password updates, password resets, and account deactivation immediately increment `tokenVersion` and clear active `UserSession` records.
*   **CSRF & Injection Defense**:
    *   Custom headers (`X-Requested-With: TastyHub`, `X-TH-Client: web`, `X-Request-Id`) enforced on state-changing browser API requests after CORS preflight.
    *   `SanitizeMiddleware` strips MongoDB `$*` operator keys, dotted keys, and prototype-pollution keys (`__proto__`, `constructor`, `prototype`) from request bodies.
    *   Content Security Policy (CSP), HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` configured in `Client/vercel.json`, plus Helmet on Express.
*   **Hardened OTP, Password Reset & Uploads**:
    *   6-digit OTPs are hashed with SHA-256, rate-limited with resend caps, and verified with timing-safe comparisons. Password resets require a cryptographically random one-time `resetToken`.
    *   Profile image uploads verify real magic-byte file signatures (JPEG, PNG, GIF, WEBP) to prevent MIME-type spoofing.
    *   Production builds disable source maps (`sourcemap: false`), strip `debugger`/`console.log`/`console.debug`/`console.info`, and disable `__REACT_DEVTOOLS_GLOBAL_HOOK__`.
*   **Encrypted Database Backups**:
    *   Streaming gzip NDJSON snapshots encrypted at rest with AES-256-GCM (`BACKUP_ENCRYPTION_KEY`) and path-traversal filename validation.
*   **Google OAuth 2.0 Integration**:
    *   Authorization code flow with per-session CSRF `state` verification on the client and `email_verified` verification on the backend.
*   **One-Click Evaluator Guest Account**:
    *   Instant **"Login as Guest Customer"** button using a cryptographically random password (direct password login blocked). Demo wallet auto-refill is enabled only in non-production environments.
*   **Automated Security CI**:
    *   GitHub Actions (`.github/workflows/ci.yml`) runs Client lint/build, Server TypeScript build, and an enforcing `npm audit --audit-level=high` job on every push and pull request to `main`.

---

## 🏛️ **Architecture & Workflow Diagram**

```mermaid
flowchart TD
    subgraph ClientLayer ["Frontend Client (React 19 + TypeScript + PrimeReact)"]
        CP["Customer Portal\n(Store, Cart, Profile, Wishlist)"]
        TB["TastyBot AI\n(Gemini RAG Assistant)"]
        DP["Delivery Portal\n(Duty, Transits, Payouts)"]
        AP["Admin Operations\n(Orders, CRM, Analytics, Telemetry)"]
    end

    subgraph ServerLayer ["Backend API (Node.js + Express + TypeScript)"]
        MW["Middleware\n(RBAC, Rate Limiting, Sanitization, Metrics)"]
        AC["Auth & Session Controller"]
        OC["Order & Cart Controller"]
        CC["Gemini Chat Controller"]
        DC["Delivery Controller"]
        TC["System Telemetry Controller"]
    end

    subgraph ExternalServices ["External Services & Cloud Infrastructure"]
        MDB[("MongoDB Atlas\n(Data, Sessions, Telemetry)")]
        GEMINI["Google Gemini API\n(@google/genai)"]
        RP["Razorpay Gateway\n(Payments & Webhooks)"]
        CLD["Cloudinary CDN\n(Image Storage)"]
        BRV["Brevo SDK\n(Transactional Emails & OTP)"]
    end

    CP -->|HTTP / Cookies| MW
    TB -->|Prompt & History| CC
    DP -->|Duty & Payouts| DC
    AP -->|Management & Stats| MW

    MW --> AC & OC & DC & TC
    CC --> GEMINI
    OC --> RP
    AC --> BRV
    AC --> CLD
    AC & OC & DC & TC --> MDB
```

---

## 📁 **Project Directory Structure**

```
TastyHub-E-Commerce-Website/
├── .github/
│   └── workflows/
│       └── ci.yml                      # CI workflow (Client lint/build, Server build, npm audit)
├── Client/                             # React 19 Frontend Application
│   ├── public/                         # Public static assets, banners, logo.png & not_found.jpg
│   ├── src/
│   │   ├── Components/                 # Reusable UI components
│   │   │   ├── Skeletons/              # Loading skeleton primitives & page skeletons
│   │   │   ├── AdminLayout.tsx         # Collapsible sidebar admin dashboard layout
│   │   │   ├── ChatbotWidget.tsx       # TastyBot AI assistant floating widget
│   │   │   ├── FoodNavbar.tsx          # Main navigation with ticker & cart count
│   │   │   ├── FoodFooter.tsx          # Footer with social & quick links
│   │   │   ├── GoogleCallback.tsx      # Google OAuth 2.0 callback handler
│   │   │   └── ProtectedRoute.tsx      # Role-based route authorization guard
│   │   ├── context/                    # React Context (AuthContext)
│   │   ├── Pages/                      # Application route pages
│   │   │   ├── Admin/                  # Analytics, Orders, Products, CRM, Inquiries, Delivery,
│   │   │   │                           # Coupons, Combos, Gift Cards, Restaurants, System Stats, Backup
│   │   │   ├── Customer/               # Home, Store, Cart, Checkout, Wishlist, Profile, Combos,
│   │   │   │                           # Deals, Gift Cards, New Arrivals, FAQ, Contact, Policies, 404
│   │   │   └── Delivery/               # Partner Landing, Auth & Dashboard
│   │   ├── styles/                     # Global stylesheet definitions & landing design tokens
│   │   ├── types/                      # TypeScript interface declarations
│   │   ├── utils/                      # adminCardAnimations, dateFormatter & securityHeaders
│   │   ├── App.tsx                     # Main router and toast container
│   │   └── main.tsx                    # React DOM root mounting
│   ├── eslint.config.js                # ESLint flat config with TypeScript rules
│   ├── package.json                    # Frontend dependencies & scripts
│   ├── tsconfig.app.json               # Frontend TypeScript compiler options
│   ├── tsconfig.node.json              # Vite/Node TypeScript compiler options
│   ├── vercel.json                     # Vercel security headers (CSP, HSTS) & SPA rewrites
│   └── vite.config.ts                  # Vite build configuration
│
├── Server/                             # Node.js + Express 5 Backend Application
│   ├── src/
│   │   ├── Config/                     # MongoDB connection (Database_Connection.ts) & FAQ seeding (SeedFAQs.ts)
│   │   ├── Controller/                 # Request handlers
│   │   │   ├── AdminAnalyticsController.ts
│   │   │   ├── AdminNotification.ts
│   │   │   ├── AuthController.ts       # Sign-in, sign-up, Google OAuth, OTP & session cookies
│   │   │   ├── BackupController.ts     # Manual & scheduled database backup/restore handlers
│   │   │   ├── Cart_ItemsController.ts
│   │   │   ├── ChatController.ts       # Google Gemini AI contextual RAG engine
│   │   │   ├── DeliveryController.ts   # Carrier status, orders, lifetime earnings & payouts
│   │   │   ├── FavoritesController.ts
│   │   │   ├── InquiryController.ts
│   │   │   ├── NotificationController.ts
│   │   │   ├── OfferBannerController.ts
│   │   │   ├── OrderController.ts      # Checkout, lifecycle status & refunds
│   │   │   ├── ProductsControllers.ts  # Product catalog management
│   │   │   ├── PromoController.ts      # Coupons, discounts, combos & gift cards
│   │   │   ├── RestaurantController.ts
│   │   │   ├── ReviewController.ts
│   │   │   └── SystemStatsController.ts# API latency, requests & database health metrics
│   │   ├── Middleware/                 # AuthMiddleWare, MetricsMiddleware, RateLimitMiddleware, SanitizeMiddleware
│   │   ├── Models/                     # 23 Mongoose document schemas (Users, Orders, Products, etc.)
│   │   ├── Routes/                     # 18 REST route modules (incl. Razorpay_payment.ts, BackupRoutes.ts)
│   │   ├── Types/                      # Backend TypeScript interfaces & Express type augmentations
│   │   ├── Utils/                      # EmailService, MetricsTracker, cloudBackupService, firebaseAdmin,
│   │   │                               # googleDriveBackup, jwt, security & sessionHelper
│   │   └── index.ts                    # Express app initialization & server entrypoint
│   ├── package.json                    # Backend dependencies & scripts
│   └── tsconfig.json                   # Backend TypeScript compiler options
│
└── README.md                           # Project documentation
```

---

## ⚙️ **Environment Configuration**

Before running the application, configure your environment variables in both the `Server` and `Client` directories.

### 1. Server Configuration (`Server/.env`)

```env
# Server Runtime
PORT=3000
NODE_ENV=production
FRONTEND_URL=https://your-frontend-domain.com

# Database
MONGO_URI=your_mongodb_atlas_connection_string

# Authentication, Sessions & Backup Encryption
JWT_SECRET=your_cryptographically_random_secret_at_least_32_chars
JWT_EXPIRE=7d
ACCESS_TOKEN_EXPIRE=15m
COOKIE_EXPIRE=30
BACKUP_ENCRYPTION_KEY=your_64_hex_char_backup_encryption_key
ADMIN_EMAIL=admin@tastyhub.com

# Custom API Security Headers (must match Client VITE_* values)
REQUESTED_WITH_HEADER=X-Requested-With
REQUESTED_WITH_VALUE=TastyHub
CLIENT_HEADER=X-TH-Client
CLIENT_HEADER_VALUE=web
REQUEST_ID_HEADER=X-Request-Id
REMEMBER_TOKEN_HEADER=X-Remember-Token

# Optional Redis store for distributed rate limiting (falls back to MongoDB store if unset)
REDIS_URL=

# Google OAuth 2.0 (Social Sign-In)
GOOGLE_LOGIN_CLIENT_ID=your_google_oauth_client_id
GOOGLE_LOGIN_CLIENT_SECRET=your_google_oauth_client_secret
GOOGLE_REDIRECT_URI=https://your-frontend-domain.com

# Google Gemini AI (TastyBot Assistant)
GEMINI_API_KEY=your_gemini_api_key

# Razorpay Payment Gateway
RAZORPAY_API_KEY=your_razorpay_key_id
RAZORPAY_SECRET_KEY=your_razorpay_key_secret

# Cloudinary (Media Storage)
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

# Brevo Transactional Emails & OTP
BREVO_API_KEY=your_brevo_api_key
BREVO_FROM_EMAIL=no-reply@tastyhub.com
BREVO_FROM_NAME=TastyHub

# Google Drive Automated Backups (Optional)
GOOGLE_DRIVE_FOLDER_ID=your_google_drive_folder_id
GOOGLE_DRIVE_REFRESH_TOKEN=your_google_drive_refresh_token
GOOGLE_DRIVE_CLIENT_ID=your_google_drive_client_id
GOOGLE_DRIVE_CLIENT_SECRET=your_google_drive_client_secret
BACKUP_AUTO_ENABLED=true
BACKUP_CRON_SCHEDULE="0 2 * * *"
BACKUP_RETENTION_COUNT=14
```

### 2. Client Configuration (`Client/.env`)

```env
VITE_BACKEND_URL=https://your-backend-domain.com
VITE_GOOGLE_CLIENT_ID=your_google_oauth_client_id
VITE_REQUESTED_WITH_HEADER=X-Requested-With
VITE_REQUESTED_WITH_VALUE=TastyHub
VITE_CLIENT_HEADER=X-TH-Client
VITE_CLIENT_HEADER_VALUE=web
VITE_REQUEST_ID_HEADER=X-Request-Id
```

> Never put secrets or private API keys in `VITE_*` variables. Generate `BACKUP_ENCRYPTION_KEY` using: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

---

## 🚀 **Installation & Local Setup**

### Prerequisites
- **Node.js** (v20.0.0 or higher recommended)
- **npm** (v9.0.0 or higher)
- **MongoDB Atlas** cluster or local MongoDB instance

### Step 1: Clone the Repository
```bash
git clone https://github.com/harikrishna87/TastyHub-E-Commerce-Website.git
cd TastyHub-E-Commerce-Website
```

### Step 2: Install and Run the Backend Server
```bash
cd Server
npm install
npm run build      # Compiles TypeScript files into dist/
npm start          # Starts server on http://localhost:3000
```
> Alternatively, run `npm run dev` for development with automatic restarts.

### Step 3: Install and Run the Frontend Client
Open a new terminal tab or window:
```bash
cd Client
npm install
npm start          # Launches Vite development server on http://localhost:5173
```

### Step 4: Access the Application
- **Customer Portal**: `http://localhost:5173`
- **Delivery Partner Portal**: `http://localhost:5173/delivery`
- **Admin Sign-In**: `http://localhost:5173/admin` (redirects to `/admin/auth`)
- **Instant Guest Testing**: Click **"Login as Guest Customer"** on the customer sign-in page (non-production pre-loads a ₹1,000 demo wallet balance).

---

## 🧪 **Quality Assurance & Verification**

TastyHub maintains strict code quality and type safety standards:

```bash
# Client lint, build & security audit
cd Client
npm run lint
npm run build
npm audit

# Server build & security audit
cd ../Server
npm run build
npm audit
```

### Production Deployment Checklist
- Deploy **`Server` before (or together with) `Client`** so CORS allows `X-Requested-With`, `X-TH-Client`, and `X-Request-Id` and `/api/auth/refresh` is live.
- Ensure `NODE_ENV=production`, `JWT_SECRET` (≥ 32 chars), and `BACKUP_ENCRYPTION_KEY` (copied from local `Server/.env`) are configured on your backend host.
- Smoke-test login/refresh/logout, Razorpay checkout, Brevo emails, Firebase notifications, MongoDB Atlas queries, and PDF exports on HTTPS staging before going live.

---

## 👤 **Author**

*   **Veta Hari Babu** — *Full Stack Software Developer*
*   GitHub: [@harikrishna87](https://github.com/harikrishna87)
