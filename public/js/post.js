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
 * Format an ISO date string into a human-readable local date/time.
 * @param {string} iso
 * @returns {string}
 */
function formatDate(iso) {
  return new Date(iso).toLocaleString(undefined, {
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
    <h1 class="mb-1">${escapeHtml(post.title)}</h1>
    <p class="text-muted small mb-4">
      <time datetime="${escapeHtml(post.createdAt)}">${formatDate(post.createdAt)}</time>
    </p>
    <div class="post-body lh-lg">${escapeHtml(post.body).replace(/\n/g, '<br />')}</div>
  `;
}

/**
 * Render the comments list (oldest first) into #comments-container.
 * @param {Array<{ id: number, body: string, createdAt: string }>} comments
 */
function renderComments(comments) {
  const container = document.getElementById('comments-container');

  if (comments.length === 0) {
    container.innerHTML = '<p class="text-muted">No comments yet. Be the first!</p>';
    return;
  }

  const items = comments
    .map(
      (c) => `
      <article class="border rounded p-3 mb-3">
        <p class="mb-1">${escapeHtml(c.body).replace(/\n/g, '<br />')}</p>
        <footer class="text-muted small">
          <time datetime="${escapeHtml(c.createdAt)}">${formatDate(c.createdAt)}</time>
        </footer>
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
    <div class="alert alert-danger" role="alert">
      <strong>Error:</strong> ${escapeHtml(message)}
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
    renderPostError('Could not connect to the server. Please try again later.');
    return null;
  }

  if (response.status === 404) {
    renderPostError('Post not found.');
    return null;
  }

  if (!response.ok) {
    let errorMessage = `Server error (${response.status}).`;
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
      setCommentBodyError('Comment cannot be empty.');
      textarea.focus();
      return;
    }

    // Disable submit while request is in flight
    submitBtn.disabled = true;
    submitBtn.textContent = 'Posting…';

    let response;
    try {
      response = await apiFetch(`/posts/${postId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      });
    } catch {
      setApiError('Could not connect to the server. Please try again later.');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Post comment';
      return;
    }

    submitBtn.disabled = false;
    submitBtn.textContent = 'Post comment';

    if (!response.ok) {
      let errorMessage = `Failed to post comment (${response.status}).`;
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
      // Best-effort: if the refresh fails, show a soft message but don't fail
      setApiError('Comment posted, but the comments list could not be refreshed.');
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
    renderPostError('Invalid post ID.');
    return;
  }

  // Update page title once we have a candidate ID (will be refined after fetch)
  document.title = 'Post — Simple Blog';

  const post = await loadPost(postId);

  if (post) {
    // Update browser title with real post title
    document.title = `${post.title} — Simple Blog`;
    initCommentForm(postId);
  }
}

init();
