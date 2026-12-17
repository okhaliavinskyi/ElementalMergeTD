---
name: deploy-cloudflare
description: Build, verify, and deploy Elemental Guardians (elemental-merge-td) to Cloudflare Workers from local or Antigravity Cloud sessions.
---

# Deploy Elemental Guardians to Cloudflare Workers

## Overview
This project deploys to Cloudflare Worker `elemental-merge-td` (`account_id: e0e386d33a9be41c52eef1f4aedf6567`), serving static assets from `./public-dist` at `https://onlineboard.fun/elemental-merge-td/`.

## Runbook

1. **Validate build and Worker packaging**:
   ```bash
   npm run deploy:dry-run
   ```
   This runs `tsc && vite build`, executes `scripts/prepare-assets.mjs` to copy `dist/` into `public-dist/elemental-merge-td/`, and runs `wrangler deploy --dry-run`.

2. **Deploy to Cloudflare**:
   ```bash
   npm run deploy
   ```
   This runs the full build, packages `public-dist/elemental-merge-td/`, and publishes via `wrangler deploy`.

3. **If `CLOUDFLARE_API_TOKEN` is missing in an Antigravity Cloud session**:
   - `scripts/deploy-cloudflare.mjs` checks `CLOUDFLARE_API_TOKEN` (or local `wrangler whoami`) and exits with instructions instead of hanging on OAuth.
   - Instruct the user to add `CLOUDFLARE_API_TOKEN` (with `Account -> Workers Scripts -> Edit` on account `e0e386d33a9be41c52eef1f4aedf6567`) under **Project Settings -> Environment -> Environment variables** (NOT Network secrets, because Wrangler checks `process.env.CLOUDFLARE_API_TOKEN` locally before opening network connections).

4. **Verify live endpoints**:
   ```bash
   curl -sI https://onlineboard.fun/elemental-merge-td/ | head -n 5
   curl -sI https://onlineboard.fun/elemental-merge-td/concepts.html | head -n 5
   ```
   Both should return `HTTP/2 200`.
