# Submission Checklist — Ajaia Full Stack Product Engineer Assessment

## Included Artifacts
1. **Source Code (`ajaia-docs-collab.zip` / repository folder):**
   - `server.js` — Express REST API, file import pipeline, and permission middleware
   - `db.js` — Atomic JSON persistence store and seeded workspace accounts
   - `public/index.html`, `public/styles.css`, `public/app.js` — Collaborative rich-text editor frontend
   - `tests/api.test.js` — End-to-end automated API & permission integration tests
   - `package.json` — Dependencies and npm scripts (`npm start`, `npm test`)
2. **Documentation:**
   - `README.md` — Local setup, run instructions, seeded credentials, and deployment guide
   - `ARCHITECTURE.md` — System architecture, prioritization rationale, and +2–4 hour roadmap
   - `AI_WORKFLOW.md` — AI tools used, human-in-the-loop refinements, and verification methods
   - `SUBMISSION.md` — This manifest
3. **Links to Fill Before Final Upload:**
   - **Live Deployment URL:** `[Paste your Render / Railway / Replit URL here]`
   - **Walkthrough Video URL (3–5 min):** `[Paste your unlisted Loom / YouTube / Google Drive link here]`
   - **Google Drive Folder Link:** `[Paste your shared Google Drive folder URL here]`

## Current Status Summary
- **Working End-to-End:** Document CRUD, rich-text formatting toolbar (H1, H2, Body, Bold, Italic, Underline, Bulleted & Numbered lists), debounced autosave + manual save, `.txt`/`.md`/`.docx` file upload & conversion, multi-user account switcher, owner-managed sharing (`Can edit` / `Can view`), persistence across refreshes, and automated tests.
- **Intentionally Scoped Out:** Real-time character-by-character WebSocket cursors and external OAuth login (replaced with instant seeded account switching for frictionless reviewer evaluation).
