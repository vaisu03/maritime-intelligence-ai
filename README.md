# Maritime Intelligence AI

Enterprise light-theme maritime business intelligence platform for shipping executives, finance analysts, vessel operators, and cargo logistics teams.

> **Current Phase — Frontend MVP (Synthetic Data Mode):**  
> All records, financial ledgers, vessel registries, manifests, and analytics in this build operate over a coherent, locally persisted synthetic dataset (`Ref Date: 2026-11-27`). No fabricated live AIS tracking or invented ML accuracy metrics are used. Service layers are cleanly abstracted for Phase 2 integration with Firebase Auth/Firestore, Express + Gemini API, Power BI Embedded, and a Python Scikit-learn microservice.

---

## Project Structure

```text
src/
├── App.tsx                                  # Root router & MaritimeProvider wrapper
├── index.css                                # Tailwind v4 light-theme tokens & typography
├── types/
│   └── maritime.ts                          # Typed entities & API contracts
├── data/
│   └── syntheticData.ts                     # Coherent 2026 synthetic maritime dataset
├── context/
│   └── MaritimeContext.tsx                  # Centralized state, CRUD, RBAC & audit store
├── services/
│   ├── rbacService.ts                       # Role-permission matrix (4 enterprise roles)
│   ├── csvService.ts                        # RFC-4180 CSV parser, cleaner & validator
│   ├── geminiService.ts                     # NL search & trend analysis (+ /api/ai/* hook)
│   ├── mlService.ts                         # Python ML contract (+ heuristic preview)
│   └── powerBiService.ts                    # Power BI Embedded RLS extension contract
├── utils/
│   └── formatters.ts                        # Currency, tabular numbers & overdue helpers
└── components/
    ├── common/                              # Modal, SlideDrawer, StatusText
    ├── layout/                              # AppShell (Sidebar + Topbar) & SSOSignInView
    └── modules/
        ├── ExecutiveDashboard.tsx           # 1. Executive KPIs & interactive overview
        ├── FinancialIntelligence.tsx        # 2. Revenue, OpEx breakdown & monthly ledger
        ├── VesselManagement.tsx             # 3. Fleet CRUD & engineering specs drawer
        ├── InvoiceManagement.tsx            # 4. Payables, overdue aging & Mark Paid flow
        ├── CargoLogistics.tsx               # 5. Shipments, port corridors & manifests
        ├── MaritimeDataHub.tsx              # 6. CSV upload, cleaning summary & commit
        ├── BIReports.tsx                    # 7. Native Recharts reports & Power BI contract
        ├── AISearch.tsx                     # 8. Natural language query & report lookup
        ├── GenerativeAnalytics.tsx          # 9. Grounded trend briefs & limitations
        ├── PredictiveAnalytics.tsx          # 10. Python ML delay risk feature simulator
        └── UserRoleManagement.tsx           # 11. RBAC matrix, user provisioning & audit log
```

---

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` if wiring backend services later (no secrets are required to run the Frontend MVP):
   ```bash
   cp .env.example .env
   ```
3. Start the development server on port 3000:
   ```bash
   npm run dev
   ```
4. Type-check and build for production:
   ```bash
   npm run lint
   npm run build
   ```

---

## How to Test Every Module

1. **Executive Dashboard:** Toggle `YTD 2026 / H2 2026 / Q3 / Q4` and destination region filters; verify KPIs and Recharts update immediately. Click watchlist links to drill into Cargo or Invoices.
2. **Financial Intelligence:** Filter by quarter, click **Log Monthly Period** (when signed in as `Admin` or `Finance Analyst`) to add or update a period, and verify the dashboard KPIs and charts reflect the new entry.
3. **Vessel Management:** Search by vessel ID/name/IMO, open any vessel's engineering specifications drawer, and test Add/Edit/Delete (enforced by role permissions).
4. **Invoice Management:** Filter by `Overdue`, click **Mark Paid** on an overdue invoice, and inspect the **Workflow History** drawer to see the timestamped audit entry.
5. **Cargo Logistics:** Filter delayed shipments, inspect a cargo manifest drawer, or schedule/edit a shipment.
6. **Maritime Data Hub:** Select `Vessels Registry`, `Vendor Invoices`, or `Cargo Shipments`, click **Load Sample Batch** (includes intentional formatting quirks and 1 error row for testing), review the Cleaning Summary, and click **Commit Valid Rows** to merge clean rows into the live application state.
7. **BI Reports:** Search the report catalogue, open any interactive Recharts report, and toggle **Power BI Embed Contract** to inspect the typed RLS embed payload.
8. **AI Natural Language Search:** Run sample prompts like `"Show overdue invoices"`, `"Which vessels have the highest operating costs?"`, or `"Which shipments are delayed?"` and click referenced BI reports.
9. **Generative AI Analytics:** Switch between `Financial Trends`, `Vessel Performance`, `Cargo Flows`, and `Invoice Workflows` across quarters and export a text brief.
10. **Predictive Risk:** Select an active shipment, adjust weather and turnaround sliders, and inspect the Python `POST /api/ml/predict-delay` feature vector and transparent heuristic breakdown (no fabricated model accuracy).
11. **RBAC & SSO Preview:** Use the **Preview RBAC Role** dropdown in the sidebar (or click **SSO Switch** to open the Enterprise SSO screen) to verify that `Executive`, `Finance Analyst`, `Operations Analyst`, and `Admin` enforce different write/delete/admin permissions across modules, and review the **System Audit Trail** in **Users & Roles**.

---

## Phase 2 Backend Integration Roadmap

- **Firebase Auth & Cloud Firestore:** Replace `MaritimeContext` localStorage persistence with Firestore collections (`vessels`, `shipments`, `invoices`, `financialRecords`, `auditLogs`, `users`) protected by `firestore.rules` enforcing role claims.
- **Express + Gemini API (`server.ts`):** Expose `POST /api/ai/search` and `POST /api/ai/analyze` using `@google/genai` on the server (`process.env.GEMINI_API_KEY`) and set `VITE_ENABLE_BACKEND_AI="true"`.
- **Python ML Microservice:** Deploy a FastAPI service using Pandas, NumPy, and Scikit-learn at `PYTHON_ML_SERVICE_URL` (`POST /api/ml/predict-delay`), proxied through Express, and set `VITE_ENABLE_PYTHON_ML="true"`.
