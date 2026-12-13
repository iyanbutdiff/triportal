# TRIPORTAL

TRIPORTAL is a responsive portal for the Naujan Municipal Business Permit and License Division (BPLD) to manage tricycle permits, operators, drivers, tricycles, payments, SMS reminders, reports, and audit logs.

## Scope

- Tricycle permits only.
- BPLD administrators/staff approve, issue, renew, and manage permits.
- Administrators may add a tricycle while issuing a permit; operators may register tricycles from their own dashboard. New tricycles are linked to the selected or authenticated operator.
- Operators may view/manage their own operator profile, tricycles, permits, payment history, and SMS history.
- Operators and drivers may view and print permits available to their account; drivers may view only their own linked records.
- Adding a tricycle creates the vehicle record; BPLD still reviews and issues its permit separately.
- No unrelated permit categories, fare/sales accounting, inventory, or offline sync.

## Stack

- React 18, Vite, and TypeScript
- Express REST API
- Supabase PostgreSQL
- JWT authentication and bcrypt password hashing
- PDF, CSV, and XLSX exports

## Prerequisites

- Node.js 20+
- npm
- A Supabase project

## 1. Create the Supabase database

1. Create a project at Supabase.
2. Open **SQL Editor**.
3. Run [supabase/schema.sql](supabase/schema.sql).
4. The schema creates all TRIPORTAL tables and does not seed a demo administrator account.

   ### Operator and driver accounts

   Operators register through `/register` and receive an `operator` role linked to their operator profile. If BPLD already created the operator profile, the applicant must enter the matching name, phone, birth date, and registered email so the account can be safely linked instead of creating a duplicate.

   Drivers register with their license number and expiry date plus the email of their linked operator. The account receives the `driver` role and is linked to that operator. BPLD staff accounts use the `staff` role; administrator access is reserved for `admin` and `staff`.

   Successful sign-in redirects users to their role dashboard. The API independently enforces the role and owner scope; hiding a page in the frontend is not the security boundary.

Use a separate production password outside local development.

## 2. Obtain database connection settings

In Supabase, open **Connect** and select the **Transaction pooler** connection.

Collect:

- Host
- Port, normally `6543`
- Database name: `postgres`
- Database user, normally `postgres.<project-reference>`
- Database password

For a server using persistent Node process, the direct session pooler or direct PostgreSQL host may be used. Transaction pooler port `6543` is preferable for serverless environments.

## 3. Configure local environment

```powershell
cd "C:\Users\Ian Louise\Desktop\Triportal"
Copy-Item .env.example .env
```

Set these values in `.env`:

```dotenv
SUPABASE_DB_HOST=aws-0-region.pooler.supabase.com
SUPABASE_DB_PORT=6543
SUPABASE_DB_NAME=postgres
SUPABASE_DB_USER=postgres.project-reference
SUPABASE_DB_PASSWORD=your-supabase-database-password
SUPABASE_DB_SSL=true
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=8h
GOOGLE_CLIENT_ID=replace-with-google-oauth-client-id
GOOGLE_CLIENT_SECRET=replace-with-google-oauth-client-secret
GOOGLE_REDIRECT_URI=http://localhost:4000/api/auth/google/callback
GOOGLE_FRONTEND_CALLBACK_URI=http://localhost:5173/auth/google/callback
CORS_ORIGIN=http://localhost:5173
```

Generate a JWT secret:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Never commit `.env`, database passwords, Supabase keys, JWT secrets, or SMS credentials.

For Google sign-in, create a Google OAuth 2.0 **Web application** client and add
`http://localhost:4000/api/auth/google/callback` as an authorized redirect URI.
Set the client ID and secret in `.env`. Google sign-in matches the verified Google
email to an active account already registered in TRIPORTAL.

## 4. Install and run

```powershell
npm install
npm run server
```

Start a second terminal:

```powershell
npm run dev
```

Open the Vite URL, normally `http://localhost:5173`.

Verify the database connection:

```powershell
Invoke-RestMethod http://localhost:4000/api/health
```

## Supabase security

The Node API connects directly to Supabase PostgreSQL using server-side credentials. It must remain server-side and is never exposed through Vite.

The schema enables Row Level Security on application tables. The API performs role and ownership authorization for these operations. Supabase RLS policies must also be finalized before granting browser sessions direct table access. Do not enable anonymous direct access merely to make the prototype work.

Recommended direct policies:

- No anonymous access.
- Admin/staff access to BPLD records.
- Operator access only where `operator_id` matches the operator identity.
- Driver access only where `operator_id` matches the driver's linked operator.

## SMS configuration

When `SMS_API_URL` and `SMS_API_KEY` are empty, SMS sends use safe mock delivery and are recorded in Supabase.

```dotenv
SMS_API_URL=https://your-sms-provider.example/messages
SMS_API_KEY=your-provider-api-key
SMS_TIMEOUT_MS=10000
```

SMS delivery is provider-agnostic and POSTs `{ to, message }` to the configured endpoint with bearer authentication.

## Payment configuration

TRIPORTAL records external payment provider activity; it is not a processor or bank.

Payment callbacks record:

- Reference
- Amount
- Status: `pending`, `confirmed`, or `failed`
- Timestamp
- Permit and operator linkage

## Vercel deployment

The repository includes a Vercel serverless Express entrypoint at
`api/index.js`. The `/api/*` routes are sent to it before the React SPA fallback.

### Vercel environment variables

```dotenv
SUPABASE_DB_HOST=
SUPABASE_DB_PORT=6543
SUPABASE_DB_NAME=postgres
SUPABASE_DB_USER=
SUPABASE_DB_PASSWORD=
SUPABASE_DB_SSL=true
DB_POOL_MAX=5
DB_CONNECT_TIMEOUT_MS=10000
JWT_SECRET=
JWT_EXPIRES_IN=8h
CORS_ORIGIN=https://tripotal.vercel.app
SMS_API_URL=
SMS_API_KEY=
SMS_TIMEOUT_MS=10000
```

Set the variables in Vercel under **Project → Settings → Environment Variables**
for Production (and Preview if needed). Use the exact Vercel domain in
`CORS_ORIGIN`, with no trailing slash.

Add this frontend variable in Vercel as a **Config** value:

```dotenv
VITE_API_BASE_URL=https://tripotal.vercel.app
```

Do not append `/api` or include a trailing slash. Redeploy after changing
environment variables.

The serverless function uses the Supabase pooled connection settings. Keep
database credentials and `JWT_SECRET` server-side only.

## Testing checklist

- [ ] Supabase health endpoint succeeds.
- [ ] Admin/staff login works with an approved account.
- [ ] Invalid credentials return `401`.
- [ ] Admin/staff sign in to `/admin`; operator and driver accounts land on their own portal.
- [ ] A user cannot open another role’s dashboard by entering its URL.
- [ ] Operators can access only owned permits, payments, and SMS logs.
- [ ] Drivers can access only linked records.
- [ ] Unauthorized API calls return `403` and create audit entries.
- [ ] Permit status refresh produces active, expiring-soon, and expired records.
- [ ] Payment callbacks update permit payment status.
- [ ] SMS mock/provider failures are logged and retryable.
- [ ] PDF, CSV, and XLSX exports download successfully.
- [ ] Audit logs record key actions.
- [ ] Mobile layouts remain usable.
