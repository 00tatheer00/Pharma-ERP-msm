# End-to-end test

Drives the real app in a browser (Playwright): login, categories, suppliers, medicines,
batches, purchase, POS sale, invoice, expiry alerts, prescriptions, all reports with PDF,
users, activity log, OCR expiry reading, shelf scan, and the cashier's access limits.

It runs against a local stand-in for Supabase:

1. Start PostgreSQL with the test database from `supabase/tests` (run `scenario.sql` first: it creates the users).
2. Start [PostgREST](https://postgrest.org) on port 3001 for that database, with
   `jwt-secret = "super-secret-jwt-token-with-at-least-32-characters-long"` and `db-anon-role = "anon"`.
3. `node e2e/supabase-stand-in.mjs` (login and REST on port 54321).
4. Start the AI service on port 8000, and the app with `.env.local` pointing to `http://localhost:54321`
   and an anon key signed with the same secret.
5. `S=/some/folder node e2e/e2e.cjs` (needs `pack2.png`, a photo with printed MFG/EXP dates, in that folder).

Test users: admin@test.pk, cashier@test.pk, inventory@test.pk, password `pass1234`.
Result on 18 Dec 2026: 28 of 28 checks passed.
