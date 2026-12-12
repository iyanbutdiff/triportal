# TRIPORTAL

TRIPORTAL is a responsive web application for the Naujan Municipal Business Permit and License Division (BPLD) to manage tricycle permits, operator and driver records, permit status, fee payments, SMS reminders, reports, and audit logs.

## Scope

- Tricycle permits only.
- BPLD administrators/staff review, validate, approve, issue, renew, and manage permits.
- Operators manage their own records and permits and may initiate and view their own payments.
- Drivers may view only records linked to their own operator/driver profile.
- This system does not manage unrelated municipal permits, tricycle inventory/sales/fare accounting, or offline mobile sync.

## Existing implementation

- React + Vite + TypeScript frontend.
- Express REST API.
- Local MySQL development database or Supabase/PostgreSQL-compatible schema.
- JWT sessions, bcrypt password hashing, role checks, record ownership filters, audit logs, SMS provider abstraction, and PDF/CSV/XLSX exports.

The included Express service is the operational API. PHP/Laravel is not installed in the current workspace. A separate Laravel migration can replace the API, but the React frontend and Supabase schema are ready to integrate.

## Prerequisites

- Node.js 20 or newer
- npm
- MySQL 8+ for the included local API
- Optional: Supabase project and PostgreSQL connection
- Optional: external SMS provider account

## Local setup

```powershell
cd C:\Users\Ian Louise\Desktop\Triportal
npm install
Copy-Item .env.example .env
```

Create the MySQL database and seed data:

```powershell
mysql -u root -p < triportal_database.sql
```

Set database and secret values in `.env`. At minimum set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, and a unique `JWT_SECRET`.

Start the API and frontend in separate terminals:

```powershell
npm run server
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`).

Default administrator:

- Email: `admin@admin.com`
- Password: `adminpermit`
- Role: `admin`

If the SQL seed has already run, rerun only an idempotent admin update or recreate the database. Never use a known default password outside a protected local/development deployment.

## Environment variables

Frontend:

- `VITE_API_BASE_URL`: optional API origin used by an adapter if deployed separately.

Backend:

- `API_PORT`: Express API port.
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`: MySQL local connection.
- `JWT_SECRET`: required random signing secret in production.
- `JWT_EXPIRES_IN`: session lifetime, default `8h`.
- `SMS_API_URL`: external SMS provider HTTP endpoint.
- `SMS_API_KEY`: SMS provider bearer token/API key.
- `SMS_TIMEOUT_MS`: provider request timeout.

Supabase options:

- `SUPABASE_DB_HOST`
- `SUPABASE_DB_PORT`
- `SUPABASE_DB_NAME`
- `SUPABASE_DB_USER`
- `SUPABASE_DB_PASSWORD`

Do not commit `.env`, API keys, database passwords, or SMS credentials.

## Supabase setup

1. Create a Supabase project.
2. Open the SQL editor and run `supabase/schema.sql`.
3. Set the direct or pooled PostgreSQL values as environment variables in the hosted API.
4. Enable SSL where required.
5. Prefer Supabase transaction pooler port `6543` for serverless workloads.
6. Keep Row Level Security enabled. Application JWTs and server-side service credentials must enforce role/ownership policies. The included API currently owns authorization logic and must not be bypassed by granting anonymous database access.

The Supabase schema provides users, operators, drivers, tricycles, permits, payments, SMS logs/templates, and audit logs. It seeds the default admin with a bcrypt-compatible PostgreSQL password hash.

## SMS configuration

SMS delivery is intentionally provider-agnostic. With no `SMS_API_URL` or `SMS_API_KEY`, sends enter mock mode and are recorded as delivered for safe local testing. When configured, the API POSTs `{ to, message }` to `SMS_API_URL` with a bearer `SMS_API_KEY`.

Only registered operator mobile numbers should be used for bulk reminders. Failed sends remain in SMS logs for BPLD follow-up and can be retried.

## Payments

TRIPORTAL is not a payment processor. It records external provider references, amounts, status, timestamps, permit/operator links, and callbacks. Confirmed payments update permit payment status to `paid`; pending remains pending; failed remains unpaid.

## Vercel deployment

1. Deploy the Vite frontend with the repository root.
2. Set Vite environment variables in Vercel.
3. Set `VITE_API_BASE_URL` to the separately hosted API URL if it is not on the same origin.
4. `vercel.json` contains the SPA fallback for React Router routes.
5. Do not deploy the Express/MySQL API as one of Vercel's static/frontend routes.

For the frontend and API on separate origins, configure CORS to the exact Vercel domain and set Vercel environment variables only in the Vercel project. Host Express on a persistent Node host or convert it to a Laravel/Vercel-compatible serverless architecture. Avoid relying on ephemeral disk, local sessions, or SQLite.

Database hosting:

- Use Supabase PostgreSQL and pooled connections.
- Keep secrets server-side.
- Use short-lived JWTs and server-side bcrypt verification.
- Set connection limits, health checks, request timeouts, and no in-memory sessions.

## Testing checklist

- [ ] Default admin login succeeds with `admin@admin.com` / `adminpermit`.
- [ ] Invalid credentials and inactive accounts fail with clear errors.
- [ ] Operators can see/edit only their own operator, permit, payment, and SMS records.
- [ ] Drivers can see only records linked to their own operator/driver record.
- [ ] Direct unauthorized API requests return `403` and create a denied-access audit entry.
- [ ] `Active`, `Expiring Soon`, and `Expired` classifications match expiry dates and the 30-day threshold.
- [ ] Permit renewal updates expiry and status without bypassing role checks.
- [ ] Payment callbacks store reference, amount, status, timestamp, permit, and operator.
- [ ] SMS mock mode logs sends locally; provider mode logs failures and retries.
- [ ] CSV, XLSX, and PDF reports download with live summary data.
- [ ] Audit log captures login, payment, registration, resend, and denied-access actions.
- [ ] Mobile layouts remain usable for login and Admin navigation.
