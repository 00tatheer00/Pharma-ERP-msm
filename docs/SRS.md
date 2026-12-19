---
title: "Software Requirements Specification"
subtitle: "Smart Pharmacy Management System (SPMS)"
---

# 1. Introduction

## 1.1 Purpose

This document specifies the software requirements of the Smart Pharmacy Management System (SPMS), the BSSE Final Year Project of the Institute of Computing, Kohat University of Science and Technology (KUST). It describes what the system does, who uses it, the rules it enforces and the quality it must meet. It is written for the project supervisor and evaluation committee, the development team and anyone who later maintains or extends the system.

## 1.2 Scope

SPMS is a web application for a single-branch retail pharmacy. It replaces paper registers and spreadsheets with one system that:

- keeps the medicine catalogue and stock per batch, with manufacturing and expiry dates;
- records purchases from suppliers, which create or top up batches;
- runs a point of sale (POS) that only sells usable stock, prints invoices and records prescriptions;
- handles returns and refunds, putting stock back;
- warns about stock that expires within 90, 60 and 30 days, blocks the sale of expired stock and lets staff write it off;
- counts packs on a shelf from a photo (YOLOv8 object detection) and compares the count with recorded stock;
- reads printed expiry dates from a pack photo (OCR);
- produces stock, reorder, expiry and sales reports as PDF;
- controls access with four staff roles and keeps an activity log.

Out of scope: multiple branches, online ordering by customers, accounting ledgers and payroll, insurance claims and integration with drug regulatory databases.

## 1.3 Definitions, acronyms and abbreviations

| Term | Meaning |
| --- | --- |
| Batch | One lot of a medicine with its own batch number, MFG date, expiry date, quantity and prices |
| Usable stock | Quantity in batches whose expiry date has not passed |
| Reorder level | Usable stock at or below which a medicine is listed as low stock (default 10) |
| POS | Point of sale: the screen used to make a bill |
| RLS | Row Level Security: PostgreSQL rules that decide which rows each user may read or change |
| JWT | JSON Web Token: the signed session token issued at login |
| OCR | Optical character recognition: reading text from an image |
| YOLOv8 | "You Only Look Once" version 8, an object detection model |
| ONNX | Open Neural Network Exchange, a portable model format run with ONNX Runtime |
| PWA | Progressive Web App: a website that can be installed like an app |
| FIFO / FEFO | First in first out / first expiry first out |

## 1.4 References

1. IEEE Std 830-1998, *IEEE Recommended Practice for Software Requirements Specifications*.
2. Next.js 16 documentation, nextjs.org/docs.
3. Supabase documentation (PostgreSQL, Auth, Row Level Security, Storage), supabase.com/docs.
4. Ultralytics YOLOv8 documentation, docs.ultralytics.com.
5. RapidOCR project documentation.
6. Project repository: github.com/00tatheer00/Pharma-ERP-msm.

## 1.5 Overview

Section 2 describes the product as a whole: its context, functions, users and constraints. Section 3 lists the specific functional and non-functional requirements and the external interfaces. Section 4 holds the system models (use case, data flow, ER, schema, class, sequence, activity and state diagrams). Section 5 gives detailed use case descriptions and Section 6 a traceability table.

# 2. Overall Description

## 2.1 Product perspective

SPMS is a new, self-contained system. It has three parts:

1. **Web application** (Next.js 16, TypeScript, Tailwind CSS) hosted on Vercel. It serves the pages and runs Server Actions that change data.
2. **Supabase** (PostgreSQL, Auth and Storage). All business rules that must never be broken (no sale of expired stock, no sale beyond stock, role checks) run inside the database as functions and RLS policies, so they hold even if a screen is bypassed.
3. **AI service** (Python, FastAPI) with two endpoints: `/detect` runs a YOLOv8 model (exported to ONNX) that finds medicine packs in a shelf photo, and `/ocr/expiry` runs RapidOCR and a date parser that reads MFG and EXP dates. The detector is trained offline in Google Colab on images labelled in Roboflow.

![System architecture](diagrams/07-architecture.png)

![Context diagram (DFD level 0)](diagrams/05-dfd-level-0.png)

## 2.2 Product functions

| # | Function | Summary |
| --- | --- | --- |
| F1 | Authentication and roles | Email and password login, four roles, pages shown per role |
| F2 | Dashboard | Stock value, low stock, expiring stock, 7-day sales chart, best sellers, quick actions |
| F3 | Medicines and batches | Catalogue, categories, batches, search, low stock |
| F4 | Suppliers and purchases | Supplier records, purchase invoices that create or top up batches |
| F5 | Point of sale | Bill with batch choice, customer, doctor, discount, prescription, printable invoice |
| F6 | Returns | Full or partial return, stock back, refund that follows the bill's discount |
| F7 | Expiry management | 90/60/30-day and expired lists, sale block, write-off |
| F8 | Shelf scan | Pack count from a photo compared with recorded stock |
| F9 | Expiry OCR | MFG and EXP dates read from a pack photo |
| F10 | Reports | Stock, reorder, expiry and sales reports, PDF export |
| F11 | Staff and audit | Add staff, set roles, reset passwords, activity log |
| F12 | Demo data | One-click sample data for demonstrations, removable |
| F13 | Install and offline page | Installable PWA with an offline notice |

## 2.3 User classes and characteristics

| Role | Typical person | Main tasks | Technical skill |
| --- | --- | --- | --- |
| Admin (owner) | Pharmacy owner or manager | Everything, plus staff, roles and the activity log | Basic computer use |
| Pharmacist | Qualified pharmacist | Sales, returns, prescriptions, shelf scan, reports | Basic |
| Inventory manager | Store keeper | Medicines, batches, purchases, write-offs, shelf scan, reports | Basic |
| Cashier | Counter staff | Sales and prescriptions | Minimal: the POS must be usable after a short demonstration |

All roles can see the dashboard, medicines, suppliers, categories, sales history and expiry alerts.

![Use case diagram](diagrams/03-use-case.png)

## 2.4 Operating environment

- Client: any current browser (Chrome, Edge, Firefox, Safari) on a desktop, laptop, tablet or phone; can be installed as an app (PWA).
- Web server: Vercel (Node.js runtime).
- Database: Supabase cloud (PostgreSQL 15 or newer).
- AI service: any host that runs Python 3.10+; CPU only (ONNX Runtime), no GPU needed.
- Model training: Google Colab with a GPU.

## 2.5 Design and implementation constraints

- Stock and expiry are kept per batch, never only per medicine.
- Business rules are enforced in PostgreSQL (functions and RLS), not only in the user interface.
- The Supabase service-role key is used only on the server and never sent to the browser.
- The AI service is optional: every function except shelf scan and expiry OCR works without it.
- Uploaded photos are limited to 8 MB and are reduced to 1600 px in the browser before upload.
- Free-tier hosting (Vercel, Supabase) limits function time to 60 seconds.

## 2.6 User documentation

- A user guide (PDF, in Roman Urdu) with screenshots of every page.
- README with setup steps, environment variables and the module/role table.
- In-app `/setup` page that shows whether the database, migrations and AI service are connected.

## 2.7 Assumptions and dependencies

- The pharmacy has an internet connection; the app is online-first (an offline page is shown when the connection drops).
- Each staff member has their own login; accounts are not shared.
- Shelf photos are taken in reasonable light, facing the shelf.
- The detector recognises the medicine classes it was trained on; new products need new labelled images and retraining.
- Supabase, Vercel and Google Colab remain available on their free tiers.

# 3. Specific Requirements

Priority: **H** = must have, **M** = should have, **L** = nice to have.

## 3.1 Functional requirements

### 3.1.1 Authentication and access control (F1)

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1.1 | The system shall let a staff member sign in with email and password and keep the session in a secure cookie. | H |
| FR-1.2 | The system shall show an error and stay on the login page for a wrong email or password. | H |
| FR-1.3 | Every user shall have exactly one role: admin, pharmacist, inventory manager or cashier. | H |
| FR-1.4 | The menu shall show only the pages the user's role may use, and the server shall refuse any other page or action. | H |
| FR-1.5 | The database shall enforce the same role rules with Row Level Security. | H |
| FR-1.6 | The user shall be able to sign out from any page. | H |
| FR-1.7 | When no admin exists, the first signed-in user shall be able to make themselves admin. | M |

### 3.1.2 Dashboard (F2)

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-2.1 | The dashboard shall show the number of medicines, the stock value, today's sales, low-stock count and expiring-batch count. | H |
| FR-2.2 | It shall show a chart of the last 7 days of sales and the best-selling medicines. | M |
| FR-2.3 | It shall offer quick links to new sale, new purchase, expiry alerts and shelf scan, filtered by role. | M |

### 3.1.3 Medicines, categories and batches (F3)

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-3.1 | Admin and inventory manager shall add, edit and remove medicines (name, generic name, category, form, strength, manufacturer, barcode, reorder level). | H |
| FR-3.2 | The combination of name, strength and dosage form shall be unique; barcodes shall be unique. | H |
| FR-3.3 | Each medicine shall have zero or more batches with batch number, MFG date, expiry date, quantity, cost price and sale price. | H |
| FR-3.4 | The expiry date of a batch shall be later than its MFG date, and quantity and prices shall not be negative. | H |
| FR-3.5 | The list shall be searchable by name, generic name and barcode and shall flag medicines at or below their reorder level. | H |
| FR-3.6 | Admin and inventory manager shall manage categories. | M |

### 3.1.4 Suppliers and purchases (F4)

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-4.1 | Admin and inventory manager shall add, edit and remove suppliers (name, phone, email, address). | H |
| FR-4.2 | A purchase shall record supplier, invoice number, date and one or more lines (medicine, batch number, MFG and expiry dates, quantity, cost and sale price). | H |
| FR-4.3 | Saving a purchase shall create a new batch, or add to an existing batch with the same number and expiry date, in one transaction. | H |
| FR-4.4 | A line with an expiry date already passed, or with a batch number that exists with a different expiry date, shall be refused. | H |
| FR-4.5 | The purchase total shall be computed from its lines. | H |

### 3.1.5 Point of sale (F5)

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-5.1 | Admin, pharmacist and cashier shall create a sale by searching medicines by name, generic name or barcode. | H |
| FR-5.2 | The POS shall offer only batches that are in stock and not expired, earliest expiry first (FEFO). | H |
| FR-5.3 | The database shall refuse any line whose batch is expired or lacks the quantity, and undo the whole sale. | H |
| FR-5.4 | Concurrent sales of the same batch shall not oversell it (row locks). | H |
| FR-5.5 | A sale may record a customer (name, phone), a doctor and a discount; the discount shall not exceed the subtotal. | H |
| FR-5.6 | A sale may record a prescription (doctor name and notes); the table also has a field for a scanned image. | M |
| FR-5.7 | After saving, the system shall show a printable invoice with invoice number, lines, totals and cashier name. | H |

### 3.1.6 Returns and refunds (F6)

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-6.1 | Admin and pharmacist shall return some or all items of a sale. | H |
| FR-6.2 | A return shall put the quantity back into the original batch. | H |
| FR-6.3 | The refund shall be reduced in proportion to the bill's discount, and returned quantities shall never exceed sold quantities. | H |

### 3.1.7 Expiry management (F7)

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-7.1 | The system shall compute days left for every batch and group batches as expired, within 30, within 60 and within 90 days. | H |
| FR-7.2 | The expiry page shall list batches by days left with colour and text labels. | H |
| FR-7.3 | Expired batches shall never be sold (FR-5.3). | H |
| FR-7.4 | Admin and inventory manager shall write off an expired batch, setting its quantity to zero and logging the action. | H |

### 3.1.8 Shelf scan (F8)

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-8.1 | Admin, inventory manager and pharmacist shall upload or take a shelf photo and give a shelf name. | H |
| FR-8.2 | The photo shall be reduced to at most 1600 px, stored in Supabase Storage and sent to the AI service `/detect`. | H |
| FR-8.3 | The AI service shall return, per detected class, the pack count and mean confidence. | H |
| FR-8.4 | The system shall match classes to medicines, show detected count against recorded usable stock and highlight differences. | H |
| FR-8.5 | Each scan and its results shall be saved and listed in scan history. | M |

### 3.1.9 Expiry OCR (F9)

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-9.1 | The user shall upload a photo of a pack's printed dates. | H |
| FR-9.2 | The AI service `/ocr/expiry` shall return the raw text and the MFG and EXP dates it recognised (formats such as 03/2027, MAR 2027, 2027-03). | H |
| FR-9.3 | The page shall show the dates and the days left, and warn if the date has passed. | M |

### 3.1.10 Reports (F10)

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-10.1 | Admin, pharmacist and inventory manager shall view stock, reorder (low stock), expiry and sales reports. | H |
| FR-10.2 | The sales report shall be filterable by date range. | H |
| FR-10.3 | Every report shall be downloadable as PDF. | H |

### 3.1.11 Staff and activity log (F11)

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-11.1 | The admin shall create staff accounts with name, email, password and role. | H |
| FR-11.2 | The admin shall change a user's role and reset a password. | H |
| FR-11.3 | Sales, returns, purchases, write-offs, stock edits and user changes shall be written to the activity log with user, action, entity and time. | H |
| FR-11.4 | The admin shall view and filter the activity log. | M |

### 3.1.12 Demo data and installation (F12, F13)

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-12.1 | The admin shall load sample data (medicines, suppliers, purchases, a week of sales) with one click and remove it again. | L |
| FR-13.1 | The app shall be installable on phone and desktop (web app manifest, icons, service worker). | L |
| FR-13.2 | When offline, the app shall show an offline page instead of a browser error. | L |

## 3.2 Non-functional requirements

### 3.2.1 Performance

| ID | Requirement |
| --- | --- |
| NFR-1 | Pages shall load in under 2 seconds on a normal broadband connection with up to 10,000 batches. |
| NFR-2 | Saving a sale of up to 20 lines shall finish in under 1 second at the database. |
| NFR-3 | A shelf scan of one photo shall return in under 10 seconds on a CPU-only AI service. |
| NFR-4 | The POS search shall filter results as the user types, without a server round trip. |

### 3.2.2 Security

| ID | Requirement |
| --- | --- |
| NFR-5 | Passwords shall be stored only by Supabase Auth (hashed); the app shall never store them. |
| NFR-6 | All traffic shall use HTTPS. |
| NFR-7 | Every table shall have Row Level Security enabled; a user shall read and change only what the role permits. |
| NFR-8 | The service-role key shall be used only in server code; the AI service shall accept requests only with the shared `X-API-Key`. |
| NFR-9 | Uploaded files shall be limited to images of at most 8 MB. |

### 3.2.3 Reliability and data integrity

| ID | Requirement |
| --- | --- |
| NFR-10 | Sales, purchases and returns shall run in one database transaction: either all of it is saved or none. |
| NFR-11 | Foreign keys and check constraints shall prevent invalid data (negative stock, expiry before MFG, unknown medicine). |
| NFR-12 | Data shall be backed up daily by the database host. |

### 3.2.4 Usability

| ID | Requirement |
| --- | --- |
| NFR-13 | A new cashier shall be able to complete a sale after a 10-minute demonstration. |
| NFR-14 | The interface shall work on screens from 360 px (phone) to desktop width. |
| NFR-15 | Status shall never be shown by colour alone: every alert also has a text label. |
| NFR-16 | Error messages shall say what went wrong in plain words (for example "Only 3 left in batch B-102"). |

### 3.2.5 Maintainability and portability

| ID | Requirement |
| --- | --- |
| NFR-17 | Code shall be in TypeScript (web) and Python (AI) with automated tests: database rule tests, AI service unit tests and browser end-to-end tests. |
| NFR-18 | The database schema shall be created from numbered SQL migrations. |
| NFR-19 | The detector shall be exchangeable by replacing one ONNX file, without code changes. |

## 3.3 External interface requirements

### 3.3.1 User interfaces

A left sidebar menu (filtered by role), a header with the user's name and role, and a content area. Lists are tables with search and filters; forms validate input before saving. The invoice and reports have print-friendly layouts. Screenshots of every page are in the user guide.

### 3.3.2 Hardware interfaces

- Camera of a phone or laptop for shelf and pack photos (through the browser's file input).
- Optional barcode scanner that types into the POS search box (keyboard wedge).
- Any printer for invoices and reports.

### 3.3.3 Software interfaces

| Interface | Direction | Data |
| --- | --- | --- |
| Supabase Auth | Web app to Supabase | Email, password; returns JWT session |
| PostgREST / SQL functions | Web app to Supabase | Queries, `create_sale`, `create_purchase`, `return_sale`, write-off |
| Supabase Storage | Web app to Supabase | Shelf photos, prescription images |
| AI service `/detect` | Web app to AI service | Image (multipart) and API key; returns `[{class, count, confidence}]` |
| AI service `/ocr/expiry` | Web app to AI service | Image and API key; returns text, MFG date, EXP date |
| AI service `/health` | Web app to AI service | Status of the models |

### 3.3.4 Communication interfaces

HTTPS with JSON bodies for data and multipart/form-data for images. Sessions are carried in secure, HTTP-only cookies.

# 4. System Models

## 4.1 Data flow diagram, level 1

![DFD level 1](diagrams/06-dfd-level-1.png)

## 4.2 Entity relationship diagram

The ERD uses Chen notation: rectangles are entities, diamonds relationships, and 1 / N the cardinality.

![Entity relationship diagram](diagrams/01-erd.png)

## 4.3 Database schema

Sixteen tables with their columns, types and keys (PK primary key, FK foreign key, UK unique). Two views add computed values: `batch_expiry` (days left and status) and `medicine_stock` (usable stock and low-stock flag).

![Database schema](diagrams/02-database-schema.png)

## 4.4 Class diagram

![Class diagram](diagrams/04-class-diagram.png)

## 4.5 Sequence diagrams

![Sequence: login](diagrams/08-sequence-login.png)

![Sequence: make a sale](diagrams/09-sequence-sale.png)

![Sequence: shelf scan](diagrams/10-sequence-shelf-scan.png)

## 4.6 Activity diagrams

![Activity: make a sale](diagrams/11-activity-sale.png)

![Activity: purchase and expiry monitoring](diagrams/12-activity-purchase-expiry.png)

## 4.7 State diagram

![State diagram of a batch](diagrams/13-state-batch.png)

# 5. Use Case Descriptions

### UC-1 Log in

| Field | Description |
| --- | --- |
| Actors | Any staff member |
| Precondition | The user has an account |
| Main flow | 1. User opens the site and enters email and password. 2. System checks them with Supabase Auth. 3. System reads the user's role. 4. System shows the dashboard with the menu for that role. |
| Alternative | 2a. Wrong email or password: the system shows "Invalid login credentials" and stays on the login page. |
| Postcondition | A session cookie is set. |

### UC-2 Make a sale

| Field | Description |
| --- | --- |
| Actors | Cashier, pharmacist, admin |
| Precondition | User is logged in with a selling role; stock exists |
| Main flow | 1. User opens New sale. 2. System lists usable batches, earliest expiry first. 3. User searches or scans a medicine and sets quantities. 4. User optionally enters customer, doctor, discount and prescription. 5. User presses Complete sale. 6. Database checks every line, locks the batches, reduces stock and saves sale, items and prescription in one transaction. 7. System logs the action and shows the invoice. |
| Alternatives | 6a. A batch is expired or short of stock: the whole sale is undone and an error names the batch. 4a. Discount larger than the subtotal: refused. |
| Postcondition | Stock is reduced; the invoice can be printed. |

### UC-3 Return items

| Field | Description |
| --- | --- |
| Actors | Pharmacist, admin |
| Precondition | The sale exists |
| Main flow | 1. User opens the invoice and chooses Return. 2. User enters the quantity per line. 3. System checks it does not exceed sold minus already returned. 4. System adds the quantity back to the batch, computes the refund after the bill's discount and saves the return. |
| Postcondition | Stock and sales report reflect the return. |

### UC-4 Record a purchase

| Field | Description |
| --- | --- |
| Actors | Inventory manager, admin |
| Main flow | 1. User opens New purchase and chooses the supplier and invoice number. 2. User adds lines (medicine, batch number, MFG and expiry dates, quantity, prices). 3. System saves the purchase and creates or tops up each batch in one transaction. |
| Alternatives | 2a. Expiry already passed, or batch number exists with another expiry: the line is refused. |
| Postcondition | New stock is available for sale. |

### UC-5 Monitor expiry and write off

| Field | Description |
| --- | --- |
| Actors | All roles (view); inventory manager, admin (write off) |
| Main flow | 1. User opens Expiry alerts. 2. System lists batches grouped by expired, 30, 60 and 90 days. 3. For an expired batch, the user presses Write off and confirms. 4. System sets the quantity to zero and logs it. |
| Postcondition | Expired stock no longer counts as stock. |

### UC-6 Scan a shelf

| Field | Description |
| --- | --- |
| Actors | Inventory manager, pharmacist, admin; AI service |
| Precondition | The AI service is online with a trained model |
| Main flow | 1. User chooses a photo and enters the shelf name. 2. Browser reduces the photo. 3. System stores it and sends it to `/detect`. 4. AI service returns counts per class. 5. System matches classes to medicines and compares with recorded stock. 6. System saves the scan and shows the table with differences highlighted. |
| Alternatives | 3a. AI service not reachable: the system says the scanning service is offline; nothing is saved. |

### UC-7 Read expiry date from a photo

| Field | Description |
| --- | --- |
| Actors | Inventory manager, pharmacist, admin; AI service |
| Main flow | 1. User uploads a pack photo. 2. System sends it to `/ocr/expiry`. 3. AI service returns the text and the dates found. 4. System shows MFG, EXP and days left. |
| Alternatives | 3a. No date found: the system shows the raw text and asks the user to enter the date by hand. |

### UC-8 Manage staff

| Field | Description |
| --- | --- |
| Actors | Admin |
| Main flow | 1. Admin opens Users and roles. 2. Admin adds a user with name, email, password and role, or changes a role, or resets a password. 3. System saves it with the server-side admin key and logs the action. |

### UC-9 Generate a report

| Field | Description |
| --- | --- |
| Actors | Admin, pharmacist, inventory manager |
| Main flow | 1. User opens Reports and picks stock, reorder, expiry or sales. 2. For sales, the user picks a date range. 3. System shows the report. 4. User downloads it as PDF. |

# 6. Requirements Traceability

| Function | Requirements | Use case | Pages |
| --- | --- | --- | --- |
| F1 Authentication | FR-1.1 to FR-1.7 | UC-1 | `/login` |
| F2 Dashboard | FR-2.1 to FR-2.3 | | `/dashboard` |
| F3 Medicines | FR-3.1 to FR-3.6 | | `/medicines`, `/categories` |
| F4 Purchases | FR-4.1 to FR-4.5 | UC-4 | `/purchases`, `/suppliers` |
| F5 POS | FR-5.1 to FR-5.7 | UC-2 | `/pos`, `/sales/[id]` |
| F6 Returns | FR-6.1 to FR-6.3 | UC-3 | `/sales/[id]` |
| F7 Expiry | FR-7.1 to FR-7.4 | UC-5 | `/expiry` |
| F8 Shelf scan | FR-8.1 to FR-8.5 | UC-6 | `/scan` |
| F9 Expiry OCR | FR-9.1 to FR-9.3 | UC-7 | `/scan` |
| F10 Reports | FR-10.1 to FR-10.3 | UC-9 | `/reports` |
| F11 Staff, log | FR-11.1 to FR-11.4 | UC-8 | `/users`, `/logs` |
| F12, F13 Demo, PWA | FR-12.1, FR-13.1, FR-13.2 | | `/dashboard`, all |
