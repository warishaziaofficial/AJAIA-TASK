const FALLBACK_USERS = [
  { id: 'usr_warisha', name: 'Warisha (Product Eng)', email: 'warisha@ajaia.ai', role: 'Product Engineer' },
  { id: 'usr_alex', name: 'Alex Rivera', email: 'alex@ajaia.ai', role: 'Design Lead' },
  { id: 'usr_sam', name: 'Samira Patel', email: 'samira@ajaia.ai', role: 'Engineering Manager' }
];

const PAGE_HEIGHT_THRESHOLD = 1120;

const state = {
  users: [...FALLBACK_USERS],
  currentUserId: localStorage.getItem('ajaia_active_user') || 'usr_warisha',
  documents: [],
  activeDocId: null,
  searchQuery: '',
  autosaveTimer: null
};

const els = {
  activeUserSelect: document.getElementById('activeUserSelect'),
  newDocBtn: document.getElementById('newDocBtn'),
  fileUploadInput: document.getElementById('fileUploadInput'),
  docSearchInput: document.getElementById('docSearchInput'),
  ownedDocList: document.getElementById('ownedDocList'),
  sharedDocList: document.getElementById('sharedDocList'),
  ownedCount: document.getElementById('ownedCount'),
  sharedCount: document.getElementById('sharedCount'),
  emptyState: document.getElementById('emptyState'),
  editorShell: document.getElementById('editorShell'),
  docTitleInput: document.getElementById('docTitleInput'),
  ownershipBadge: document.getElementById('ownershipBadge'),
  saveStatus: document.getElementById('saveStatus'),
  wordCountMeta: document.getElementById('wordCountMeta'),
  saveNowBtn: document.getElementById('saveNowBtn'),
  shareModalBtn: document.getElementById('shareModalBtn'),
  deleteDocBtn: document.getElementById('deleteDocBtn'),
  toolbar: document.getElementById('toolbar'),
  editorSurface: document.getElementById('editorSurface'),
  pagesStack: document.getElementById('pagesStack'),
  shareModal: document.getElementById('shareModal'),
  closeShareModalBtn: document.getElementById('closeShareModalBtn'),
  shareDocSubtitle: document.getElementById('shareDocSubtitle'),
  shareForm: document.getElementById('shareForm'),
  shareUserSelect: document.getElementById('shareUserSelect'),
  shareAccessSelect: document.getElementById('shareAccessSelect'),
  collaboratorsList: document.getElementById('collaboratorsList'),
  toast: document.getElementById('toast')
};

function showToast(message) {
  if (!els.toast) return;
  els.toast.textContent = message;
  els.toast.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    els.toast.classList.add('hidden');
  }, 3000);
}

async function apiFetch(url, options = {}) {
  const headers = {
    'x-user-id': state.currentUserId,
    ...(options.headers || {})
  };
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

function getActiveDoc() {
  return state.documents.find((d) => d.id === state.activeDocId) || null;
}

function formatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getPagesContainer() {
  return els.pagesStack || document.getElementById('pagesStack');
}

function getAllPageElements() {
  const stack = getPagesContainer();
  if (stack) {
    return Array.from(stack.querySelectorAll('.doc-page'));
  }
  return els.editorSurface ? [els.editorSurface] : [];
}

function getCombinedEditorHtml() {
  const stack = getPagesContainer();
  if (stack) {
    const pages = Array.from(stack.querySelectorAll('.doc-page'));
    return pages.length ? pages.map((p) => p.innerHTML).join('') : '';
  }
  return els.editorSurface ? els.editorSurface.innerHTML : '';
}

function createPageElement(pageNumber, canEdit, html = '') {
  const page = document.createElement('article');
  page.className = 'doc-page';
  page.dataset.pageNumber = String(pageNumber);
  page.contentEditable = canEdit ? 'true' : 'false';
  page.spellcheck = true;
  page.innerHTML = html;

  page.addEventListener('input', () => {
    scheduleAutosave();
  });

  page.addEventListener('focus', () => {
    window.__lastFocusedPage = page;
  });

  return page;
}

function renumberPages(canEdit) {
  const stack = getPagesContainer();
  if (!stack) return;
  const pages = Array.from(stack.querySelectorAll('.doc-page'));
  pages.forEach((page, idx) => {
    page.dataset.pageNumber = String(idx + 1);
    page.contentEditable = canEdit ? 'true' : 'false';
  });
}

function renderDocumentPages(htmlContent, canEdit) {
  const stack = getPagesContainer();
  if (stack) {
    stack.innerHTML = '';

    const temp = document.createElement('div');
    temp.innerHTML = htmlContent || '<p></p>';
    const rawNodes = Array.from(temp.childNodes).filter((node) => {
      return !(node.nodeType === Node.TEXT_NODE && !node.textContent.trim());
    });

    const blocks = rawNodes.length
      ? rawNodes.map((node) => {
          if (node.nodeType === Node.TEXT_NODE) {
            const p = document.createElement('p');
            p.textContent = node.textContent;
            return p;
          }
          return node;
        })
      : [document.createElement('p')];

    let currentPage = createPageElement(1, canEdit, '');
    stack.appendChild(currentPage);
    window.__lastFocusedPage = currentPage;

    blocks.forEach((block) => {
      currentPage.appendChild(block);
      if (currentPage.scrollHeight > PAGE_HEIGHT_THRESHOLD && currentPage.children.length > 1) {
        currentPage.removeChild(block);
        const nextNum = stack.querySelectorAll('.doc-page').length + 1;
        currentPage = createPageElement(nextNum, canEdit, '');
        currentPage.appendChild(block);
        stack.appendChild(currentPage);
      }
    });

    renumberPages(canEdit);
    return;
  }

  if (els.editorSurface) {
    els.editorSurface.innerHTML = htmlContent || '';
    els.editorSurface.contentEditable = canEdit ? 'true' : 'false';
  }
}

function updateWordCount() {
  if (!els.wordCountMeta) return;
  const plain = getAllPageElements()
    .map((p) => p.innerText || '')
    .join(' ')
    .trim();
  const words = plain ? plain.split(/\s+/).length : 0;
  els.wordCountMeta.textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
}

function matchesSearch(doc) {
  const q = state.searchQuery.trim().toLowerCase();
  if (!q) return true;
  return (
    String(doc.title || '').toLowerCase().includes(q) ||
    String(doc.owner?.name || '').toLowerCase().includes(q)
  );
}

function closeShareModal() {
  if (els.shareModal) {
    els.shareModal.classList.add('hidden');
  }
}

function selectDocument(docId) {
  closeShareModal();
  state.activeDocId = docId;
  renderSidebar();
  renderEditor();
}

function renderSidebar() {
  if (!els.ownedDocList || !els.sharedDocList) return;

  const filtered = state.documents.filter(matchesSearch);
  const owned = filtered.filter((d) => d.isOwner);
  const shared = filtered.filter((d) => !d.isOwner);

  if (els.ownedCount) els.ownedCount.textContent = owned.length;
  if (els.sharedCount) els.sharedCount.textContent = shared.length;

  const renderList = (container, list, isSharedSection) => {
    container.innerHTML = '';
    if (!list.length) {
      const emptyLi = document.createElement('li');
      emptyLi.className = 'doc-item-meta';
      emptyLi.style.padding = '6px 12px';
      emptyLi.textContent = state.searchQuery
        ? 'No matching documents'
        : (isSharedSection ? 'No shared documents' : 'No owned documents');
      container.appendChild(emptyLi);
      return;
    }

    list.forEach((doc) => {
      const li = document.createElement('li');
      li.className = `doc-item ${doc.id === state.activeDocId ? 'active' : ''}`;
      li.dataset.docId = doc.id;
      const subText = isSharedSection
        ? `${doc.owner?.name || 'Owner'} · ${doc.accessRole === 'edit' ? 'Can edit' : 'View only'}`
        : `${(doc.sharedUsers || []).length} shared · ${formatTime(doc.updatedAt)}`;

      li.innerHTML = `
        <div class="doc-item-title">${escapeHtml(doc.title || 'Untitled Document')}</div>
        <div class="doc-item-meta">${escapeHtml(subText)}</div>
      `;
      li.addEventListener('click', () => selectDocument(doc.id));
      container.appendChild(li);
    });
  };

  renderList(els.ownedDocList, owned, false);
  renderList(els.sharedDocList, shared, true);
}

function renderEditor() {
  const doc = getActiveDoc();
  if (!doc) {
    if (els.editorShell) els.editorShell.classList.add('hidden');
    if (els.emptyState) els.emptyState.classList.remove('hidden');
    return;
  }

  if (els.emptyState) els.emptyState.classList.add('hidden');
  if (els.editorShell) els.editorShell.classList.remove('hidden');

  if (els.docTitleInput) els.docTitleInput.value = doc.title || '';

  const canEdit = Boolean(doc.isOwner || doc.accessRole === 'edit');
  renderDocumentPages(doc.content || '', canEdit);

  if (els.docTitleInput) els.docTitleInput.disabled = !canEdit;
  if (els.saveNowBtn) els.saveNowBtn.disabled = !canEdit;
  if (els.shareModalBtn) els.shareModalBtn.classList.toggle('hidden', !doc.isOwner);
  if (els.deleteDocBtn) els.deleteDocBtn.classList.toggle('hidden', !doc.isOwner);

  if (els.ownershipBadge) {
    if (doc.isOwner) {
      els.ownershipBadge.className = 'role-badge role-owner';
      els.ownershipBadge.textContent = 'Owned by you';
    } else {
      els.ownershipBadge.className = 'role-badge role-shared';
      els.ownershipBadge.textContent = `Shared · ${doc.accessRole === 'edit' ? 'Can edit' : 'View only'}`;
    }
  }

  if (els.saveStatus) {
    els.saveStatus.textContent = `Saved (${formatTime(doc.updatedAt)})`;
  }
  updateWordCount();
}

async function loadDocuments(preferredDocId = null) {
  const { documents } = await apiFetch('/api/documents');
  state.documents = Array.isArray(documents) ? documents : [];

  if (preferredDocId && state.documents.some((d) => d.id === preferredDocId)) {
    state.activeDocId = preferredDocId;
  } else if (!state.documents.some((d) => d.id === state.activeDocId)) {
    state.activeDocId = state.documents[0] ? state.documents[0].id : null;
  }

  renderSidebar();
  renderEditor();
}

async function saveCurrentDocument() {
  const doc = getActiveDoc();
  if (!doc) return;
  const canEdit = doc.isOwner || doc.accessRole === 'edit';
  if (!canEdit) return;

  const title = (els.docTitleInput?.value || '').trim() || 'Untitled Document';
  const content = getCombinedEditorHtml();

  if (els.saveStatus) els.saveStatus.textContent = 'Saving...';
  try {
    const { document: updated } = await apiFetch(`/api/documents/${doc.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title, content })
    });
    const idx = state.documents.findIndex((d) => d.id === updated.id);
    if (idx >= 0) state.documents[idx] = updated;
    if (els.saveStatus) els.saveStatus.textContent = `Saved (${formatTime(updated.updatedAt)})`;
    renderSidebar();
  } catch (err) {
    if (els.saveStatus) els.saveStatus.textContent = 'Save failed';
    showToast(err.message);
  }
}

function scheduleAutosave() {
  updateWordCount();
  if (els.saveStatus) els.saveStatus.textContent = 'Unsaved changes...';
  clearTimeout(state.autosaveTimer);
  state.autosaveTimer = setTimeout(saveCurrentDocument, 700);
}

function renderCollaboratorsList(doc) {
  if (!els.collaboratorsList) return;
  els.collaboratorsList.innerHTML = '';

  const ownerName = doc.owner?.name || 'Document Owner';
  const ownerEmail = doc.owner?.email || '';
  const ownerLi = document.createElement('li');
  ownerLi.className = 'access-row';
  ownerLi.innerHTML = `<span><strong>${escapeHtml(ownerName)}</strong>${ownerEmail ? ` · ${escapeHtml(ownerEmail)}` : ''}</span><span>Owner</span>`;
  els.collaboratorsList.appendChild(ownerLi);

  (doc.sharedUsers || []).forEach((collab) => {
    const li = document.createElement('li');
    li.className = 'access-row';
    li.innerHTML = `
      <span>${escapeHtml(collab.name)} · <em>${collab.access === 'edit' ? 'Can edit' : 'Can view'}</em></span>
      <button type="button" class="revoke-btn" data-user-id="${escapeHtml(collab.userId)}">Remove</button>
    `;
    li.querySelector('.revoke-btn').addEventListener('click', async () => {
      try {
        const { document: updated } = await apiFetch(`/api/documents/${doc.id}/share/${collab.userId}`, {
          method: 'DELETE'
        });
        const idx = state.documents.findIndex((d) => d.id === updated.id);
        if (idx >= 0) state.documents[idx] = updated;
        renderCollaboratorsList(updated);
        renderSidebar();
        showToast(`Removed access for ${collab.name}`);
      } catch (err) {
        showToast(err.message);
      }
    });
    els.collaboratorsList.appendChild(li);
  });
}

async function openShareModal() {
  const doc = getActiveDoc();
  if (!doc || !els.shareModal) return;

  if (!state.users.length) {
    try {
      const { users } = await apiFetch('/api/users');
      state.users = Array.isArray(users) && users.length ? users : [...FALLBACK_USERS];
    } catch (_err) {
      state.users = [...FALLBACK_USERS];
    }
  }

  if (els.shareDocSubtitle) {
    els.shareDocSubtitle.textContent = `Document: "${doc.title}"`;
  }
  if (els.shareUserSelect) {
    els.shareUserSelect.innerHTML = '';
    const availableMembers = state.users.filter((u) => u.id !== doc.ownerId);
    const submitBtn = els.shareForm?.querySelector('button[type="submit"]');

    if (!availableMembers.length) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'No other workspace members available';
      els.shareUserSelect.appendChild(opt);
      els.shareUserSelect.disabled = true;
      if (submitBtn) submitBtn.disabled = true;
    } else {
      els.shareUserSelect.disabled = false;
      if (submitBtn) submitBtn.disabled = false;
      availableMembers.forEach((u) => {
        const opt = document.createElement('option');
        opt.value = u.id;
        opt.textContent = `${u.name} (${u.email})`;
        els.shareUserSelect.appendChild(opt);
      });
    }
  }

  renderCollaboratorsList(doc);
  els.shareModal.classList.remove('hidden');
}

function populateUserDropdown() {
  if (!els.activeUserSelect) return;
  if (!state.users.some((u) => u.id === state.currentUserId)) {
    state.currentUserId = state.users[0]?.id || 'usr_warisha';
  }

  els.activeUserSelect.innerHTML = '';
  state.users.forEach((u) => {
    const opt = document.createElement('option');
    opt.value = u.id;
    opt.textContent = `${u.name} — ${u.role}`;
    if (u.id === state.currentUserId) opt.selected = true;
    els.activeUserSelect.appendChild(opt);
  });
}

function bindEvents() {
  els.closeShareModalBtn?.addEventListener('click', closeShareModal);
  els.shareModal?.addEventListener('click', (e) => {
    if (e.target === els.shareModal) closeShareModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && els.shareModal && !els.shareModal.classList.contains('hidden')) {
      closeShareModal();
    }
  });

  els.activeUserSelect?.addEventListener('change', async (e) => {
    closeShareModal();
    state.currentUserId = e.target.value;
    localStorage.setItem('ajaia_active_user', state.currentUserId);
    try {
      await loadDocuments();
      showToast(`Switched to ${els.activeUserSelect.selectedOptions[0]?.textContent || 'account'}`);
    } catch (err) {
      showToast(err.message);
    }
  });

  els.docSearchInput?.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderSidebar();
  });

  els.newDocBtn?.addEventListener('click', async () => {
    closeShareModal();
    try {
      const { document: created } = await apiFetch('/api/documents', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Untitled Document',
          content: '<p>Start writing here...</p>'
        })
      });
      await loadDocuments(created.id);
      els.docTitleInput?.focus();
      els.docTitleInput?.select();
      showToast('Created new document');
    } catch (err) {
      showToast(err.message);
    }
  });

  els.fileUploadInput?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    closeShareModal();

    const formData = new FormData();
    formData.append('file', file);

    try {
      const { document: imported } = await apiFetch('/api/documents/import', {
        method: 'POST',
        body: formData
      });
      await loadDocuments(imported.id);
      showToast(`Imported "${file.name}"`);
    } catch (err) {
      showToast(err.message);
    } finally {
      e.target.value = '';
    }
  });

  els.toolbar?.addEventListener('click', (e) => {
    const btn = e.target.closest('.fmt-btn');
    if (!btn) return;
    const cmd = btn.dataset.cmd;
    const val = btn.dataset.val || null;
    const targetPage = window.__lastFocusedPage || getAllPageElements()[0] || els.editorSurface;
    if (!targetPage) return;
    targetPage.focus();
    document.execCommand(cmd, false, val);
    scheduleAutosave();
  });

  els.docTitleInput?.addEventListener('input', scheduleAutosave);
  els.editorSurface?.addEventListener('input', scheduleAutosave);
  els.saveNowBtn?.addEventListener('click', () => {
    clearTimeout(state.autosaveTimer);
    saveCurrentDocument();
    showToast('Document saved');
  });

  els.deleteDocBtn?.addEventListener('click', async () => {
    const doc = getActiveDoc();
    if (!doc || !doc.isOwner) return;
    closeShareModal();
    try {
      await apiFetch(`/api/documents/${doc.id}`, { method: 'DELETE' });
      await loadDocuments();
      showToast('Document deleted');
    } catch (err) {
      showToast(err.message);
    }
  });

  els.shareModalBtn?.addEventListener('click', openShareModal);

  els.shareForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const doc = getActiveDoc();
    if (!doc || !els.shareUserSelect?.value) return;

    try {
      const { document: updated } = await apiFetch(`/api/documents/${doc.id}/share`, {
        method: 'POST',
        body: JSON.stringify({
          userId: els.shareUserSelect.value,
          access: els.shareAccessSelect?.value || 'edit'
        })
      });
      const idx = state.documents.findIndex((d) => d.id === updated.id);
      if (idx >= 0) state.documents[idx] = updated;
      renderCollaboratorsList(updated);
      renderSidebar();
      showToast('Sharing updated');
    } catch (err) {
      showToast(err.message);
    }
  });
}

async function init() {
  bindEvents();
  populateUserDropdown();

  try {
    const { users } = await apiFetch('/api/users');
    if (Array.isArray(users) && users.length) {
      state.users = users;
      populateUserDropdown();
    }
  } catch (_err) {
    // Keep fallback users if API is still starting
  }

  try {
    await loadDocuments();
  } catch (err) {
    showToast(err.message);
  }
}

init();