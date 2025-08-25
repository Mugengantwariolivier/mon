# MON SHOP CO. LTD

This repo contains an Express + SQLite app with static frontend in `public/`.

## Local development

```bash
npm install
npm start
```

App starts at http://localhost:3000

## Deploy to Vercel

- Vercel will use `/api/index.js` as the Serverless Function entry, reusing the Express app from `server.js`.
- Static files under `public/` are served by Vercel Edge with the provided `vercel.json`.

> ⚠️ SQLite does **not** work on Vercel for persistent data. Use an external Postgres (e.g. Neon) in production.
Set `DATABASE_URL` and migrate your code to use Postgres.
