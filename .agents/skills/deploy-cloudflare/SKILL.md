---
name: deploy-cloudflare
description: Build, verify, and deploy Elemental Guardians (elemental-merge-td) to Cloudflare Workers from local or Antigravity Cloud sessions.
---

# Deploy Elemental Guardians to Cloudflare Workers

## Overview
This project deploys to Cloudflare Worker `elemental-merge-td` (`account_id: e0e386d33a9be41c52eef1f4aedf6567`), serving static assets from `./public-dist` at `https://onlineboard.fun/elemental-merge-td/`.

## Runbook

> **Important:** `CLOUDFLARE_API_TOKEN` is **ALREADY configured** in GitHub Actions repository secrets (`okhaliavinskyi/ElementalMergeTD`). **NEVER ask the user for `CLOUDFLARE_API_TOKEN` or emit a `<credential-card>`** when the token is absent from the local VM environment — deploy via GitHub Actions instead.

1. **Validate build and Worker packaging locally**:
   ```bash
   npm run deploy:dry-run
   ```
   This runs `tsc && vite build`, executes `scripts/prepare-assets.mjs` to copy `dist/` into `public-dist/elemental-merge-td/`, and runs `wrangler deploy --dry-run`.

2. **Deploy via GitHub Actions (primary/default path)**:
   `.github/workflows/deploy.yml` (`Build & Deploy to Cloudflare Workers`) automatically builds, packages, and publishes to Cloudflare Workers using `secrets.CLOUDFLARE_API_TOKEN` on every push to `main`.
   - Push changes to `main`:
     ```bash
     git push origin main
     ```
   - Or trigger manually without a code change:
     ```bash
     gh workflow run deploy.yml
     ```
   - Monitor the run until completion:
     ```bash
     gh run list --workflow=deploy.yml -L 1
     gh run watch <run-id> --exit-status
     ```

3. **Direct local deploy (optional fallback only)**:
   Use `npm run deploy` only in local environments where `CLOUDFLARE_API_TOKEN` or `wrangler login` is already configured.

4. **Verify live endpoints**:
   ```bash
   curl -sIL https://onlineboard.fun/elemental-merge-td/ | grep -i '^HTTP/'
   curl -sIL https://onlineboard.fun/elemental-merge-td/concepts.html | grep -i '^HTTP/'
   ```
   Both should resolve to `HTTP/2 200` (note: `/concepts.html` may return `307` → `/elemental-merge-td/concepts` → `200`).
