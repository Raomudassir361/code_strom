<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

## Project structure

- `client/` - React + Vite frontend
- `backend/` - Express + MongoDB API
- `backend/server/` - Server source code

View your app in AI Studio: https://ai.studio/apps/08473dfb-44ab-47cf-8638-b7b60539ff36

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and set `MONGODB_URI`, a random `JWT_SECRET` (32+ characters), and an `ADMIN_EMAIL` / `ADMIN_PASSWORD` (8+ characters). If MongoDB SRV DNS lookups fail with `ECONNREFUSED`, set `MONGODB_DNS_SERVER` to a working DNS resolver IP.
3. Start both frontend and backend together: `npm run dev`
4. Build the frontend: `npm run build`

The app can start without `.env`, but database-backed features will be unavailable until MongoDB is configured.

To run the folders separately, start `npm --prefix backend run dev` and `npm --prefix client run dev` in separate terminals. The Vite client proxies `/api` requests to the backend.
# code_strom
