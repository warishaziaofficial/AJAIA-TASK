const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DEFAULT_DATA_PATH = path.join(__dirname, '..', '..', 'data', 'store.json');

const SEED_USERS = [
  {
    id: 'usr_warisha',
    name: 'Warisha (Product Eng)',
    email: 'warisha@ajaia.ai',
    role: 'Product Engineer'
  },
  {
    id: 'usr_alex',
    name: 'Alex Rivera',
    email: 'alex@ajaia.ai',
    role: 'Design Lead'
  },
  {
    id: 'usr_sam',
    name: 'Samira Patel',
    email: 'samira@ajaia.ai',
    role: 'Engineering Manager'
  }
];

function createSeedState() {
  const now = new Date().toISOString();
  return {
    users: SEED_USERS,
    documents: [
      {
        id: 'doc_welcome_spec',
        title: 'Q4 Internal Productivity Spec',
        content: `<h1>Q4 Internal Productivity Spec</h1><p>Welcome to <strong>Ajaia Docs</strong> — a focused, lightweight collaborative editor built for fast team alignment.</p><h2>Core Priorities</h2><ul><li>Ship a clean, structured rich-text editing experience without clutter.</li><li>Support seamless <u>.txt, .md, and .docx</u> ingestion into editable drafts.</li><li>Make document ownership and sharing permissions clear and reliable.</li></ul><p><em>Tip:</em> Switch active accounts in the top-right selector to test shared access and read-only enforcement.</p>`,
        ownerId: 'usr_warisha',
        sharedWith: [
          { userId: 'usr_alex', access: 'edit', sharedAt: now }
        ],
        createdAt: now,
        updatedAt: now
      },
      {
        id: 'doc_design_notes',
        title: 'Design Critique & UX Guardrails',
        content: `<h2>Design Critique Notes</h2><p>Key takeaways from reviewing the workspace layout and editor flow:</p><ol><li>Keep toolbar controls focused on high-signal structure (headings, emphasis, lists).</li><li>Separate <strong>My Documents</strong> from <strong>Shared With Me</strong> clearly in the sidebar.</li><li>Display unambiguous save state and permission badges on every document.</li></ol>`,
        ownerId: 'usr_alex',
        sharedWith: [
          { userId: 'usr_warisha', access: 'edit', sharedAt: now }
        ],
        createdAt: now,
        updatedAt: now
      }
    ]
  };
}

class JsonStore {
  constructor(filePath = process.env.DATA_FILE || DEFAULT_DATA_PATH) {
    this.filePath = filePath;
    this.ensureInitialized();
  }

  ensureInitialized() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(this.filePath)) {
      this.writeState(createSeedState());
    }
  }

  readState() {
    this.ensureInitialized();
    const raw = fs.readFileSync(this.filePath, 'utf8');
    return JSON.parse(raw);
  }

  writeState(state) {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${this.filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
  }

  getUsers() {
    return this.readState().users;
  }

  getUserById(userId) {
    return this.getUsers().find((u) => u.id === userId) || null;
  }

  getUserByEmail(email) {
    const normalized = String(email || '').trim().toLowerCase();
    return this.getUsers().find((u) => u.email.toLowerCase() === normalized) || null;
  }

  enrichDocument(doc, currentUserId, usersById) {
    const owner = usersById.get(doc.ownerId) || { id: doc.ownerId, name: 'Unknown', email: '' };
    const isOwner = doc.ownerId === currentUserId;
    const shareEntry = doc.sharedWith.find((s) => s.userId === currentUserId);
    const accessRole = isOwner ? 'owner' : (shareEntry ? shareEntry.access : 'none');

    return {
      ...doc,
      owner,
      isOwner,
      accessRole,
      sharedUsers: doc.sharedWith.map((entry) => {
        const u = usersById.get(entry.userId) || { id: entry.userId, name: 'Unknown', email: '' };
        return {
          userId: entry.userId,
          name: u.name,
          email: u.email,
          access: entry.access,
          sharedAt: entry.sharedAt
        };
      })
    };
  }

  listAccessibleDocuments(userId) {
    const state = this.readState();
    const usersById = new Map(state.users.map((u) => [u.id, u]));

    return state.documents
      .filter((doc) => doc.ownerId === userId || doc.sharedWith.some((s) => s.userId === userId))
      .map((doc) => this.enrichDocument(doc, userId, usersById))
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }

  getDocumentForUser(docId, userId) {
    const state = this.readState();
    const doc = state.documents.find((d) => d.id === docId);
    if (!doc) return { error: 'NOT_FOUND' };

    const isOwner = doc.ownerId === userId;
    const shareEntry = doc.sharedWith.find((s) => s.userId === userId);
    if (!isOwner && !shareEntry) {
      return { error: 'FORBIDDEN' };
    }

    const usersById = new Map(state.users.map((u) => [u.id, u]));
    return { document: this.enrichDocument(doc, userId, usersById) };
  }

  createDocument({ title, content, ownerId }) {
    const state = this.readState();
    const now = new Date().toISOString();
    const doc = {
      id: `doc_${crypto.randomBytes(6).toString('hex')}`,
      title: title || 'Untitled Document',
      content: content || '<p></p>',
      ownerId,
      sharedWith: [],
      createdAt: now,
      updatedAt: now
    };
    state.documents.push(doc);
    this.writeState(state);
    const usersById = new Map(state.users.map((u) => [u.id, u]));
    return this.enrichDocument(doc, ownerId, usersById);
  }

  updateDocument(docId, userId, updates) {
    const state = this.readState();
    const idx = state.documents.findIndex((d) => d.id === docId);
    if (idx === -1) return { error: 'NOT_FOUND' };

    const doc = state.documents[idx];
    const isOwner = doc.ownerId === userId;
    const shareEntry = doc.sharedWith.find((s) => s.userId === userId);

    if (!isOwner && !shareEntry) {
      return { error: 'FORBIDDEN' };
    }
    if (!isOwner && shareEntry.access !== 'edit') {
      return { error: 'READ_ONLY' };
    }

    if (typeof updates.title === 'string') {
      const trimmed = updates.title.trim();
      if (!trimmed) return { error: 'INVALID_TITLE' };
      doc.title = trimmed.slice(0, 160);
    }

    if (typeof updates.content === 'string') {
      doc.content = updates.content;
    }

    doc.updatedAt = new Date().toISOString();
    state.documents[idx] = doc;
    this.writeState(state);

    const usersById = new Map(state.users.map((u) => [u.id, u]));
    return { document: this.enrichDocument(doc, userId, usersById) };
  }

  deleteDocument(docId, userId) {
    const state = this.readState();
    const idx = state.documents.findIndex((d) => d.id === docId);
    if (idx === -1) return { error: 'NOT_FOUND' };
    if (state.documents[idx].ownerId !== userId) return { error: 'FORBIDDEN' };

    state.documents.splice(idx, 1);
    this.writeState(state);
    return { deleted: true };
  }

  shareDocument(docId, ownerId, targetUserId, access = 'edit') {
    const state = this.readState();
    const idx = state.documents.findIndex((d) => d.id === docId);
    if (idx === -1) return { error: 'NOT_FOUND' };

    const doc = state.documents[idx];
    if (doc.ownerId !== ownerId) return { error: 'FORBIDDEN' };
    if (targetUserId === ownerId) return { error: 'CANNOT_SHARE_WITH_OWNER' };

    const targetUser = state.users.find((u) => u.id === targetUserId);
    if (!targetUser) return { error: 'TARGET_USER_NOT_FOUND' };

    const validAccess = access === 'view' ? 'view' : 'edit';
    const existingIdx = doc.sharedWith.findIndex((s) => s.userId === targetUserId);
    if (existingIdx >= 0) {
      doc.sharedWith[existingIdx].access = validAccess;
    } else {
      doc.sharedWith.push({
        userId: targetUserId,
        access: validAccess,
        sharedAt: new Date().toISOString()
      });
    }

    doc.updatedAt = new Date().toISOString();
    state.documents[idx] = doc;
    this.writeState(state);

    const usersById = new Map(state.users.map((u) => [u.id, u]));
    return { document: this.enrichDocument(doc, ownerId, usersById) };
  }

  revokeShare(docId, ownerId, targetUserId) {
    const state = this.readState();
    const idx = state.documents.findIndex((d) => d.id === docId);
    if (idx === -1) return { error: 'NOT_FOUND' };

    const doc = state.documents[idx];
    if (doc.ownerId !== ownerId) return { error: 'FORBIDDEN' };

    doc.sharedWith = doc.sharedWith.filter((s) => s.userId !== targetUserId);
    doc.updatedAt = new Date().toISOString();
    state.documents[idx] = doc;
    this.writeState(state);

    const usersById = new Map(state.users.map((u) => [u.id, u]));
    return { document: this.enrichDocument(doc, ownerId, usersById) };
  }
}

module.exports = { JsonStore, SEED_USERS };
