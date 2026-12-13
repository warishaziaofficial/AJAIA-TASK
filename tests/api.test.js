const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { JsonStore } = require('../src/store/jsonStore');
const { createApp } = require('../server');

function startTestServer() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ajaia-docs-test-'));
  const dataFile = path.join(tmpDir, 'store.json');
  const store = new JsonStore(dataFile);
  const app = createApp({ store });

  return new Promise((resolve) => {
    const server = app.listen(0, () => {
      const { port } = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        close: () =>
          new Promise((done) => {
            server.close(() => {
              fs.rmSync(tmpDir, { recursive: true, force: true });
              done();
            });
          })
      });
    });
  });
}

test('full document lifecycle: create, edit, share, enforce permissions, and import markdown', async () => {
  const srv = await startTestServer();
  try {
    const createRes = await fetch(`${srv.baseUrl}/api/documents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user-id': 'usr_warisha' },
      body: JSON.stringify({
        title: 'Architecture Rollout',
        content: '<h1>Rollout Plan</h1><p><strong>Phase 1</strong> complete.</p>'
      })
    });
    assert.equal(createRes.status, 201);
    const { document: created } = await createRes.json();
    assert.equal(created.title, 'Architecture Rollout');
    assert.equal(created.isOwner, true);

    const deniedRes = await fetch(`${srv.baseUrl}/api/documents/${created.id}`, {
      headers: { 'x-user-id': 'usr_sam' }
    });
    assert.equal(deniedRes.status, 403);

    const shareRes = await fetch(`${srv.baseUrl}/api/documents/${created.id}/share`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user-id': 'usr_warisha' },
      body: JSON.stringify({ userId: 'usr_sam', access: 'view' })
    });
    assert.equal(shareRes.status, 200);

    const readRes = await fetch(`${srv.baseUrl}/api/documents/${created.id}`, {
      headers: { 'x-user-id': 'usr_sam' }
    });
    assert.equal(readRes.status, 200);
    const { document: samView } = await readRes.json();
    assert.equal(samView.isOwner, false);
    assert.equal(samView.accessRole, 'view');

    const editAttempt = await fetch(`${srv.baseUrl}/api/documents/${created.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-user-id': 'usr_sam' },
      body: JSON.stringify({ title: 'Unauthorized Rename' })
    });
    assert.equal(editAttempt.status, 403);

    const formData = new FormData();
    formData.append(
      'file',
      new Blob(['# Sprint Notes\n\n- Ship MVP\n- Verify tests'], { type: 'text/markdown' }),
      'sprint-notes.md'
    );
    const importRes = await fetch(`${srv.baseUrl}/api/documents/import`, {
      method: 'POST',
      headers: { 'x-user-id': 'usr_warisha' },
      body: formData
    });
    assert.equal(importRes.status, 201);
    const { document: imported } = await importRes.json();
    assert.equal(imported.title, 'sprint-notes');
    assert.match(imported.content, /<h1>Sprint Notes<\/h1>/);
    assert.match(imported.content, /<li>Ship MVP<\/li>/);
  } finally {
    await srv.close();
  }
});
