# Smart Pharmacy Management System (SPMS)

BSSE Final Year Project, Institute of Computing, KUST.
AI-based shelf scanning, automated stock recognition and OCR-driven expiry alerts for a single-branch pharmacy.

## Stack

| Part | Technology |
| --- | --- |
| Web app (frontend + backend) | Next.js 16, TypeScript, Tailwind CSS |
| Database, login, file storage | Supabase (PostgreSQL, Auth with Row Level Security, Storage) |
| AI service | Python, FastAPI, YOLOv8 (pack detection, run as ONNX), RapidOCR (expiry dates), OpenCV |
| Model training | Google Colab (GPU), Ultralytics, Roboflow for labelling |

```
Next.js web app  ──image──▶  Python AI service (YOLOv8 + RapidOCR)
      │          ◀─results──
      ▼
   Supabase (PostgreSQL, Auth, Storage)
```

## Folders

| Folder | What is in it |
| --- | --- |
| `web/` | Next.js app: pages, dashboards, Server Actions |
| `web/src/lib/supabase/` | Supabase clients for the browser, the server and the proxy |
| `ai-service/` | FastAPI service: `/detect` (YOLOv8 ONNX) and `/ocr/expiry` (RapidOCR) |
| `ai-service/training/` | How to train the detector in Google Colab |
| `ai-service/app/dates.py` | Reads MFG and EXP dates from OCR text |
| `supabase/migrations/` | Database tables, views and security policies |
| `docs/` | SRS (PDF, Word) and all diagrams (ERD, schema, use case, DFD, class, sequence, activity, state) |

## Setup

You need Node.js 20+, Python 3.10+ and Git.

### 1. Database

1. Open your Supabase project, then **SQL Editor**.
2. Paste the whole of `supabase/setup_all.sql` and run it (all migrations in one file, for a new project).
   Already set up earlier? Run only the migrations you have not run yet, in order
   (`0004_review_fixes.sql`, then `0005_returns_and_demo_tools.sql`, then `0006_missing_profiles.sql`, which gives accounts made before the setup a profile, then `0007_grants.sql`, which newer Supabase projects need so the app may read and write its tables). The app's `/setup` page shows if 0005 is missing.
   After changing a migration, rebuild the one-file version with `supabase/build_setup_all.sh`.
3. In **Authentication > Users**, add a user (email and password).
4. In **SQL Editor**, make that user the admin:
   ```sql
   update profiles set role = 'admin', full_name = 'Your Name'
   where id = (select id from auth.users where email = 'you@example.com');
   ```
5. Sign in to the app with that email. Add other staff on the **Users and roles** page
   (needs `SUPABASE_SERVICE_ROLE_KEY`, below), or in Supabase the same way as step 3.

### 2. Web app

```bash
cd web
npm install
cp .env.example .env.local   # then put your Supabase URL and anon key in .env.local
npm run dev
```

Open http://localhost:3000. The `/setup` page shows whether Supabase, the database and the AI service are connected,
and how fast the database answers.

Environment variables (`.env.local` locally, **Settings > Environment Variables** on Vercel):

| Variable | Needed for |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Everything |
| `SUPABASE_SERVICE_ROLE_KEY` | Creating staff accounts and resetting passwords from the Users page (server only; never prefix it with `NEXT_PUBLIC_`) |
| `AI_SERVICE_URL` | Shelf scan and expiry OCR (the AI service's address) |
| `AI_SERVICE_KEY` | Optional: the same secret as on the AI service, so only this app can use it |

On Vercel, set **Settings > Functions > Function Region** to the region of your Supabase project: every page waits
on the database, so this is the biggest speed setting.

### 3. AI service

```bash
cd ai-service
python -m venv .venv
.venv\Scripts\activate        # Windows
# source .venv/bin/activate   # macOS / Linux
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

API docs: http://localhost:8000/docs. No PyTorch or GPU is needed: both models run on the CPU with ONNX Runtime.

Train the detector in Google Colab (see `ai-service/training/README.md`), put the exported model at
`ai-service/models/best.onnx` and commit it (`git add -f ai-service/models/best.onnx`). Expiry OCR works without it.

**Putting the AI service online (Vercel):** import the same repository again as a second project with Root Directory
`ai-service` (Vercel detects FastAPI). Give it an `AI_SERVICE_KEY` and `ALLOWED_ORIGINS` (the web app's address). Then
in the web project set `AI_SERVICE_URL` to the AI project's address and `AI_SERVICE_KEY` to the same secret, and redeploy.

## Tests

```bash
cd ai-service && pip install -r requirements-dev.txt && pytest   # 17 tests: dates, detection, OCR, API key
cd web && npm run lint && npm run build
```

- Database rules: `supabase/tests` (roles, purchases, sales, expired stock)
- Whole app in a browser: `web/e2e` (28 checks)

## Modules

| Module | Page | Who can use it |
| --- | --- | --- |
| Login, roles, sign-out | `/login` | Everyone |
| Dashboard (stock, low stock, expiry, 7-day sales chart, best sellers, quick actions) | `/dashboard` | Everyone |
| Demo data (one click: 29 medicines, suppliers, purchases, a week of sales; removable) | `/dashboard` | Admin |
| Medicines and batches (add, edit, remove, search, low stock) | `/medicines` | Everyone sees; admin and inventory manager edit |
| Categories, suppliers | `/categories`, `/suppliers` | Everyone sees; admin and inventory manager edit |
| Purchases (stock in, batches created or topped up) | `/purchases` | Admin, inventory manager |
| Point of sale, invoice, print | `/pos`, `/sales/[id]` | Admin, pharmacist, cashier |
| Sales history with date filter | `/sales` | Everyone |
| Returns and refunds (stock goes back, refund follows the bill's discount) | `/sales/[id]` | Admin, pharmacist |
| Expiry alerts (expired, 30, 60, 90 days), write off expired stock | `/expiry` | Everyone sees; admin and inventory manager write off |
| Prescriptions (recorded at sale) | `/prescriptions` | Admin, pharmacist, cashier |
| AI shelf scan (YOLOv8) and expiry OCR (RapidOCR) | `/scan` | Admin, inventory manager, pharmacist |
| Reports with PDF: stock, reorder, expiry, sales | `/reports` | Admin, pharmacist, inventory manager |
| Users and roles (add staff, reset passwords), activity log | `/users`, `/logs` | Admin |

Business rules are enforced in the database, not only in the screens: expired batches cannot be sold,
a sale cannot exceed the stock, and each role can change only its own data (Row Level Security).

## Database at a glance

- `profiles` (role: admin, pharmacist, inventory_manager, cashier)
- `categories`, `suppliers`, `medicines`, `batches` (stock and expiry are kept per batch)
- `purchases`, `purchase_items`, `customers`, `sales`, `sale_items`, `prescriptions`, `sale_returns`, `sale_return_items`
- `shelf_scans`, `scan_results` (AI scan results), `activity_logs`
- Views: `batch_expiry` (days left and 30/60/90-day status), `medicine_stock` (usable stock and low-stock flag)

## Team workflow

Each member works on their own branch and commits from their own GitHub account:

```bash
git checkout -b feature/inventory
git add .
git commit -m "Add medicine list page"
git push -u origin feature/inventory
```

Then open a pull request into `main`.

| Module | Owner |
| --- | --- |
| Login, roles, inventory (medicines, batches) | _to assign_ |
| Expiry alert dashboard | _to assign_ |
| AI service: dataset, YOLOv8 baseline (Colab), OCR | _to assign_ |
