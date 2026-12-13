const express = require('express');
const path = require('path');
const { JsonStore } = require('./src/store/jsonStore');
const { createRequireUser } = require('./src/middleware/requireUser');
const { createDocumentRouter } = require('./src/routes/documents');

function createApp(options = {}) {
  const app = express();
  const store = options.store || new JsonStore();
  const requireUser = createRequireUser(store);

  app.use(express.json({ limit: '2mb' }));
  app.use(express.static(path.join(__dirname, 'public')));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/api/users', (_req, res) => {
    res.json({ users: store.getUsers() });
  });

  app.use('/api/documents', createDocumentRouter(store, requireUser));

  app.get('*', (_req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });

  return app;
}

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`Ajaia Docs running at http://localhost:${PORT}`);
  });
}

module.exports = { createApp };
