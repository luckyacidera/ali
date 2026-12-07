# Activated installations

Cloudflare Workers + D1 backend for ALI's `install_first_launch` event. It counts **Activated installations**, not downloads, people, or active users. Reinstalling or clearing app data may produce a new ID. Existing users count when they first launch a build with tracking enabled; historical installs cannot be reconstructed.

## Deploy

You need a Cloudflare account and Node.js 22.13+ (Node 24 LTS recommended). Workers and D1 have free tiers; check [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) and [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) before deploying. No custom domain is required; the `workers.dev` HTTPS address works.

From the repository root:

```powershell
cd backend
npm ci
Copy-Item wrangler.example.jsonc wrangler.jsonc
npx wrangler login
npx wrangler d1 create ali-activations
```

The real `wrangler.jsonc` stays local and is ignored by Git; commit `wrangler.example.jsonc` instead. On an existing setup, keep your current configuration rather than copying the example over it.

Copy the returned database ID into `database_id` in `wrangler.jsonc`. This ID is configuration, not a secret. If your account already uses rate-limit namespaces 1001–1003, choose three unused namespace IDs.

```powershell
npm run db:remote
npx wrangler secret put ADMIN_PASSWORD
npm run deploy
```

At the secret prompt, enter a **unique random password of at least 24 ASCII characters**. Keep it in your password manager, never in source files or the desktop app. Wrangler stores it as a Worker secret. `wrangler login` handles deployment authorization separately; the app never gets your Cloudflare token or owner password.

Open `https://ali-activations.YOUR-SUBDOMAIN.workers.dev/admin` and sign in with username **admin** and your owner password. This page shows the total. The same credentials protect `GET /admin/stats`, which returns:

```json
{"metric":"Activated installations","total":123}
```

## Connect the desktop build

Use your real deployed URL, then build a **new installer**:

```powershell
cd ..
$env:ALI_INSTALL_TRACKING_URL = 'https://ali-activations.YOUR-SUBDOMAIN.workers.dev/v1/events'
npm run desktop:build
Remove-Item Env:ALI_INSTALL_TRACKING_URL
```

The endpoint is public configuration compiled into Rust. It must use HTTPS, with no embedded credentials, query string, or fragment. **Never put admin credentials in this variable or a `VITE_` variable.** Development builds never report. Release builds without this variable do not report. Previously built installers do not gain tracking automatically.

On the first successful main-UI load, Rust creates `activation.json` in ALI's app-data directory. It stores a random UUIDv4, original app version/OS/time, and `reported: false`. The network request runs on a background thread, has an eight-second timeout, validates TLS, and does not follow redirects. UI startup does not await it. Failed/offline requests retain the same event and retry on the next app launch. Only a 2xx response with a matching `ok`, event name, and installation ID marks it reported. Two app processes share an OS file lock. A corrupt state file fails closed instead of silently minting another ID.

## Validation, deduplication and privacy

- Collector: `POST /v1/events` with exactly `event`, `installationId`, `appVersion`, `os`, and UTC `timestamp`. Body limit: 1 KB. Unknown fields, malformed IDs/versions/timestamps and unsupported operating systems are rejected. Old timestamps remain valid for offline retries.
- D1's primary key and insert trigger update the total atomically. Duplicate/concurrent retries do not increase it. Totals use a single-row counter rather than scanning every installation.
- Cloudflare rate-limit bindings cap collector traffic at 600/minute and each installation ID at 6/minute; admin requests at 30/minute. These are basic, approximate per-Cloudflare-location limits, not strict global quotas. No IP address is used as a rate-limit key or saved by this code.
- A public collector cannot prove an ID came from a genuine install. Rate limiting reduces abuse but cannot make this a fraud-proof or sales metric. A client-side "secret" would not solve this.
- The app does not send names, email, vault contents, files, hardware IDs, or machine names. The backend stores only the five event fields (event type is implicit in the table) plus receipt time. It does not log request bodies, IDs, authorization headers, IP addresses, or user agents. Worker observability is disabled. Cloudflare necessarily handles connection metadata under its own platform policies.
- The setup/unlock screen discloses reporting in configured release builds. `activation.json`, Wrangler local state, `.dev.vars`, databases, and environment files are ignored by Git.
- Do not clear the D1 database during an upgrade: clients already marked reported will not automatically re-report. Preserve/backup the database in Cloudflare and restrict dashboard access to yourself.

## Local checks

```powershell
npm ci
npm run check
npm test
npm run db:local
npm run dev
```

Use an ignored `.dev.vars` file with `ADMIN_PASSWORD` for the local admin page. Local HTTP is allowed only for localhost; the published client never sends over HTTP. Tests use an in-memory SQLite database and mocked rate-limit bindings, never your Cloudflare account.

The default rate limiter configuration is documented by [Cloudflare](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/). To inspect the exact count independently, run `npx wrangler d1 execute ali-activations --remote --command "SELECT total FROM activation_totals WHERE id = 1"` after logging in.
