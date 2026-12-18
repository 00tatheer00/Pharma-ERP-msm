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

## Setup

You need Node.js 20+, Python 3.10+ and Git.

### 1. Database

1. Open your Supabase project, then **SQL Editor**.
2. Paste the whole of `supabase/migrations/0001_init.sql` and run it once.
3. In **Authentication > Users**, add a user. Then in **Table Editor > profiles**, set that user's `role` to `admin`.

### 2. Web app

```bash
cd web
npm install
cp .env.example .env.local   # then put your Supabase URL and anon key in .env.local
npm run dev
```

Open http://localhost:3000. The home page shows whether Supabase, the database and the AI service are connected.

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

Train the detector in Google Colab (see `ai-service/training/README.md`) and put the exported model at `ai-service/models/best.onnx`.

## Tests

```bash
cd ai-service && pytest
cd web && npm run lint && npm run build
```

## Database at a glance

- `profiles` (role: admin, pharmacist, inventory_manager, cashier)
- `categories`, `suppliers`, `medicines`, `batches` (stock and expiry are kept per batch)
- `purchases`, `purchase_items`, `customers`, `sales`, `sale_items`, `prescriptions`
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
