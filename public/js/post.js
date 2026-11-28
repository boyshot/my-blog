/**
 * post.js — Post detail page logic
 *
 * Reads ?id= from the query string, fetches GET /posts/:id, renders the full
 * post body and ordered comments list, and handles anonymous comment submission.
 *
 * Requirements: 2.4, 3.5
 */

import { apiFetch } from './api.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Format an ISO date string into a human-readable local date/time in Portuguese.
 * @param {string} iso
 * @returns {string}
 */
function formatDate(iso) {
  return new Date(iso).toLocaleString('pt-BR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Escape HTML special characters to prevent XSS.
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

/**
 * Render the post title, body, and creation date into #post-container.
 * @param {{ id: number, title: string, body: string, createdAt: string }} post
 */
function renderPost(post) {
  const container = document.getElementById('post-container');
  container.innerHTML = `
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-10 mb-8 overflow-hidden">
      <div class="flex items-center gap-2 text-xs font-semibold text-blue-600 mb-4">
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z"/>
          </svg>
          Publicação Oficial
        </span>
        <span class="text-slate-300">•</span>
        <time datetime="${escapeHtml(post.createdAt)}" class="text-slate-500 font-normal flex items-center gap-1.5">
          <svg class="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
          </svg>
          ${formatDate(post.createdAt)}
        </time>
      </div>

      <h1 class="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight mb-6">
        ${escapeHtml(post.title)}
      </h1>

      <div class="w-full h-px bg-slate-100 my-6"></div>

      <div class="text-slate-700 leading-relaxed text-base sm:text-lg whitespace-pre-line space-y-4 font-normal">
        ${escapeHtml(post.body)}
      </div>
    </div>
  `;
}

/**
 * Render the comments list (oldest first) into #comments-container.
 * @param {Array<{ id: number, body: string, createdAt: string }>} comments
 */
function renderComments(comments) {
  const container = document.getElementById('comments-container');

  if (comments.length === 0) {
    container.innerHTML = `
      <div class="text-center py-10 px-4 bg-white rounded-2xl border border-dashed border-slate-300">
        <div class="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3 border border-blue-100">
          <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/>
          </svg>
        </div>
        <p class="text-sm font-semibold text-slate-700">Ainda não há comentários</p>
        <p class="text-xs text-slate-500 mt-1">Seja a primeira pessoa a compartilhar seus pensamentos sobre este artigo!</p>
      </div>
    `;
    return;
  }

  const items = comments
    .map(
      (c) => `
      <article class="bg-white border border-slate-200/90 rounded-2xl p-5 mb-4 shadow-sm transition-all flex items-start gap-4">
        <div class="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-100 to-indigo-100 border border-blue-200 text-blue-700 flex items-center justify-center font-bold text-sm flex-shrink-0">
          <svg class="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
          </svg>
        </div>
        <div class="flex-grow">
          <div class="flex items-center justify-between mb-2">
            <span class="text-sm font-bold text-slate-900">Leitor</span>
            <time datetime="${escapeHtml(c.createdAt)}" class="text-xs text-slate-400 flex items-center gap-1">
              <svg class="w-3 h-3 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
              </svg>
              ${formatDate(c.createdAt)}
            </time>
          </div>
          <p class="text-slate-700 text-sm leading-relaxed">${escapeHtml(c.body).replace(/\n/g, '<br />')}</p>
        </div>
      </article>
    `,
    )
    .join('');

  container.innerHTML = items;
}

/**
 * Show an error banner inside #post-container.
 * @param {string} message
 */
function renderPostError(message) {
  const container = document.getElementById('post-container');
  container.innerHTML = `
    <div class="p-6 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 flex items-start gap-4 shadow-sm" role="alert">
      <svg class="w-6 h-6 text-rose-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
      </svg>
      <div>
        <h4 class="font-bold text-rose-900 text-base">Não foi possível carregar a publicação</h4>
        <p class="text-sm text-rose-700 mt-1">${escapeHtml(message)}</p>
        <a href="index.html" class="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-800 underline mt-3 hover:text-rose-900">
          ← Voltar para a página inicial
        </a>
      </div>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// Data fetching
// ---------------------------------------------------------------------------

/**
 * Fetch the post and render both the post body and comments.
 * @param {number} postId
 * @returns {Promise<object|null>} The post object on success, null on error.
 */
async function loadPost(postId) {
  let response;
  try {
    response = await apiFetch(`/posts/${postId}`);
  } catch {
    renderPostError('Não foi possível conectar ao servidor. Tente novamente mais tarde.');
    return null;
  }

  if (response.status === 404) {
    renderPostError('Publicação não encontrada ou removida.');
    return null;
  }

  if (!response.ok) {
    let errorMessage = `Erro no servidor (${response.status}).`;
    try {
      const data = await response.json();
      if (data && data.message) {
        errorMessage = Array.isArray(data.message)
          ? data.message.join(' ')
          : String(data.message);
      }
    } catch {
      // ignore JSON parse errors — use generic message
    }
    renderPostError(errorMessage);
    return null;
  }

  const post = await response.json();
  renderPost(post);
  renderComments(post.comments ?? []);
  return post;
}

// ---------------------------------------------------------------------------
// Comment form
// ---------------------------------------------------------------------------

/**
 * Set a validation error on the comment textarea, or clear it.
 * @param {string|null} message  Pass null to clear the error.
 */
function setCommentBodyError(message) {
  const textarea = document.getElementById('comment-body');
  const errorEl = document.getElementById('comment-body-error');
  if (message) {
    textarea.classList.add('is-invalid');
    errorEl.textContent = message;
  } else {
    textarea.classList.remove('is-invalid');
    errorEl.textContent = '';
  }
}

/**
 * Show or hide the API-level error alert below the textarea.
 * @param {string|null} message  Pass null to hide.
 */
function setApiError(message) {
  const el = document.getElementById('comment-api-error');
  if (message) {
    el.textContent = message;
    el.classList.remove('d-none');
  } else {
    el.textContent = '';
    el.classList.add('d-none');
  }
}

/**
 * Wire up the comment form for a given post ID.
 * On submit: validates locally, calls POST /posts/:id/comments, then re-renders
 * the comments list on success.
 * @param {number} postId
 */
function initCommentForm(postId) {
  const form = document.getElementById('comment-form');
  const textarea = document.getElementById('comment-body');
  const submitBtn = document.getElementById('comment-submit-btn');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    // Clear previous errors
    setCommentBodyError(null);
    setApiError(null);

    const body = textarea.value.trim();

    // Client-side validation — body must not be empty
    if (!body) {
      setCommentBodyError('O comentário não pode ser vazio.');
      textarea.focus();
      return;
    }

    // Disable submit while request is in flight
    submitBtn.disabled = true;
    submitBtn.innerHTML = `
      <svg class="animate-spin -ml-1 mr-2 h-4 w-4 text-white inline-block" fill="none" viewBox="0 0 24 24">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
      </svg>
      <span>Publicando...</span>
    `;

    let response;
    try {
      response = await apiFetch(`/posts/${postId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      });
    } catch {
      setApiError('Não foi possível conectar ao servidor. Tente novamente mais tarde.');
      submitBtn.disabled = false;
      submitBtn.innerHTML = `
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/>
        </svg>
        <span>Publicar Comentário</span>
      `;
      return;
    }

    submitBtn.disabled = false;
    submitBtn.innerHTML = `
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/>
      </svg>
      <span>Publicar Comentário</span>
    `;

    if (!response.ok) {
      let errorMessage = `Erro ao publicar comentário (${response.status}).`;
      try {
        const data = await response.json();
        if (data && data.message) {
          errorMessage = Array.isArray(data.message)
            ? data.message.join(' ')
            : String(data.message);
        }
      } catch {
        // ignore JSON parse errors
      }

      // Surface 400 validation errors on the field, other errors as a banner
      if (response.status === 400) {
        setCommentBodyError(errorMessage);
      } else {
        setApiError(errorMessage);
      }
      return;
    }

    // Success — clear the form and re-fetch the comments list
    textarea.value = '';

    let refreshResponse;
    try {
      refreshResponse = await apiFetch(`/posts/${postId}`);
    } catch {
      setApiError('Comentário publicado, mas a lista de comentários não pôde ser atualizada automaticamente.');
      return;
    }

    if (refreshResponse.ok) {
      const updatedPost = await refreshResponse.json();
      renderComments(updatedPost.comments ?? []);
    }
  });
}

// ---------------------------------------------------------------------------
// Bootstrap
// ---------------------------------------------------------------------------

/**
 * Main entry point. Reads ?id= from the URL, or redirects to index.html if absent.
 */
async function init() {
  const params = new URLSearchParams(window.location.search);
  const idParam = params.get('id');

  // Redirect to home if no id is supplied
  if (!idParam) {
    window.location.replace('index.html');
    return;
  }

  const postId = Number(idParam);
  if (!Number.isInteger(postId) || postId <= 0) {
    renderPostError('ID de publicação inválido.');
    return;
  }

  document.title = 'Publicação — DevBlog';

  const post = await loadPost(postId);

  if (post) {
    document.title = `${post.title} — DevBlog`;
    initCommentForm(postId);
  }
}

init();
