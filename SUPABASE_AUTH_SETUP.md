# Coconut Pay — Supabase email/password sign-in

This work lives on `feature/supabase-auth`. Do **not** switch Railway until a Supabase project is created, the integration tests pass, and the auth variables are configured. The existing public demo on `feature/demo-polish` remains your fallback.

## Create a Supabase project

In your Supabase organization, create a project called `coconut-pay-auth`. Use the free plan if offered. This stores **accounts only**; our simulated payment records and server-side sessions continue to use the Railway SQLite volume.

Under **Authentication → Providers → Email**, enable email/password accounts. For hackathon convenience, leave email confirmation enabled and sign up with real email addresses you control. Supabase's built-in email service can be rate-limited; if confirmation emails do not arrive, configure custom SMTP or use the documented admin dashboard controls for test accounts.

## Railway service variables

- `SUPABASE_URL`: project API URL, like `https://<project-ref>.supabase.co`.
- `SUPABASE_PUBLISHABLE_KEY`: publishable key (`sb_publishable_...`) from the project's API keys page.

Never paste or configure `service_role` or `sb_secret_...`. Supabase is accessed **only by FastAPI** over HTTPS using the publishable key; no auth tokens or Supabase credentials are compiled into the React bundle.

Keep `COCONUT_DB=/data/coconut.db`, the existing mounted volume, `COCONUT_PUBLIC_DEMO=true`, and other existing demo settings.

## Account model

A single Supabase user ID represents the person, with no exclusive role flag. The same account can create merchant requests and make customer payments for **other accounts' requests**.

- Merchant requests are recorded with `merchant_user_id`.
- Customer confirmations are recorded with `customer_user_id`.
- `/api/account/history?role=merchant|customer` returns only the corresponding user's transactions.
- Receipts at `/api/transactions/{id}` require merchant or payer ownership when Supabase is enabled.
- `/api/transactions` remains disabled in the public-demo server.
- Anonymous transactions from earlier releases are deliberately **not** assigned retrospectively by merchant name.

Session cookies are HTTP-only, Secure, SameSite=Lax, and an opaque bearer token; Supabase access/refresh tokens are held on the server in its SQLite volume. Supabase Auth validates users via `GET /auth/v1/user` on authenticated requests. Browser requests use same-origin URLs, not direct database table access.

## Deploy only after validation

1. `git fetch origin && git switch --track origin/feature/supabase-auth`
2. `cd backend && pip install -r requirements.txt && python -m pytest -q`
3. `cd ../frontend/frontend && npm ci && npm run build`
4. Configure the two Railway variables and change the source branch to `feature/supabase-auth`.
5. Create two different test accounts (confirm emails if enabled).
6. Sign in as merchant A → create QR → sign in as customer B on another device → complete simulated payment.
7. Verify A's merchant history, B's customer history, and that B cannot view unrelated receipts. Verify A cannot pay their own QR.
8. Sign in as A on another device and check the merchant history persists.

To roll back, point Railway to `feature/demo-polish` and remove the `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` variables. Do not delete the Railway volume.

This is for simulated hackathon transactions, not real-money processing. Before production we'd need tamper-resistant audit logs, payment-provider integration, stronger transaction-intent authorization, monitoring/abuse prevention, stricter CSRF session policy, backup/recovery, email delivery, and security testing.
