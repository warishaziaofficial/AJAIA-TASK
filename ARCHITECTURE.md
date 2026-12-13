# Architecture & Product Prioritization Note

## 1. Product Prioritization & Scope Decisions
Within a 4–6 hour constraint, trying to replicate Google Docs' entire feature set (CRDTs, cursor presence, pagination engines, nested comments) leads to fragile demos. Instead, I prioritized **depth on the core single-player + asynchronous team workflow**:

1. **Coherent Editing & Durable Formatting:** Chose semantic HTML storage paired with strict server-side sanitization (`sanitize-html`). This preserves headings, emphasis, and lists cleanly across reloads without building a brittle custom AST serializer.
2. **High-Utility File Ingestion:** Teams frequently start drafts from existing Markdown specs, plain-text notes, or Word documents. Supporting `.txt`, `.md`, and `.docx` conversion directly into editable documents delivers immediate real-world utility.
3. **Unambiguous Ownership & Permission Enforcement:** Rather than cosmetic UI badges alone, authorization rules (`owner`, `edit`, `view`) are enforced on every backend route (`GET`, `PATCH`, `DELETE`, `POST /share`).

## 2. Technical Architecture
- **Frontend (`public/`):** Lightweight zero-bundler SPA using semantic HTML, CSS variables/flexbox layout, and debounced autosave (700ms) plus explicit "Save Now" feedback.
- **API Layer (`server.js`):** RESTful Express endpoints authenticated via the `x-user-id` session header mapped to seeded workspace accounts.
- **Persistence Layer (`db.js`):** Atomic write-and-rename JSON storage (`data/store.json`). Writing to a temporary file before `fs.renameSync` prevents partial writes or data corruption during concurrent saves.

## 3. Intentional Tradeoffs & Next Steps (With +2–4 Hours)
- **What Was Intentionally Deprioritized:**
  - *Real-time WebSocket co-editing / OT / CRDTs:* Overkill for demonstrating ownership, sharing ACLs, and document persistence within a 4-hour scope.
  - *Full OAuth / Password Auth:* Replaced with an instant persona switcher so reviewers can test multi-user sharing in seconds without managing multiple incognito windows.
- **Next Steps with 2–4 Additional Hours:**
  1. Swap `db.js` to SQLite (`better-sqlite3`) or Postgres for multi-instance horizontal scaling.
  2. Add **Export to Markdown / PDF** and **Document Version Snapshots** on manual save.
  3. Add lightweight **Polling / SSE sync** so open tabs refresh automatically when a collaborator saves changes.
