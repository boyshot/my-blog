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
  adminFeedback.className = `alert alert-${type} alert-dismissible fade show`;
  adminFeedback.innerHTML = `
    ${escapeHtml(message)}
    <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
  `;
  adminFeedback.classList.remove('d-none');
  // Auto-dismiss after 5 s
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

/** Format an ISO date string to a locale-friendly short date. */
function formatDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, {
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

  if (!username || !password) {
    loginError.textContent = 'Please enter both username and password.';
    loginError.classList.remove('d-none');
    return;
  }

  loginSubmitBtn.disabled = true;
  loginSubmitBtn.textContent = 'Logging in…';
  loginError.classList.add('d-none');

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
    } else if (res.status === 401) {
      loginError.textContent = 'Invalid username or password.';
      loginError.classList.remove('d-none');
    } else {
      loginError.textContent = `Unexpected error (HTTP ${res.status}). Please try again.`;
      loginError.classList.remove('d-none');
    }
  } catch {
    loginError.textContent = 'Could not reach the server. Please check your connection.';
    loginError.classList.remove('d-none');
  } finally {
    loginSubmitBtn.disabled = false;
    loginSubmitBtn.textContent = 'Log in';
  }
});

logoutBtn.addEventListener('click', () => {
  localStorage.removeItem(JWT_KEY);
  postsList.innerHTML = '<p class="text-muted text-center py-3" id="posts-loading">Loading posts…</p>';
  showLogin();
});

// ---------------------------------------------------------------------------
// Post listing
// ---------------------------------------------------------------------------

/**
 * Fetch all posts and render them into #posts-list.
 * Comments are loaded lazily when the user expands a post accordion.
 */
async function loadPosts() {
  postsList.innerHTML = '<p class="text-muted text-center py-3">Loading posts…</p>';

  try {
    const res = await apiFetch('/posts');
    if (!res.ok) {
      postsList.innerHTML = `<p class="text-danger text-center py-3">Failed to load posts (HTTP ${res.status}).</p>`;
      return;
    }

    const posts = await res.json();

    if (posts.length === 0) {
      postsList.innerHTML = '<p class="text-muted text-center py-3">No posts yet. Create one above!</p>';
      return;
    }

    postsList.innerHTML = '';
    const accordionId = 'postsAccordion';
    const wrapper = document.createElement('div');
    wrapper.className = 'accordion';
    wrapper.id = accordionId;

    posts.forEach((post) => {
      wrapper.appendChild(buildPostAccordionItem(post, accordionId));
    });

    postsList.appendChild(wrapper);
  } catch {
    postsList.innerHTML = '<p class="text-danger text-center py-3">Network error while loading posts.</p>';
  }
}

/**
 * Build a Bootstrap accordion item for a single post summary.
 * Comments are fetched lazily when the item is first expanded.
 * @param {{ id: number, title: string, summary: string, createdAt: string }} post
 * @param {string} accordionId
 * @returns {HTMLElement}
 */
function buildPostAccordionItem(post, accordionId) {
  const itemId = `post-item-${post.id}`;
  const headingId = `heading-${post.id}`;
  const collapseId = `collapse-${post.id}`;

  const item = document.createElement('div');
  item.className = 'accordion-item post-card mb-2 border rounded';
  item.dataset.postId = post.id;

  item.innerHTML = `
    <h3 class="accordion-header" id="${headingId}">
      <button
        class="accordion-button collapsed fw-semibold"
        type="button"
        data-bs-toggle="collapse"
        data-bs-target="#${collapseId}"
        aria-expanded="false"
        aria-controls="${collapseId}"
      >
        <span class="me-auto">${escapeHtml(post.title)}</span>
        <small class="text-muted fw-normal ms-3 me-2">${formatDate(post.createdAt)}</small>
      </button>
    </h3>
    <div
      id="${collapseId}"
      class="accordion-collapse collapse"
      aria-labelledby="${headingId}"
      data-bs-parent="#${accordionId}"
    >
      <div class="accordion-body">
        <!-- Post action buttons -->
        <div class="d-flex gap-2 mb-3">
          <button
            class="btn btn-sm btn-outline-primary edit-post-btn"
            type="button"
            data-post-id="${post.id}"
            aria-label="Edit post: ${escapeHtml(post.title)}"
          >
            Edit
          </button>
          <button
            class="btn btn-sm btn-outline-danger delete-post-btn"
            type="button"
            data-post-id="${post.id}"
            aria-label="Delete post: ${escapeHtml(post.title)}"
          >
            Delete
          </button>
        </div>

        <!-- Summary preview (shown when edit form is hidden) -->
        <p class="text-muted small post-summary-preview">${escapeHtml(post.summary ?? '')}</p>

        <!-- Inline edit form (hidden by default) -->
        <div class="edit-form p-3 mb-3 d-none" id="edit-form-${post.id}">
          <h4 class="h6 mb-2">Edit Post</h4>
          <div class="mb-2">
            <label for="edit-title-${post.id}" class="form-label form-label-sm">Title <span aria-hidden="true">*</span></label>
            <input
              type="text"
              id="edit-title-${post.id}"
              class="form-control form-control-sm"
              aria-required="true"
            />
          </div>
          <div class="mb-2">
            <label for="edit-body-${post.id}" class="form-label form-label-sm">Body <span aria-hidden="true">*</span></label>
            <textarea
              id="edit-body-${post.id}"
              class="form-control form-control-sm"
              rows="5"
              aria-required="true"
            ></textarea>
          </div>
          <div class="d-flex gap-2">
            <button
              class="btn btn-sm btn-primary save-edit-btn"
              type="button"
              data-post-id="${post.id}"
            >
              Save
            </button>
            <button
              class="btn btn-sm btn-secondary cancel-edit-btn"
              type="button"
              data-post-id="${post.id}"
            >
              Cancel
            </button>
          </div>
          <div class="edit-feedback mt-2 small" aria-live="polite"></div>
        </div>

        <!-- Comments section (lazy-loaded) -->
        <div class="comments-section mt-3" id="comments-section-${post.id}">
          <p class="text-muted small fst-italic">Expand to load comments…</p>
        </div>
      </div>
    </div>
  `;

  // Lazy-load post detail (including comments) on first expand
  const collapseEl = item.querySelector(`#${collapseId}`);
  let commentsLoaded = false;
  collapseEl.addEventListener('show.bs.collapse', async () => {
    if (!commentsLoaded) {
      commentsLoaded = true;
      await loadPostComments(post.id);
    }
  });

  // Wire edit button
  item.querySelector('.edit-post-btn').addEventListener('click', () => {
    openEditForm(post.id, post.title);
  });

  // Wire delete button
  item.querySelector('.delete-post-btn').addEventListener('click', () => {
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

  feedbackEl.textContent = 'Loading…';
  editForm.classList.remove('d-none');

  try {
    const res = await apiFetch(`/posts/${postId}`);
    if (!res.ok) {
      feedbackEl.textContent = `Failed to load post (HTTP ${res.status}).`;
      return;
    }
    const post = await res.json();
    titleInput.value = post.title;
    bodyTextarea.value = post.body;
    feedbackEl.textContent = '';
    titleInput.focus();
  } catch {
    feedbackEl.textContent = 'Network error while loading post.';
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
    feedbackEl.textContent = 'Title and body are both required.';
    feedbackEl.className = 'edit-feedback mt-2 small text-danger';
    return;
  }

  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving…';
  feedbackEl.textContent = '';

  try {
    const res = await apiFetch(`/posts/${postId}`, {
      method: 'PUT',
      body: JSON.stringify({ title, body }),
    });

    if (res.ok) {
      closeEditForm(postId);
      showFeedback('Post updated successfully.');
      await loadPosts();
    } else {
      const err = await res.json().catch(() => ({}));
      feedbackEl.textContent = err.message ?? `Update failed (HTTP ${res.status}).`;
      feedbackEl.className = 'edit-feedback mt-2 small text-danger';
    }
  } catch {
    feedbackEl.textContent = 'Network error while saving.';
    feedbackEl.className = 'edit-feedback mt-2 small text-danger';
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save';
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
  if (!confirm(`Delete post "${title}" and all its comments? This cannot be undone.`)) {
    return;
  }

  try {
    const res = await apiFetch(`/posts/${postId}`, { method: 'DELETE' });
    if (res.ok) {
      showFeedback('Post deleted.');
      await loadPosts();
    } else {
      showFeedback(`Failed to delete post (HTTP ${res.status}).`, 'danger');
    }
  } catch {
    showFeedback('Network error while deleting post.', 'danger');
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
  createPostBtn.textContent = 'Publishing…';

  try {
    const res = await apiFetch('/posts', {
      method: 'POST',
      body: JSON.stringify({ title, body }),
    });

    if (res.status === 201) {
      createPostForm.reset();
      showFeedback('Post created successfully.');
      await loadPosts();
    } else {
      const err = await res.json().catch(() => ({}));
      const msg = Array.isArray(err.message) ? err.message.join(' ') : (err.message ?? `HTTP ${res.status}`);
      showFeedback(`Failed to create post: ${msg}`, 'danger');
    }
  } catch {
    showFeedback('Network error while creating post.', 'danger');
  } finally {
    createPostBtn.disabled = false;
    createPostBtn.textContent = 'Publish post';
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

  section.innerHTML = '<p class="text-muted small">Loading comments…</p>';

  try {
    const res = await apiFetch(`/posts/${postId}`);
    if (!res.ok) {
      section.innerHTML = `<p class="text-danger small">Failed to load comments (HTTP ${res.status}).</p>`;
      return;
    }

    const post = await res.json();
    const comments = post.comments ?? [];

    if (comments.length === 0) {
      section.innerHTML = '<p class="text-muted small fst-italic">No comments on this post.</p>';
      return;
    }

    section.innerHTML = `<h5 class="h6 text-muted mb-2">Comments (${comments.length})</h5>`;
    const list = document.createElement('ul');
    list.className = 'list-unstyled';

    comments.forEach((comment) => {
      const li = document.createElement('li');
      li.className = 'comment-item p-2 mb-2 d-flex justify-content-between align-items-start gap-2';
      li.dataset.commentId = comment.id;
      li.innerHTML = `
        <div>
          <p class="mb-0 small">${escapeHtml(comment.body)}</p>
          <time class="text-muted" style="font-size:0.75rem" datetime="${escapeHtml(comment.createdAt)}">
            ${formatDate(comment.createdAt)}
          </time>
        </div>
        <button
          class="btn btn-sm btn-outline-danger flex-shrink-0 delete-comment-btn"
          type="button"
          data-comment-id="${comment.id}"
          data-post-id="${postId}"
          aria-label="Delete comment"
        >
          Delete
        </button>
      `;

      li.querySelector('.delete-comment-btn').addEventListener('click', () => {
        deleteComment(comment.id, postId);
      });

      list.appendChild(li);
    });

    section.appendChild(list);
  } catch {
    section.innerHTML = '<p class="text-danger small">Network error while loading comments.</p>';
  }
}

/**
 * Delete a comment via DELETE /comments/:id, then refresh the comments list for that post.
 * @param {number} commentId
 * @param {number} postId
 */
async function deleteComment(commentId, postId) {
  if (!confirm('Delete this comment? This cannot be undone.')) {
    return;
  }

  try {
    const res = await apiFetch(`/comments/${commentId}`, { method: 'DELETE' });
    if (res.ok) {
      showFeedback('Comment deleted.');
      await loadPostComments(postId);
    } else {
      showFeedback(`Failed to delete comment (HTTP ${res.status}).`, 'danger');
    }
  } catch {
    showFeedback('Network error while deleting comment.', 'danger');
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
