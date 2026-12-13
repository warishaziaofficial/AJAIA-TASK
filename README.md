# Ajaia Docs — Lightweight Collaborative Document Editor

A focused, full-stack collaborative document editor built for the **Ajaia Full Stack Product Engineer** assessment.

## Features Included
- **Rich-Text Document Creation & Editing:** Create, rename, delete, autosave, and manually save documents with support for Headings (`H1`, `H2`), Body text, **Bold**, *Italic*, <u>Underline</u>, Bulleted lists, and Numbered lists.
- **File Import Workflow (`.txt`, `.md`, `.docx`):** Upload `.txt`, `.md`, or `.docx` files (up to 5 MB) to automatically parse and convert them into sanitized, editable rich-text documents.
- **Ownership & Team Sharing:** Seeded workspace accounts (`Warisha`, `Alex Rivera`, `Samira Patel`) with instant account switching in the header, clear sidebar separation between **My Documents** and **Shared With Me**, owner-controlled sharing (`Can edit` / `Can view`), and backend permission enforcement.
- **Durable Persistence:** Atomic JSON file persistence (`data/store.json`) with HTML sanitization (`sanitize-html`) so documents, formatting, and sharing ACLs survive page refreshes and server restarts with zero external database setup required.

## Tech Stack
- **Backend:** Node.js + Express (`server.js`, `db.js`)
- **File Parsing & Security:** `mammoth` (`.docx` to HTML), `marked` (`.md` to HTML), `multer` (in-memory upload validation), `sanitize-html` (XSS protection)
- **Frontend:** Vanilla HTML/CSS/JavaScript (`public/`) for zero-build-step portability and crisp responsiveness
- **Testing:** Node built-in test runner (`node --test tests/api.test.js`)

## Local Setup & Run Instructions

### Prerequisites
- Node.js **v20+** (uses native `fetch`, `FormData`, and `node --test`)

### Installation & Start
```bash
npm install
npm start
```
Open `http://localhost:3000` in your browser.

### Running Automated Tests
```bash
npm test
```

## Seeded Test Accounts (No Password Required)
Use the **Active Account** dropdown in the top-right navigation bar to switch personas and verify sharing flows:
1. **Warisha (Product Eng)** — `warisha@ajaia.ai` (Default active user; owns *Q4 Internal Productivity Spec*)
2. **Alex Rivera** — `alex@ajaia.ai` (Design Lead; owns *Design Critique & UX Guardrails*, collaborator on Warisha's spec)
3. **Samira Patel** — `samira@ajaia.ai` (Engineering Manager; used to test granting/revoking access from scratch)

## Deployment Notes
This application is ready for one-click deployment on **Render**, **Railway**, **Fly.io**, or **Replit**:
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Environment Variables:** `PORT` (automatically injected by most hosts) and optional `DATA_FILE` path if mounting a persistent disk volume.
