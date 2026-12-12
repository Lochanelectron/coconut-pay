# Coconut Pay Google sign-in rollout (synthetic prototype)

The live, working Railway branch is preserved. This feature is developed on `feature/google-accounts` and is **not enabled** until verified Google OAuth credentials are configured.

## Configure Google Cloud

1. In Google Cloud Console, select or create a project.
2. Configure the Google Auth Platform / OAuth consent screen (app name Coconut Pay, support email, audience). If in Testing mode, add your team's Google accounts as test users.
3. Create an **OAuth Client ID** for application type **Web application**.
4. Add **Authorized JavaScript origins**:
   - `https://coconut-pay-production.up.railway.app`
   - `http://localhost:5173` (only if using Vite development)
5. Copy the **Client ID**. Google Identity Services' JavaScript button uses this client ID; no Google client secret is needed in this GIS ID-token flow.

## Railway configuration (before switching the service to the feature branch)

- `COCONUT_GOOGLE_CLIENT_ID`: the Web OAuth client ID.
- `COCONUT_SESSION_SECRET`: independently generate >=32 random bytes, e.g. `python -c "import secrets; print(secrets.token_urlsafe(48))"`. Keep this secret in Railway Variables.
- Keep `COCONUT_PUBLIC_DEMO=true`, `COCONUT_DB=/data/coconut.db`, and `COCONUT_FX_MODE=fixed`.

Never commit your secret, ID tokens or Google user emails to GitHub. The OAuth *client ID* itself is not a secret.

## Behaviour

- One verified Google identity (the immutable Google `sub` claim) can act as both merchant and customer.
- Merchant payment requests and customer confirmations record separate owner IDs.
- `GET /api/account/history?role=merchant` and `?role=customer` return only the signed-in user's transactions.
- `GET /api/transactions/{id}` requires merchant or customer ownership when sign-in is enabled.
- People cannot confirm payment requests they created themselves.
- The unrestricted `GET /api/transactions` is blocked by the public-demo deployment gate.
- Older anonymous demo transactions do not automatically become associated with a Google account; doing so by matching merchant names or email would be insecure.

## Rollout checklist

1. Pull the feature branch and run `cd backend && python -m pytest -q`.
2. Run `cd frontend/frontend && npm run build`.
3. Review the Google ID-token verification and signed-cookie session settings; verify the Railway environment variables.
4. Switch Railway's service source branch only after tests pass and Google origin is configured.
5. Test Google login on a private browser, merchant creation on one phone, customer payment on a different Google account, merchant and customer history, logout and cross-account access.
6. If the rollout fails, reconnect the previously working `feature/demo-polish` source branch; keep the existing Railway volume.

Security note: this is still a prototype: account authorization is an improvement but is not a financial-grade auth/payment platform. Additional measures needed include CSRF defenses for all sensitive browser actions, structured roles/merchant entities, anti-abuse limits, session revocation, audit logging, real settlement integrations and formal security review.
