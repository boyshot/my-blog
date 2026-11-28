/**
 * admin.js — Admin panel logic
 *
 * Handles:
 *  - Login / logout with JWT stored in localStorage
 *  - Post CRUD (create, inline edit, delete)
 *  - Comment deletion (lazy-loaded per post on expand)
 *
 * Requirements: 4.5, 5.8, 6.4
 */

import { apiFetch, JWT_KEY } from './api.js';

// ---------------------------------------------------------------------------
// DOM references
// ---------------------------------------------------------------------------
const loginSection = document.getElementById('login-section');
const adminSection = document.getElementById('admin-section');
const loginForm = document.getElementById('login-form');
const loginError = document.getElementById('login-error');
const loginSubmitBtn = document.getElementById('login-submit-btn');
const logoutBtn = document.getElementById('logout-btn');
const adminFeedback = document.getElementById('admin-feedback');
const createPostForm = document.getElementById('create-post-form');
const newPostTitle = document.getElementById('new-post-title');
const newPostBody = document.getElementById('new-post-body');
const createPostBtn = document.getElementById('create-post-btn');
const postsList = document.getElementById('posts-list');
const refreshPostsBtn = document.getElementById('refresh-posts-btn');

// ---------------------------------------------------------------------------
// UI helpers
// ---------------------------------------------------------------------------

/** Show the admin panel and hide the login form. */
function showAdmin() {
  loginSection.classList.add('d-none');
  adminSection.classList.remove('d-none');
  logoutBtn.classList.remove('d-none');
  loadPosts();
}

/** Show the login form and hide the admin panel. */
function showLogin() {
  adminSection.classList.add('d-none');
  loginSection.classList.remove('d-none');
  logoutBtn.classList.add('d-none');
  loginError.classList.add('d-none');
  loginError.textContent = '';
}

/**
 * Show a dismissible feedback banner at the top of the admin section.
 * @param {string} message
 * @param {'success'|'danger'|'warning'} [type='success']
 */
function showFeedback(message, type = 'success') {
  const isSuccess = type === 'success';
  adminFeedback.className = isSuccess
    ? 'p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-between shadow-sm transition-all'
    : 'p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center justify-between shadow-sm transition-all';

  adminFeedback.innerHTML = `
    <div class="flex items-center gap-3">
      <svg class="w-5 h-5 ${isSuccess ? 'text-emerald-600' : 'text-rose-600'} flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        ${
          isSuccess
            ? '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>'
            : '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>'
        }
      </svg>
      <span class="text-sm font-medium">${escapeHtml(message)}</span>
    </div>
    <button type="button" class="text-slate-400 hover:text-slate-600 p-1" aria-label="Fechar" onclick="this.closest('#admin-feedback').classList.add('d-none')">
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
    </button>
  `;

  adminFeedback.classList.remove('d-none');
  setTimeout(() => {
    adminFeedback.classList.add('d-none');
  }, 5000);
}

/**
 * Minimal HTML escaping to prevent XSS when inserting user content.
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/** Format an ISO date string to a locale-friendly short date in Portuguese. */
function formatDate(iso) {
  return new Date(iso).toLocaleDateString('pt-BR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = loginForm.username.value.trim();
  const password = loginForm.password.value.trim();

  loginError.classList.add('d-none');
  loginError.textContent = '';

  if (!username || !password) {
    loginError.textContent = 'Informe usuário e senha para continuar.';
    loginError.classList.remove('d-none');
    return;
  }

  loginSubmitBtn.disabled = true;
  loginSubmitBtn.innerHTML = `
    <svg class="animate-spin -ml-1 mr-2 h-4 w-4 text-white inline-block" fill="none" viewBox="0 0 24 24">
      <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
      <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
    <span>Entrando...</span>
  `;

  try {
    const res = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });

    if (res.ok) {
      const data = await res.json();
      localStorage.setItem(JWT_KEY, data.access_token);
      loginForm.reset();
      showAdmin();
    } else {
      const err = await res.json().catch(() => ({}));
      loginError.textContent = err.message ?? 'Usuário ou senha inválidos.';
      loginError.classList.remove('d-none');
    }
  } catch {
    loginError.textContent = 'Erro ao conectar ao servidor. Tente novamente.';
    loginError.classList.remove('d-none');
  } finally {
    loginSubmitBtn.disabled = false;
    loginSubmitBtn.innerHTML = `
      <span>Entrar no Painel</span>
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3"/>
      </svg>
    `;
  }
});

logoutBtn.addEventListener('click', () => {
  localStorage.removeItem(JWT_KEY);
  showLogin();
});

// ---------------------------------------------------------------------------
// Posts list & Accordion
// ---------------------------------------------------------------------------

/**
 * Fetch all posts and render them into #posts-list.
 * Comments are loaded lazily when the user expands a post accordion.
 */
async function loadPosts() {
  postsList.innerHTML = '<p class="text-slate-500 text-center py-6 text-sm">Carregando artigos...</p>';

  try {
    const res = await apiFetch('/posts');
    if (!res.ok) {
      postsList.innerHTML = `<p class="text-rose-600 text-center py-6 text-sm">Falha ao carregar artigos (HTTP ${res.status}).</p>`;
      return;
    }

    const posts = await res.json();

    if (posts.length === 0) {
      postsList.innerHTML = '<p class="text-slate-400 text-center py-6 text-sm">Nenhum artigo encontrado. Crie o primeiro acima!</p>';
      return;
    }

    postsList.innerHTML = '';
    const wrapper = document.createElement('div');
    wrapper.className = 'space-y-3';
    wrapper.id = 'postsAccordion';

    posts.forEach((post) => {
      wrapper.appendChild(buildPostAccordionItem(post, 'postsAccordion'));
    });

    postsList.appendChild(wrapper);
  } catch {
    postsList.innerHTML = '<p class="text-rose-600 text-center py-6 text-sm">Erro de conexão ao carregar artigos.</p>';
  }
}

/**
 * Build a Tailwind accordion item for a single post summary.
 * Comments are fetched lazily when the item is first expanded.
 * @param {{ id: number, title: string, summary: string, createdAt: string }} post
 * @param {string} accordionId
 * @returns {HTMLElement}
 */
function buildPostAccordionItem(post, accordionId) {
  const collapseId = `collapse-${post.id}`;

  const item = document.createElement('div');
  item.className = 'border border-slate-200/90 rounded-2xl overflow-hidden bg-white shadow-sm transition-all hover:border-blue-200';
  item.dataset.postId = post.id;

  item.innerHTML = `
    <div class="px-5 py-4 flex items-center justify-between cursor-pointer select-none bg-slate-50/50 hover:bg-blue-50/30 transition-colors accordion-toggle">
      <div class="flex items-center gap-3 flex-grow min-w-0 pr-4">
        <div class="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs flex-shrink-0">
          #${post.id}
        </div>
        <div class="min-w-0 flex-grow">
          <h3 class="text-sm font-bold text-slate-900 truncate">${escapeHtml(post.title)}</h3>
          <span class="text-xs text-slate-400 font-medium">${formatDate(post.createdAt)}</span>
        </div>
      </div>

      <div class="flex items-center gap-2 flex-shrink-0">
        <button
          class="text-xs font-semibold px-2.5 py-1.5 rounded-lg text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200/60 transition-colors edit-post-btn"
          type="button"
          data-post-id="${post.id}"
          aria-label="Editar post: ${escapeHtml(post.title)}"
        >
          Editar
        </button>
        <button
          class="text-xs font-semibold px-2.5 py-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200/60 transition-colors delete-post-btn"
          type="button"
          data-post-id="${post.id}"
          aria-label="Excluir post: ${escapeHtml(post.title)}"
        >
          Excluir
        </button>
        <svg class="w-4 h-4 text-slate-400 transform transition-transform chevron-icon ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/>
        </svg>
      </div>
    </div>

    <!-- Expandable Details Area -->
    <div id="${collapseId}" class="d-none border-t border-slate-100 p-5 bg-white space-y-4">
      <!-- Summary Preview -->
      <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-600 leading-relaxed post-summary-preview">
        ${escapeHtml(post.summary ?? 'Sem resumo disponível.')}
      </div>

      <!-- Inline Edit Form (Hidden by default) -->
      <div class="edit-form p-5 rounded-2xl bg-blue-50/60 border border-blue-200/80 space-y-3 d-none" id="edit-form-${post.id}">
        <div class="flex items-center justify-between">
          <h4 class="text-xs font-bold text-blue-900 uppercase tracking-wider">Editar Publicação</h4>
          <span class="text-xs text-blue-600 font-semibold">Post #${post.id}</span>
        </div>
        <div>
          <label for="edit-title-${post.id}" class="block text-xs font-semibold text-slate-700 mb-1">Título</label>
          <input
            type="text"
            id="edit-title-${post.id}"
            class="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
          />
        </div>
        <div>
          <label for="edit-body-${post.id}" class="block text-xs font-semibold text-slate-700 mb-1">Conteúdo</label>
          <textarea
            id="edit-body-${post.id}"
            rows="5"
            class="w-full rounded-xl border border-slate-300 p-3.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 resize-y"
          ></textarea>
        </div>
        <div class="flex items-center gap-2 pt-1">
          <button
            class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-all save-edit-btn"
            type="button"
            data-post-id="${post.id}"
          >
            Salvar Alterações
          </button>
          <button
            class="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold transition-all cancel-edit-btn"
            type="button"
            data-post-id="${post.id}"
          >
            Cancelar
          </button>
        </div>
        <div class="edit-feedback mt-2 text-xs font-medium" aria-live="polite"></div>
      </div>

      <!-- Comments Moderation Section -->
      <div class="comments-section pt-2" id="comments-section-${post.id}">
        <p class="text-slate-400 text-xs italic">Carregando comentários...</p>
      </div>
    </div>
  `;

  const toggleHeader = item.querySelector('.accordion-toggle');
  const collapseEl = item.querySelector(`#${collapseId}`);
  const chevron = item.querySelector('.chevron-icon');
  let commentsLoaded = false;

  // Toggle collapse
  toggleHeader.addEventListener('click', async (e) => {
    // Ignore clicks on buttons inside header
    if (e.target.closest('button')) return;

    const isHidden = collapseEl.classList.contains('d-none');
    if (isHidden) {
      collapseEl.classList.remove('d-none');
      chevron.classList.add('rotate-180');
      if (!commentsLoaded) {
        commentsLoaded = true;
        await loadPostComments(post.id);
      }
    } else {
      collapseEl.classList.add('d-none');
      chevron.classList.remove('rotate-180');
    }
  });

  // Wire edit button
  item.querySelector('.edit-post-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    collapseEl.classList.remove('d-none');
    chevron.classList.add('rotate-180');
    openEditForm(post.id, post.title);
  });

  // Wire delete button
  item.querySelector('.delete-post-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    deletePost(post.id, post.title);
  });

  // Wire save / cancel edit
  item.querySelector('.save-edit-btn').addEventListener('click', () => {
    saveEdit(post.id);
  });
  item.querySelector('.cancel-edit-btn').addEventListener('click', () => {
    closeEditForm(post.id);
  });

  return item;
}

// ---------------------------------------------------------------------------
// Post edit
// ---------------------------------------------------------------------------

/**
 * Fetch the full post body and reveal the inline edit form.
 * @param {number} postId
 * @param {string} currentTitle - used as optimistic fallback title
 */
async function openEditForm(postId, currentTitle) {
  const editForm = document.getElementById(`edit-form-${postId}`);
  const titleInput = document.getElementById(`edit-title-${postId}`);
  const bodyTextarea = document.getElementById(`edit-body-${postId}`);
  const feedbackEl = editForm.querySelector('.edit-feedback');

  feedbackEl.textContent = 'Carregando...';
  feedbackEl.className = 'edit-feedback mt-2 text-xs font-medium text-slate-500';
  editForm.classList.remove('d-none');

  try {
    const res = await apiFetch(`/posts/${postId}`);
    if (!res.ok) {
      feedbackEl.textContent = `Falha ao carregar artigo (HTTP ${res.status}).`;
      feedbackEl.className = 'edit-feedback mt-2 text-xs font-medium text-rose-600';
      return;
    }
    const post = await res.json();
    titleInput.value = post.title;
    bodyTextarea.value = post.body;
    feedbackEl.textContent = '';
    titleInput.focus();
  } catch {
    feedbackEl.textContent = 'Erro de conexão ao carregar artigo.';
    feedbackEl.className = 'edit-feedback mt-2 text-xs font-medium text-rose-600';
  }
}

/** Hide the inline edit form for a post. */
function closeEditForm(postId) {
  const editForm = document.getElementById(`edit-form-${postId}`);
  editForm.classList.add('d-none');
  editForm.querySelector('.edit-feedback').textContent = '';
}

/**
 * Validate and submit the inline edit form for a post via PUT /posts/:id.
 * @param {number} postId
 */
async function saveEdit(postId) {
  const editForm = document.getElementById(`edit-form-${postId}`);
  const titleInput = document.getElementById(`edit-title-${postId}`);
  const bodyTextarea = document.getElementById(`edit-body-${postId}`);
  const feedbackEl = editForm.querySelector('.edit-feedback');
  const saveBtn = editForm.querySelector('.save-edit-btn');

  const title = titleInput.value.trim();
  const body = bodyTextarea.value.trim();

  if (!title || !body) {
    feedbackEl.textContent = 'Título e conteúdo são obrigatórios.';
    feedbackEl.className = 'edit-feedback mt-2 text-xs font-medium text-rose-600';
    return;
  }

  saveBtn.disabled = true;
  saveBtn.textContent = 'Salvando...';
  feedbackEl.textContent = '';

  try {
    const res = await apiFetch(`/posts/${postId}`, {
      method: 'PUT',
      body: JSON.stringify({ title, body }),
    });

    if (res.ok) {
      closeEditForm(postId);
      showFeedback('Artigo atualizado com sucesso.');
      await loadPosts();
    } else {
      const err = await res.json().catch(() => ({}));
      feedbackEl.textContent = err.message ?? `Falha ao atualizar (HTTP ${res.status}).`;
      feedbackEl.className = 'edit-feedback mt-2 text-xs font-medium text-rose-600';
    }
  } catch {
    feedbackEl.textContent = 'Erro de conexão ao salvar.';
    feedbackEl.className = 'edit-feedback mt-2 text-xs font-medium text-rose-600';
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Salvar Alterações';
  }
}

// ---------------------------------------------------------------------------
// Post delete
// ---------------------------------------------------------------------------

/**
 * Confirm and delete a post via DELETE /posts/:id, then reload the list.
 * @param {number} postId
 * @param {string} title
 */
async function deletePost(postId, title) {
  if (!confirm(`Deseja realmente excluir o artigo "${title}" e todos os seus comentários? Esta ação não pode ser desfeita.`)) {
    return;
  }

  try {
    const res = await apiFetch(`/posts/${postId}`, { method: 'DELETE' });
    if (res.ok) {
      showFeedback('Artigo excluído com sucesso.');
      await loadPosts();
    } else {
      showFeedback(`Falha ao excluir artigo (HTTP ${res.status}).`, 'danger');
    }
  } catch {
    showFeedback('Erro de conexão ao excluir artigo.', 'danger');
  }
}

// ---------------------------------------------------------------------------
// Create post
// ---------------------------------------------------------------------------

createPostForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const title = newPostTitle.value.trim();
  const body = newPostBody.value.trim();

  // Client-side validation
  newPostTitle.classList.remove('is-invalid');
  newPostBody.classList.remove('is-invalid');
  let valid = true;

  if (!title) {
    newPostTitle.classList.add('is-invalid');
    valid = false;
  }
  if (!body) {
    newPostBody.classList.add('is-invalid');
    valid = false;
  }
  if (!valid) return;

  createPostBtn.disabled = true;
  createPostBtn.innerHTML = `
    <svg class="animate-spin -ml-1 mr-2 h-4 w-4 text-white inline-block" fill="none" viewBox="0 0 24 24">
      <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
      <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
    <span>Publicando...</span>
  `;

  try {
    const res = await apiFetch('/posts', {
      method: 'POST',
      body: JSON.stringify({ title, body }),
    });

    if (res.status === 201) {
      createPostForm.reset();
      showFeedback('Artigo publicado com sucesso!');
      await loadPosts();
    } else {
      const err = await res.json().catch(() => ({}));
      const msg = Array.isArray(err.message) ? err.message.join(' ') : (err.message ?? `HTTP ${res.status}`);
      showFeedback(`Falha ao publicar artigo: ${msg}`, 'danger');
    }
  } catch {
    showFeedback('Erro de conexão ao criar artigo.', 'danger');
  } finally {
    createPostBtn.disabled = false;
    createPostBtn.innerHTML = `
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
      </svg>
      <span>Publicar Artigo</span>
    `;
  }
});

// ---------------------------------------------------------------------------
// Comments (lazy-loaded per post)
// ---------------------------------------------------------------------------

/**
 * Fetch the full post detail and render its comments inside the accordion item.
 * @param {number} postId
 */
async function loadPostComments(postId) {
  const section = document.getElementById(`comments-section-${postId}`);
  if (!section) return;

  section.innerHTML = '<p class="text-slate-400 text-xs italic">Carregando comentários...</p>';

  try {
    const res = await apiFetch(`/posts/${postId}`);
    if (!res.ok) {
      section.innerHTML = `<p class="text-rose-600 text-xs">Erro ao carregar comentários (HTTP ${res.status}).</p>`;
      return;
    }

    const post = await res.json();
    const comments = post.comments ?? [];

    if (comments.length === 0) {
      section.innerHTML = '<p class="text-slate-400 text-xs italic">Nenhum comentário nesta publicação.</p>';
      return;
    }

    section.innerHTML = `<h5 class="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Comentários (${comments.length})</h5>`;
    const list = document.createElement('ul');
    list.className = 'space-y-2';

    comments.forEach((comment) => {
      const li = document.createElement('li');
      li.className = 'p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start justify-between gap-3';
      li.dataset.commentId = comment.id;
      li.innerHTML = `
        <div class="min-w-0">
          <p class="text-xs text-slate-800 leading-relaxed font-normal">${escapeHtml(comment.body)}</p>
          <time class="text-[11px] text-slate-400 mt-1 block" datetime="${escapeHtml(comment.createdAt)}">
            ${formatDate(comment.createdAt)}
          </time>
        </div>
        <button
          class="text-[11px] font-semibold px-2 py-1 rounded-md text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200/60 flex-shrink-0 transition-colors delete-comment-btn"
          type="button"
          data-comment-id="${comment.id}"
          data-post-id="${postId}"
          aria-label="Excluir comentário"
        >
          Remover
        </button>
      `;

      li.querySelector('.delete-comment-btn').addEventListener('click', () => {
        deleteComment(comment.id, postId);
      });

      list.appendChild(li);
    });

    section.appendChild(list);
  } catch {
    section.innerHTML = '<p class="text-rose-600 text-xs">Erro de conexão ao carregar comentários.</p>';
  }
}

/**
 * Delete a comment via DELETE /comments/:id, then refresh the comments list for that post.
 * @param {number} commentId
 * @param {number} postId
 */
async function deleteComment(commentId, postId) {
  if (!confirm('Deseja realmente remover este comentário? Esta ação não pode ser desfeita.')) {
    return;
  }

  try {
    const res = await apiFetch(`/comments/${commentId}`, { method: 'DELETE' });
    if (res.ok) {
      showFeedback('Comentário removido com sucesso.');
      await loadPostComments(postId);
    } else {
      showFeedback(`Falha ao remover comentário (HTTP ${res.status}).`, 'danger');
    }
  } catch {
    showFeedback('Erro de conexão ao remover comentário.', 'danger');
  }
}

// ---------------------------------------------------------------------------
// Refresh button
// ---------------------------------------------------------------------------
refreshPostsBtn.addEventListener('click', () => loadPosts());

// ---------------------------------------------------------------------------
// Bootstrap — check JWT on page load
// ---------------------------------------------------------------------------
(function init() {
  const token = localStorage.getItem(JWT_KEY);
  if (token) {
    showAdmin();
  } else {
    showLogin();
  }
})();
