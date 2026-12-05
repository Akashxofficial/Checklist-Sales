# Project Launch Checklist (Unified MERN Stack — Vercel Ready)

Department-wise and phase-wise Project Launch Checklist built with **MongoDB Atlas**, **Express**, **React (Vite)**, and **Node.js**, configured for one-click **Vercel** deployment with real-time multi-user sync.

## Project Structure

```text
├── package.json       # Single package.json for backend & frontend
├── vercel.json        # Vercel build, SPA rewrites & /api/* serverless routing
├── api/
│   └── index.js       # Vercel Serverless Function entrypoint (exports Express app)
├── server.js          # Express API, cached Mongoose connection, SyncState versioning, seed data
├── vite.config.js     # Vite dev proxy (/api -> http://localhost:5000)
├── index.html         # React entry HTML
├── .env               # Local environment variables (gitignored)
└── src/
    ├── main.jsx       # React mount entry
    ├── App.jsx        # Responsive UI, pagination, real-time sync engine
    └── styles.css     # Light/dark responsive design system
```

## Real-Time Sync Architecture
- **Atomic Revision Versioning (`SyncState`)**: Every mutation (`PATCH`, `POST`, `DELETE`) atomically increments a monotonic `version` in MongoDB.
- **Lightweight Delta Sync (`GET /api/checklist/sync?since=<version>`)**: Clients poll every 3s while the tab is visible; when unchanged, the server responds with a ~35-byte `{ changed: false, version }` payload without scanning collections.
- **Instant Cross-Tab Sync**: `BroadcastChannel` propagates edits across open browser tabs in 0ms.
- **Conflict-Safe Merging**: In-flight local edits (`pendingItemsRef`) are protected so background sync never overwrites an item you are currently editing.
- **Zero Stale CDN Caching**: All `/api/*` endpoints send `Cache-Control: no-store`.

## Local Development

```bash
npm install
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api/checklist`

## Deploying to Vercel

### 1. MongoDB Atlas Network Access
In MongoDB Atlas → **Network Access** → **Add IP Address** → allow `0.0.0.0/0` so Vercel Serverless Functions can connect from any region.

### 2. Set Environment Variables in Vercel
Add the following Environment Variable in **Vercel Project Settings → Environment Variables** (for Production, Preview, and Development):
- `MONGODB_URI`: `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/project_launch_checklist?retryWrites=true&w=majority`

### 3. Deploy
- **Via Git**: Push to GitHub/GitLab/Bitbucket and import the repo in Vercel — `vercel.json` automatically builds `dist/` and deploys `api/index.js`.
- **Via CLI**:
  ```bash
  npx vercel --prod
  ```
