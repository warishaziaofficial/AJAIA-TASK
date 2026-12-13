# AI-Native Workflow Note

## 1. AI Tools Used
- **LLM Engineering Partner (Gemini):** Used for architectural scoping, boilerplate generation for Express routes, `mammoth`/`marked` parsing pipelines, and edge-case test scenario design.

## 2. Where AI Materially Sped Up Execution
- **Rapid Scaffolding & Boilerplate:** Generated the initial Express API structure, CSS layout shell, and seeded data fixtures in minutes, freeing time to focus on UX polish and permission boundaries.
- **Format Conversion Pipeline:** Quickly wired together `mammoth` (`.docx`), `marked` (`.md`), and paragraph-preserving `.txt` conversion with unified HTML output.

## 3. What AI Output Was Changed or Rejected
- **Rejected Raw `innerHTML` Persistence:** Initial AI-generated draft stored raw client HTML directly into storage. I rejected this and added server-side `sanitize-html` allowlisting (`h1`, `h2`, `p`, `strong`, `em`, `u`, `ul`, `ol`, `li`) so imported `.docx`/`.md` files or pasted rich text cannot inject unsafe scripts or broken layout styles.
- **Changed Direct `fs.writeFileSync` to Atomic Writes:** Replaced naive JSON file overwrites with a write-to-temp-file + `fs.renameSync` pattern in `db.js` to avoid corrupted JSON state during rapid autosave bursts.
- **Tightened Permission Checks:** Added explicit distinction between `Can edit` and `Can view` collaborators on `PATCH /api/documents/:id` rather than treating all shared users as editors.

## 4. Verification & Reliability Checks
- **Automated Integration Suite (`tests/api.test.js`):** Verified end-to-end document creation, unauthorized read rejection (`403`), view-only write rejection (`403`), and `.md` file upload parsing into HTML lists/headings.
- **Manual Multi-Persona Walkthrough:** Tested switching between Warisha, Alex, and Samira across browser reloads to confirm sidebar grouping (`My Documents` vs. `Shared With Me`) and persistence.
