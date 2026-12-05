# Project Launch Checklist (Unified MERN Stack)

Department-wise and phase-wise Project Launch Checklist implemented with **MongoDB**, **Express**, **React (Vite)**, and **Node.js** in a single unified project structure (one `package.json`, one `server.js` backend, and one `src/App.jsx` frontend).

## Project Structure

```text
├── package.json       # Single package.json for both backend & frontend
├── .env               # PORT, MONGODB_URI, CLIENT_ORIGIN
├── vite.config.js     # Vite config with /api proxy -> http://localhost:5000
├── index.html         # React entry HTML
├── server.js          # Combined backend: MongoDB, Mongoose model, 381 seed items, REST API & static dist
└── src/
    ├── main.jsx       # React mount entry
    ├── App.jsx        # Combined frontend: API client, checklist views, filters, add-item modal
    └── styles.css     # Light/dark theme styles
```

## Setup & Running

### 1. Prerequisites
- Node.js 18+
- MongoDB running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas connection string in `.env`.

### 2. Install Dependencies
```bash
npm install
```

### 3. Run in Development
```bash
npm run dev
```
- Frontend (Vite): `http://localhost:5173`
- Backend API (Express): `http://localhost:5000/api/checklist`

> On first startup, `server.js` automatically seeds all 381 checklist items (16 departments, 5 phases) into MongoDB if the collection is empty. You can also run `npm run seed` or `npm run seed:wipe` to reset progress.

### 4. Production Build
```bash
npm run build
npm start
```
`server.js` serves the built `dist/` bundle and the `/api/*` endpoints from a single server.
