function createRequireUser(store) {
  return function requireUser(req, res, next) {
    const requestedId = req.header('x-user-id') || 'usr_warisha';
    const user = store.getUserById(requestedId);
    if (!user) {
      return res.status(401).json({ error: 'Invalid user session. Select a valid user.' });
    }
    req.currentUser = user;
    next();
  };
}

module.exports = { createRequireUser };
