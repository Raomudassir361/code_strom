<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>
  
# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

## Project structure

- `client/` - React + Vite frontend
- `server/` - Express + MongoDB API

## Deploy to Vercel

Set the Vercel project Root Directory to the repository root. The root `vercel.json`
builds `client/` with Vite, publishes its `dist/` files, and includes that build
in the Express function. The server's `vercel-build` script also generates the
frontend before the function is bundled, so its SPA fallback can serve React
Router routes. The `outputDirectory` is `client/dist`; this overrides any
dashboard setting such as `build`. Keep the generated `client/dist/` directory
out of source control.

View your app in AI Studio: https://ai.studio/apps/08473dfb-44ab-47cf-8638-b7b60539ff36

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies with `npm install --prefix client` and `npm install --prefix server`.
2. Set the environment variables in `server/.env`: `MONGODB_URI`, a random `JWT_SECRET` (32+ characters), and an `ADMIN_EMAIL` / `ADMIN_PASSWORD` (8+ characters). If MongoDB SRV DNS lookups fail with `ECONNREFUSED`, set `MONGODB_DNS_SERVER` to a working DNS resolver IP.
3. Start the backend with `npm --prefix server run dev` and the frontend with `npm --prefix client run dev` in separate terminals.
4. Build the frontend with `npm --prefix client run build`.

The app can start without `.env`, but database-backed features will be unavailable until MongoDB is configured.

The Vite client proxies `/api` requests to the backend during development.
# code_strom
