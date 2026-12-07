# ALI

A local-first Windows workspace built with Tauri, React, and TypeScript.

Includes an encrypted credential vault, notes, tasks, calendar, folders, job tracking, income and expenses, plus a desktop notch widget with music controls and a Pomodoro timer.

## Run

Requires Node.js 20+, Rust, Microsoft C++ Build Tools, and WebView2.

```powershell
npm ci
npm run desktop:dev
```

## Build

```powershell
npm run desktop:build
```

Keep your master password, recovery key, and encrypted backups private. Personal workspace data and local development artifacts are excluded from this repository.

## Activated installations

Optional first-launch tracking uses Cloudflare Workers + D1. See [backend setup](backend/README.md) for deployment, privacy details, and the owner dashboard. Reporting is disabled in development builds and until an HTTPS endpoint is configured for a release build.

[Historical currency conversion and offline cache](docs/historical-currency.md)
