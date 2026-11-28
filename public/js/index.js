/**
 * index.js — Post listing page
 *
 * Fetches all posts from GET /posts and renders styled Tailwind cards per post.
 * Handles empty state and fetch errors gracefully.
 *
 * Requirements: 1.4
 */

import { apiFetch } from './api.js';

/**
 * Format an ISO date string into a human-readable locale date in Portuguese.
 * @param {string} isoString
 * @returns {string}
 */
function formatDate(isoString) {
  const date = new Date(isoString);
  return date.toLocaleDateString('pt-BR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * Build a Tailwind card element for a single post.
 * @param {{ id: number, title: string, summary: string, createdAt: string }} post
 * @returns {HTMLElement}
 */
function createPostCard(post) {
  const col = document.createElement('div');
  col.className = 'flex flex-col h-full';

  col.innerHTML = `
    <article class="bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col h-full overflow-hidden group">
      <div class="h-1.5 bg-gradient-to-r from-blue-500 via-blue-600 to-indigo-600"></div>
      <div class="p-6 flex flex-col flex-grow">
        <div class="flex items-center gap-2 text-xs font-semibold text-blue-600 mb-3">
          <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z"/>
            </svg>
            Artigo
          </span>
          <span class="text-slate-300">•</span>
          <time datetime="${escapeHtml(post.createdAt)}" class="text-slate-500 font-normal flex items-center gap-1">
            <svg class="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
            </svg>
            ${formatDate(post.createdAt)}
          </time>
        </div>

        <h2 class="text-xl font-bold text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-2 mb-3 leading-snug">
          <a href="post.html?id=${encodeURIComponent(post.id)}" class="focus:outline-none">
            ${escapeHtml(post.title)}
          </a>
        </h2>

        <p class="text-slate-600 text-sm leading-relaxed flex-grow line-clamp-3 mb-6 font-normal">
          ${escapeHtml(post.summary || 'Clique para ler a publicação completa com todos os detalhes e comentários.')}
        </p>

        <div class="pt-4 border-t border-slate-100 flex items-center justify-between mt-auto">
          <a
            href="post.html?id=${encodeURIComponent(post.id)}"
            class="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 group-hover:text-blue-700 transition-all group-hover:gap-2"
            aria-label="Ler mais sobre ${escapeHtml(post.title)}"
          >
            <span>Ler artigo</span>
            <svg class="w-4 h-4 transform group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3"/>
            </svg>
          </a>
        </div>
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
  container.className = 'col-span-full';
  container.innerHTML = `
    <div class="text-center py-16 px-4 bg-white rounded-2xl border border-dashed border-slate-300 max-w-lg mx-auto my-6 shadow-sm">
      <div class="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-blue-100">
        <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z"/>
        </svg>
      </div>
      <h3 class="text-lg font-bold text-slate-800 mb-1">Nenhum post publicado ainda</h3>
      <p class="text-slate-500 text-sm mb-6 max-w-sm mx-auto">Em breve novos artigos estarão disponíveis. Se você é o administrador, acesse o painel para publicar o primeiro.</p>
      <a href="admin.html" class="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl shadow-md shadow-blue-500/20 transition-all">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        Criar Primeiro Post
      </a>
    </div>
  `;
}

/**
 * Render an error message inside the container.
 * @param {HTMLElement} container
 * @param {string} [message]
 */
function renderError(container, message) {
  container.className = 'col-span-full';
  container.innerHTML = `
    <div class="max-w-xl mx-auto p-5 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 flex items-start gap-4 shadow-sm my-6" role="alert">
      <svg class="w-6 h-6 text-rose-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
      </svg>
      <div>
        <h4 class="font-bold text-rose-900 text-sm">Não foi possível carregar os posts</h4>
        <p class="text-sm text-rose-700 mt-1">${message ? escapeHtml(message) : 'Por favor, tente atualizar a página ou verificar o servidor.'}</p>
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
      renderError(container, errorData.message || `O servidor retornou o status ${response.status}.`);
      return;
    }

    const posts = await response.json();

    if (!Array.isArray(posts) || posts.length === 0) {
      renderEmptyState(container);
      return;
    }

    // Clear loading indicator and reset container grid
    container.innerHTML = '';
    container.className = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8';

    posts.forEach((post) => {
      container.appendChild(createPostCard(post));
    });
  } catch (err) {
    renderError(container, 'Erro de conexão ao buscar as postagens.');
  }
}

document.addEventListener('DOMContentLoaded', loadPosts);
