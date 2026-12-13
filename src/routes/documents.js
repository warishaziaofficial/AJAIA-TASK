const express = require('express');
const multer = require('multer');
const { sanitizeDocumentHtml, parseUploadedFileToDocument } = require('../services/documentImporter');

function createDocumentRouter(store, requireUser) {
  const router = express.Router();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 }
  });

  router.get('/', requireUser, (req, res) => {
    const documents = store.listAccessibleDocuments(req.currentUser.id);
    res.json({ documents });
  });

  router.post('/import', requireUser, (req, res) => {
    upload.single('file')(req, res, async (uploadErr) => {
      if (uploadErr) {
        if (uploadErr.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ error: 'File exceeds the 5 MB upload limit.' });
        }
        return res.status(400).json({ error: `Upload error: ${uploadErr.message}` });
      }

      try {
        const parsed = await parseUploadedFileToDocument(req.file);
        const document = store.createDocument({
          title: parsed.title,
          content: parsed.content,
          ownerId: req.currentUser.id
        });
        res.status(201).json({ document });
      } catch (err) {
        res.status(err.statusCode || 422).json({ error: err.message });
      }
    });
  });

  router.get('/:id', requireUser, (req, res) => {
    const result = store.getDocumentForUser(req.params.id, req.currentUser.id);
    if (result.error === 'NOT_FOUND') return res.status(404).json({ error: 'Document not found' });
    if (result.error === 'FORBIDDEN') return res.status(403).json({ error: 'You do not have access to this document' });
    res.json({ document: result.document });
  });

  router.post('/', requireUser, (req, res) => {
    const rawTitle = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const title = (rawTitle || 'Untitled Document').slice(0, 160);
    const content = sanitizeDocumentHtml(req.body.content || '<p>Start writing here...</p>');

    const document = store.createDocument({
      title,
      content,
      ownerId: req.currentUser.id
    });

    res.status(201).json({ document });
  });

  router.patch('/:id', requireUser, (req, res) => {
    const updates = {};
    if (req.body.title !== undefined) {
      if (typeof req.body.title !== 'string' || !req.body.title.trim()) {
        return res.status(400).json({ error: 'Document title cannot be empty' });
      }
      updates.title = req.body.title.trim();
    }
    if (req.body.content !== undefined) {
      if (typeof req.body.content !== 'string') {
        return res.status(400).json({ error: 'Document content must be a string' });
      }
      updates.content = sanitizeDocumentHtml(req.body.content);
    }

    const result = store.updateDocument(req.params.id, req.currentUser.id, updates);
    if (result.error === 'NOT_FOUND') return res.status(404).json({ error: 'Document not found' });
    if (result.error === 'FORBIDDEN') return res.status(403).json({ error: 'You do not have access to this document' });
    if (result.error === 'READ_ONLY') return res.status(403).json({ error: 'You have view-only access to this document' });
    if (result.error === 'INVALID_TITLE') return res.status(400).json({ error: 'Document title cannot be empty' });

    res.json({ document: result.document });
  });

  router.delete('/:id', requireUser, (req, res) => {
    const result = store.deleteDocument(req.params.id, req.currentUser.id);
    if (result.error === 'NOT_FOUND') return res.status(404).json({ error: 'Document not found' });
    if (result.error === 'FORBIDDEN') return res.status(403).json({ error: 'Only the document owner can delete it' });
    res.json({ deleted: true });
  });

  router.post('/:id/share', requireUser, (req, res) => {
    const { userId, email, access } = req.body || {};
    let targetUser = null;

    if (userId) {
      targetUser = store.getUserById(userId);
    } else if (email) {
      targetUser = store.getUserByEmail(email);
    }

    if (!targetUser) {
      return res.status(404).json({ error: 'Target user not found. Choose a valid workspace member.' });
    }

    const result = store.shareDocument(
      req.params.id,
      req.currentUser.id,
      targetUser.id,
      access === 'view' ? 'view' : 'edit'
    );

    if (result.error === 'NOT_FOUND') return res.status(404).json({ error: 'Document not found' });
    if (result.error === 'FORBIDDEN') return res.status(403).json({ error: 'Only the document owner can manage sharing' });
    if (result.error === 'CANNOT_SHARE_WITH_OWNER') {
      return res.status(400).json({ error: 'You already own this document' });
    }

    res.json({ document: result.document });
  });

  router.delete('/:id/share/:targetUserId', requireUser, (req, res) => {
    const result = store.revokeShare(req.params.id, req.currentUser.id, req.params.targetUserId);
    if (result.error === 'NOT_FOUND') return res.status(404).json({ error: 'Document not found' });
    if (result.error === 'FORBIDDEN') return res.status(403).json({ error: 'Only the document owner can revoke access' });
    res.json({ document: result.document });
  });

  return router;
}

module.exports = { createDocumentRouter };
