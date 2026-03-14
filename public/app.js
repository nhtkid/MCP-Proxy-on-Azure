const state = {
  admin: null,
  filter: 'All',
  search: '',
  page: 1,
  pageSize: 25,
  draft: {
    id: `profile-${crypto.randomUUID().slice(0, 8)}`,
    name: 'Custom profile',
    description: 'A curated FMP MCP profile for Copilot Studio.',
    sourceBundleId: null,
    toolNames: []
  }
};

const elements = {
  bundleGrid: document.getElementById('bundle-grid'),
  toolGrid: document.getElementById('tool-grid'),
  toolPagination: document.getElementById('tool-pagination'),
  categoryChips: document.getElementById('category-chips'),
  searchInput: document.getElementById('search-input'),
  profileName: document.getElementById('profile-name'),
  profileDescription: document.getElementById('profile-description'),
  selectionCount: document.getElementById('selection-count'),
  draftMode: document.getElementById('draft-mode'),
  draftTitle: document.getElementById('draft-title'),
  selectedToolList: document.getElementById('selected-tool-list'),
  statusBanner: document.getElementById('status-banner'),
  saveProfile: document.getElementById('save-profile'),
  publishProfile: document.getElementById('publish-profile'),
  syncCatalog: document.getElementById('sync-catalog'),
  startCustom: document.getElementById('start-custom'),
  clearSelection: document.getElementById('clear-selection')
};

async function loadAdminState() {
  const response = await fetch('/api/admin-state');
  state.admin = await response.json();
  hydrateDraftFromActiveProfile();
  render();
}

function hydrateDraftFromActiveProfile() {
  const active = state.admin?.profiles.find((profile) => profile.id === state.admin.activeProfileId);
  if (!active) {
    return;
  }

  state.draft = {
    id: `${active.id}`,
    name: active.name,
    description: active.description,
    sourceBundleId: active.sourceBundleId,
    toolNames: [...active.toolNames]
  };
}

function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function escapeAttr(str) {
  return (str ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function setStatus(message, tone = 'neutral') {
  elements.statusBanner.textContent = message;
  elements.statusBanner.className = 'status-banner';
  if (tone !== 'neutral') {
    elements.statusBanner.classList.add(tone);
  }
}

function getCategories() {
  const categories = new Set((state.admin?.catalog ?? []).map((tool) => tool.category));
  return ['All', ...Array.from(categories).sort()];
}

function getVisibleTools() {
  const tools = state.admin?.catalog ?? [];
  return tools.filter((tool) => {
    const matchesCategory = state.filter === 'All' || tool.category === state.filter;
    const haystack = `${tool.name} ${tool.description ?? ''} ${tool.tags.join(' ')} ${tool.category}`.toLowerCase();
    const matchesSearch = !state.search || haystack.includes(state.search.toLowerCase());
    return matchesCategory && matchesSearch;
  });
}

function getToolPaging() {
  const visibleTools = getVisibleTools();
  const totalPages = Math.max(1, Math.ceil(visibleTools.length / state.pageSize));
  const page = Math.min(Math.max(1, state.page), totalPages);
  const start = (page - 1) * state.pageSize;
  const end = start + state.pageSize;

  state.page = page;

  return {
    visibleTools,
    page,
    totalPages,
    pageTools: visibleTools.slice(start, end)
  };
}

// ── Spider / Radar chart ─────────────────────────────────────────────────────
const SPIDER_AXES = ['MKT DATA', 'FUNDAMENTALS', 'TECHNICAL', 'SENTIMENT', 'SMART MONEY', 'MACRO'];

const CATEGORY_WEIGHTS = {
  'Market Data':        [1.0, 0.0, 0.0, 0.0, 0.0, 0.0],
  'Fundamentals':       [0.0, 1.0, 0.0, 0.0, 0.0, 0.0],
  'Technical Analysis': [0.0, 0.0, 1.0, 0.0, 0.0, 0.0],
  'News & Filings':     [0.0, 0.0, 0.0, 0.7, 0.3, 0.0],
  'Analyst':            [0.0, 0.2, 0.0, 0.8, 0.0, 0.0],
  'Calendar':           [0.2, 0.0, 0.0, 0.0, 0.0, 0.8],
  'Economics':          [0.0, 0.0, 0.0, 0.0, 0.0, 1.0],
  'Discovery':          [0.5, 0.5, 0.0, 0.0, 0.0, 0.0]
};

function computeSpiderScores(toolNames) {
  const totals = [0, 0, 0, 0, 0, 0];
  if (!state.admin || toolNames.length === 0) return totals;

  for (const name of toolNames) {
    const tool = state.admin.catalog.find((t) => t.name === name);
    if (!tool) continue;
    const weights = CATEGORY_WEIGHTS[tool.category] ?? [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 6; i++) totals[i] += weights[i];
    const tags = (tool.tags ?? []).join(' ').toLowerCase();
    if (tags.includes('insider') || tags.includes('13f') || tags.includes('institutional')) {
      totals[4] += 0.7;
    }
  }

  return totals.map((v) => Math.min(1.0, v / toolNames.length));
}

function buildSpiderSvg(scores) {
  const cx = 130;
  const cy = 124;
  const r = 80;
  const angles = Array.from({ length: 6 }, (_, i) => -Math.PI / 2 + i * (Math.PI / 3));

  function pt(frac, idx) {
    const a = angles[idx];
    return [cx + frac * r * Math.cos(a), cy + frac * r * Math.sin(a)];
  }

  function hexPoly(frac) {
    return Array.from({ length: 6 }, (_, i) => pt(frac, i).map((v) => v.toFixed(2)).join(',')).join(' ');
  }

  const rings = [0.33, 0.66, 1.0]
    .map((f) => `<polygon points="${hexPoly(f)}" class="spider-grid${f === 1.0 ? ' spider-grid-outer' : ''}" />`)
    .join('');

  const axisLines = Array.from({ length: 6 }, (_, i) => {
    const [x, y] = pt(1.0, i);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(2)}" y2="${y.toFixed(2)}" class="spider-axis" />`;
  }).join('');

  const tips = Array.from({ length: 6 }, (_, i) => {
    const [x, y] = pt(1.0, i);
    return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="3" class="spider-tip" />`;
  }).join('');

  const MIN_FRAC = 0.06;
  const dataPts = scores.map((s, i) => pt(Math.max(MIN_FRAC, s), i).map((v) => v.toFixed(2)).join(',')).join(' ');

  const dots = scores
    .map((s, i) => {
      const [x, y] = pt(Math.max(MIN_FRAC, s), i);
      return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="3.5" class="spider-dot" filter="url(#sdot-glow)" />`;
    })
    .join('');

  const labels = SPIDER_AXES.map((name, i) => {
    const [tx, ty] = pt(1.3, i);
    const anchor = tx < cx - 6 ? 'end' : tx > cx + 6 ? 'start' : 'middle';
    const baseline = ty < cy - 6 ? 'auto' : ty > cy + 6 ? 'hanging' : 'middle';
    return `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" class="spider-label" text-anchor="${anchor}" dominant-baseline="${baseline}">${name}</text>`;
  }).join('');

  const centerDot = `<circle cx="${cx}" cy="${cy}" r="2.5" fill="rgba(77,208,225,0.4)" />`;

  return `<svg class="spider-svg" viewBox="0 0 260 248" xmlns="http://www.w3.org/2000/svg" overflow="visible">
  <defs>
    <filter id="spoly-glow" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="5" result="blur" />
      <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
    </filter>
    <filter id="sdot-glow" x="-120%" y="-120%" width="340%" height="340%">
      <feGaussianBlur stdDeviation="3" result="blur" />
      <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
    </filter>
  </defs>
  ${rings}
  ${axisLines}
  ${tips}
  ${centerDot}
  <polygon points="${dataPts}" class="spider-data" filter="url(#spoly-glow)" />
  ${dots}
  ${labels}
</svg>`;
}

function renderHero() {
  const badge = document.getElementById('hero-badge');
  const chart = document.getElementById('hero-chart');
  if (!badge || !chart || !state.admin) return;

  const { sourceBundleId, toolNames } = state.draft;
  const bundle = sourceBundleId ? state.admin.bundles.find((b) => b.id === sourceBundleId) : null;
  const packName = bundle ? bundle.name : 'Custom';
  const isCustom = !bundle;

  badge.innerHTML = `
    <span class="hero-badge-pill${isCustom ? ' custom' : ''}">${packName}</span>
    <span class="hero-badge-pill${isCustom ? ' custom' : ''}">${toolNames.length} tool${toolNames.length !== 1 ? 's' : ''} selected</span>
  `;

  chart.innerHTML = buildSpiderSvg(computeSpiderScores(toolNames));
}

function renderBundles() {
  elements.bundleGrid.innerHTML = state.admin.bundles
    .map(
      (bundle) => `
        <article class="bundle-card" style="color:${bundle.accent}">
          <header>
            <p class="section-kicker">Bundle pack</p>
            <h3>${bundle.name}</h3>
          </header>
          <p>${bundle.description}</p>
          <div class="bundle-meta">
            <span>${bundle.toolNames.length} tools</span>
          </div>
          <div class="bundle-card-action">
            <button class="primary-button" data-bundle-id="${bundle.id}" data-action="start-bundle">Use this pack</button>
          </div>
        </article>
      `
    )
    .join('');
}

function renderCategories() {
  elements.categoryChips.innerHTML = getCategories()
    .map(
      (category) => `<button class="chip ${category === state.filter ? 'active' : ''}" data-category="${category}">${category}</button>`
    )
    .join('');
}

function renderTools() {
  const selected = new Set(state.draft.toolNames);
  const { visibleTools, page, totalPages, pageTools } = getToolPaging();

  if (visibleTools.length === 0) {
    elements.toolGrid.innerHTML = '<div class="empty-state">No tools match the current filters.</div>';
    elements.toolPagination.innerHTML = '';
    return;
  }

  elements.toolGrid.innerHTML = pageTools
    .map((tool) => {
      const isSelected = selected.has(tool.name);
      const desc = tool.description ?? 'No description available.';
      const isLong = desc.length > 100;
      const descAttr = isLong ? ` data-action="show-desc" data-desc="${escapeAttr(desc)}" data-tool="${escapeAttr(tool.name)}"` : '';
      const truncClass = isLong ? ' trunc-hint' : '';
      const reqLen = (tool.inputSchema.required ?? []).length;
      const tags = tool.tags.slice(0, 4).map((tag) => `<span class="tag">${tag}</span>`).join('');

      return `
        <article class="tool-card ${isSelected ? 'selected' : ''}">
          <div class="tool-card-head">
            <h3>${tool.name}</h3>
            <button class="ghost-button ghost-small" data-tool-name="${tool.name}" data-action="toggle-tool">${isSelected ? 'Remove' : 'Select'}</button>
          </div>
          <div class="tool-desc-wrap${truncClass}">
            <p class="tool-desc"${descAttr}>${desc}</p>
          </div>
          <div class="tool-card-footer">
            <div class="tool-meta">
              <span>${tool.category}</span>
              <span>${reqLen} required input${reqLen !== 1 ? 's' : ''}</span>
            </div>
            <div class="tag-row">${tags}</div>
          </div>
        </article>
      `;
    })
    .join('');

  const pageButtons = Array.from({ length: totalPages }, (_, index) => {
    const pageNumber = index + 1;
    return `<button class="pagination-button ${pageNumber === page ? 'active' : ''}" data-action="go-page" data-page="${pageNumber}">${pageNumber}</button>`;
  }).join('');

  elements.toolPagination.innerHTML = `
    <div class="pagination-info">Showing ${pageTools.length} of ${visibleTools.length} tools</div>
    <div class="pagination-controls">
      <button class="pagination-button" data-action="prev-page" ${page === 1 ? 'disabled' : ''}>Previous</button>
      ${pageButtons}
      <button class="pagination-button" data-action="next-page" ${page === totalPages ? 'disabled' : ''}>Next</button>
    </div>
  `;
}

function renderSelection() {
  elements.profileName.value = state.draft.name;
  elements.profileDescription.value = state.draft.description;
  elements.selectionCount.textContent = `${state.draft.toolNames.length} / 70`;
  elements.draftMode.textContent = state.draft.sourceBundleId ? 'Bundle + custom edits' : 'Custom';
  elements.draftTitle.textContent = state.draft.name;

  if (state.draft.toolNames.length === 0) {
    elements.selectedToolList.innerHTML = '<div class="empty-state">No tools selected yet. Start from a bundle or build your own custom set.</div>';
    return;
  }

  elements.selectedToolList.innerHTML = state.draft.toolNames
    .map(
      (toolName) => `
        <div class="selected-chip">
          <span>${toolName}</span>
          <button data-tool-name="${toolName}" data-action="remove-selected">x</button>
        </div>
      `
    )
    .join('');
}

function render() {
  renderHero();
  renderBundles();
  renderCategories();
  renderTools();
  renderSelection();
  setStatus(
    state.admin.environment.hasFmpKey
      ? 'Ready. You can sync the live FMP MCP catalog and publish a curated profile.'
      : 'Running on the local seed catalog. Set FMP_API_KEY to sync all live FMP tools.',
    state.admin.environment.hasFmpKey ? 'success' : 'neutral'
  );
}

function startFromBundle(bundleId, cloneMode = false) {
  const bundle = state.admin.bundles.find((item) => item.id === bundleId);
  if (!bundle) {
    return;
  }

  state.draft = {
    id: `profile-${slugify(bundle.name)}-${crypto.randomUUID().slice(0, 5)}`,
    name: cloneMode ? `${bundle.name} Copy` : bundle.name,
    description: cloneMode ? `A modified version of the ${bundle.name} bundle.` : bundle.description,
    sourceBundleId: bundle.id,
    toolNames: [...bundle.toolNames]
  };

  render();
}

function startCustom() {
  state.draft = {
    id: `profile-custom-${crypto.randomUUID().slice(0, 5)}`,
    name: 'Custom profile',
    description: 'A fully custom MCP profile for Copilot Studio.',
    sourceBundleId: null,
    toolNames: []
  };
  render();
}

function toggleTool(toolName) {
  const selected = new Set(state.draft.toolNames);
  if (selected.has(toolName)) {
    selected.delete(toolName);
  } else {
    if (selected.size >= 70) {
      setStatus('A profile can only expose up to 70 tools.', 'error');
      return;
    }
    selected.add(toolName);
  }

  state.draft.toolNames = Array.from(selected);
  render();
}

function loadProfile(profileId) {
  const profile = state.admin.profiles.find((item) => item.id === profileId);
  if (!profile) {
    return;
  }

  state.draft = {
    id: profile.id,
    name: profile.name,
    description: profile.description,
    sourceBundleId: profile.sourceBundleId,
    toolNames: [...profile.toolNames]
  };
  render();
}

async function saveDraft() {
  state.draft.name = elements.profileName.value.trim() || 'Custom profile';
  state.draft.description = elements.profileDescription.value.trim() || 'A curated MCP profile.';

  const response = await fetch('/api/profiles', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(state.draft)
  });
  const payload = await response.json();

  if (!response.ok) {
    setStatus(typeof payload.message === 'string' ? payload.message : 'Unable to save the profile.', 'error');
    return;
  }

  await loadAdminState();
  loadProfile(payload.profile.id);
  setStatus('Profile saved. You can continue refining it or publish it.', 'success');
}

async function publishCurrentProfile() {
  await saveDraft();
  const response = await fetch(`/api/profiles/${state.draft.id}/publish`, { method: 'POST' });
  const payload = await response.json();

  if (!response.ok) {
    setStatus(payload.message ?? 'Unable to publish the profile.', 'error');
    return;
  }

  state.admin = payload.state;
  setStatus('Profile published. Copilot Studio can now point at this curated MCP profile.', 'success');
  render();
}

async function syncCatalog() {
  setStatus('Syncing live FMP MCP tools...', 'neutral');
  const response = await fetch('/api/catalog/sync', { method: 'POST' });
  const payload = await response.json();

  if (!response.ok) {
    setStatus(payload.message ?? 'Catalog sync failed.', 'error');
    return;
  }

  state.admin = payload.state;
  hydrateDraftFromActiveProfile();
  render();
  setStatus('Catalog synced from the live FMP MCP server.', 'success');
}

document.addEventListener('click', async (event) => {
  const target = event.target.closest('[data-action], [data-category]');
  if (!target) {
    return;
  }

  if (target.dataset.category) {
    state.filter = target.dataset.category;
    state.page = 1;
    render();
    return;
  }

  const { action } = target.dataset;
  if (action === 'start-bundle') {
    startFromBundle(target.dataset.bundleId);
  }
  if (action === 'toggle-tool') {
    toggleTool(target.dataset.toolName);
  }
  if (action === 'remove-selected') {
    toggleTool(target.dataset.toolName);
  }
  if (action === 'load-profile') {
    loadProfile(target.dataset.profileId);
  }
  if (action === 'publish-profile') {
    const profileId = target.dataset.profileId;
    if (profileId) {
      await fetch(`/api/profiles/${profileId}/publish`, { method: 'POST' });
      await loadAdminState();
      setStatus('Profile published.', 'success');
    }
  }
  if (action === 'prev-page' && state.page > 1) {
    state.page -= 1;
    renderTools();
  }
  if (action === 'next-page') {
    state.page += 1;
    renderTools();
  }
  if (action === 'go-page') {
    const nextPage = Number.parseInt(target.dataset.page ?? '', 10);
    if (!Number.isNaN(nextPage)) {
      state.page = nextPage;
      renderTools();
    }
  }
  if (action === 'show-desc') {
    const popup = document.getElementById('desc-popup');
    document.getElementById('desc-popup-name').textContent = target.dataset.tool ?? '';
    document.getElementById('desc-popup-body').textContent = target.dataset.desc ?? '';
    popup.classList.add('is-open');
    popup.setAttribute('aria-hidden', 'false');
  }
  if (action === 'close-popup') {
    const popup = document.getElementById('desc-popup');
    popup.classList.remove('is-open');
    popup.setAttribute('aria-hidden', 'true');
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    const popup = document.getElementById('desc-popup');
    popup.classList.remove('is-open');
    popup.setAttribute('aria-hidden', 'true');
  }
});

elements.searchInput.addEventListener('input', (event) => {
  state.search = event.target.value;
  state.page = 1;
  renderTools();
});

elements.profileName.addEventListener('input', (event) => {
  state.draft.name = event.target.value;
  renderSelection();
});

elements.profileDescription.addEventListener('input', (event) => {
  state.draft.description = event.target.value;
});

elements.saveProfile.addEventListener('click', saveDraft);
elements.publishProfile.addEventListener('click', publishCurrentProfile);
elements.syncCatalog.addEventListener('click', syncCatalog);
elements.startCustom.addEventListener('click', startCustom);
elements.clearSelection.addEventListener('click', () => {
  state.draft.toolNames = [];
  render();
});

loadAdminState();
