/**
 * index.js — Post listing page
 *
 * Fetches all posts from GET /posts and renders one Bootstrap card per post.
 * Handles empty state and fetch errors gracefully.
 *
 * Requirements: 1.4
 */

import { apiFetch } from './api.js';

/**
 * Format an ISO date string into a human-readable locale date.
 * @param {string} isoString
 * @returns {string}
 */
function formatDate(isoString) {
  const date = new Date(isoString);
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * Build a Bootstrap card element for a single post.
 * @param {{ id: number, title: string, summary: string, createdAt: string }} post
 * @returns {HTMLElement}
 */
function createPostCard(post) {
  const col = document.createElement('div');
  col.className = 'col';

  col.innerHTML = `
    <article class="card h-100" aria-label="Post: ${escapeHtml(post.title)}">
      <div class="card-body d-flex flex-column">
        <h2 class="card-title h5 fw-semibold">${escapeHtml(post.title)}</h2>
        <p class="card-text post-summary flex-grow-1">${escapeHtml(post.summary || '')}</p>
        <footer class="mt-3 d-flex justify-content-between align-items-center">
          <time
            datetime="${escapeHtml(post.createdAt)}"
            class="text-muted small"
          >${formatDate(post.createdAt)}</time>
          <a
            href="post.html?id=${encodeURIComponent(post.id)}"
            class="btn btn-sm btn-primary"
            aria-label="Read more about ${escapeHtml(post.title)}"
          >Read More</a>
        </footer>
      </div>
    </article>
  `;

  return col;
}

/**
 * Minimal HTML escape to prevent XSS when injecting post content.
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
}

/**
 * Render an empty-state message inside the container.
 * @param {HTMLElement} container
 */
function renderEmptyState(container) {
  container.innerHTML = `
    <div class="col-12 text-center py-5" role="status">
      <p class="text-muted fs-5">No posts yet. Check back soon!</p>
    </div>
  `;
}

/**
 * Render an error message inside the container.
 * @param {HTMLElement} container
 * @param {string} [message]
 */
function renderError(container, message) {
  container.innerHTML = `
    <div class="col-12" role="alert">
      <div class="alert alert-danger" aria-live="assertive">
        <strong>Could not load posts.</strong>
        ${message ? `<span> ${escapeHtml(message)}</span>` : ''}
        Please try refreshing the page.
      </div>
    </div>
  `;
}

/**
 * Fetch posts and render cards. Entry point called on DOMContentLoaded.
 */
async function loadPosts() {
  const container = document.getElementById('posts-container');

  try {
    const response = await apiFetch('/posts');

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      renderError(container, errorData.message || `Server returned ${response.status}.`);
      return;
    }

    const posts = await response.json();

    if (!Array.isArray(posts) || posts.length === 0) {
      renderEmptyState(container);
      return;
    }

    // Clear the loading indicator and render cards
    container.innerHTML = '';
    const fragment = document.createDocumentFragment();
    posts.forEach((post) => fragment.appendChild(createPostCard(post)));
    container.appendChild(fragment);

  } catch (err) {
    renderError(container, 'Unable to reach the server.');
    console.error('[index.js] Failed to fetch posts:', err);
  }
}

document.addEventListener('DOMContentLoaded', loadPosts);
