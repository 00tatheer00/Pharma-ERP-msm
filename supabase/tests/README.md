# Database tests

Runs the migrations on a plain PostgreSQL 15+ database and checks the business rules
(roles, purchases, sales, expired stock, low stock) with three test users.

```bash
createdb spms_test
psql -d spms_test -f 00_supabase_stub.sql
psql -d spms_test -f ../migrations/0001_init.sql
psql -d spms_test -f ../migrations/0002_operations.sql
psql -d spms_test -f ../migrations/0003_fixes.sql
psql -d spms_test -f ../migrations/0004_review_fixes.sql
psql -d spms_test -f ../migrations/0005_returns_and_demo_tools.sql
psql -d spms_test -f 01_grants.sql
psql -d spms_test -f scenario.sql
```

Expected: the cashier's attempts to add a medicine and record a purchase fail with a
permission error; the sale succeeds; selling an expired batch or more than the stock fails;
re-buying a batch number with a different expiry fails; a discount above the bill fails;
deleting or editing bills, purchases, prescriptions and customers directly changes 0 rows;
buying expired stock fails; a return refunds in line with the discount and cannot exceed what was sold;
only admin and pharmacist can take returns, and only admin can move or remove demo data.
