(function () {
  'use strict';
  const CARDS = Array.isArray(window.RECITE_CARDS) ? window.RECITE_CARDS : [];
  const BY_ID = new Map(CARDS.map(c => [c.id, c]));
  const STORAGE_KEY = 'intl_finance_recite_v1';
  const FONT_SIZES = [24, 28, 32, 36, 40];
  const FONT_LABELS = ['标准', '大', '特大', '超大', '巨幅'];
  const KIND_LABEL = { term: '名词解释', short: '简答答题', essay: '论述框架', calc: '计算口诀' };
  const KIND_TAB_LABEL = { all: '全部', term: '名词解释', short: '简答答题', essay: '论述框架', calc: '计算口诀' };
  const KIND_ORDER = ['all', 'term', 'short', 'essay', 'calc'];
  const CATEGORIES = ['国际收支', '外汇与汇率', '汇率制度与外汇管制', '外汇交易', '外汇风险与管理', '国际储备', '国际金融市场', '国际资本流动', '国际货币体系', '国际金融组织与全球化'];
  const STATUS_LABEL = { unmarked: '未标记', review: '↻ 再背', mastered: '✓ 已掌握', favorite: '★ 收藏' };
  const $ = id => document.getElementById(id);
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const saved = loadSaved();
  const state = {
    kind: 'all', category: 'all', statusFilter: 'all', search: '',
    fontIndex: Number.isInteger(saved.fontIndex) && saved.fontIndex >= 0 && saved.fontIndex < FONT_SIZES.length ? saved.fontIndex : 1,
    showAll: !!saved.showAll, shuffled: false, order: CARDS.map(c => c.id), list: [], index: 0, revealed: !!saved.showAll,
    statusMap: saved.statusMap || {}, favorites: new Set(saved.favorites || []), toastTimer: null
  };

  function loadSaved() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      const statusMap = {};
      for (const [id, v] of Object.entries(raw.statusMap || {})) if (BY_ID.has(id) && (v === 1 || v === 2)) statusMap[id] = v;
      const favorites = (Array.isArray(raw.favorites) ? raw.favorites : []).filter(id => BY_ID.has(id));
      return { statusMap, favorites, fontIndex: raw.fontIndex, showAll: raw.showAll };
    } catch (e) { return { statusMap: {}, favorites: [] }; }
  }
  function persist() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ statusMap: state.statusMap, favorites: [...state.favorites], fontIndex: state.fontIndex, showAll: state.showAll })); }
    catch (e) { /* file:// privacy modes may block storage; the page still works for this session */ }
  }
  function toast(msg) {
    const el = $('toast'); if (!el) return; el.textContent = msg; el.classList.add('show');
    clearTimeout(state.toastTimer); state.toastTimer = setTimeout(() => el.classList.remove('show'), 1900);
  }
  function applyFont() {
    const size = FONT_SIZES[state.fontIndex];
    document.documentElement.style.setProperty('--reader-size', size + 'px');
    $('fontLabel').textContent = FONT_LABELS[state.fontIndex] + ' · ' + size;
    $('fontDown').disabled = state.fontIndex === 0;
    $('fontUp').disabled = state.fontIndex === FONT_SIZES.length - 1;
  }
  function searchBlob(c) { return [c.title, c.prompt || '', c.category, KIND_LABEL[c.kind] || '', ...(c.answers || []), ...(c.keywords || []), c.tip || ''].join('\n').toLowerCase(); }
  CARDS.forEach(c => { c._search = searchBlob(c); });
  function baseMatches(c) {
    if (state.kind !== 'all' && c.kind !== state.kind) return false;
    if (state.category !== 'all' && c.category !== state.category) return false;
    if (state.search) { const terms = state.search.toLowerCase().split(/\s+/).filter(Boolean); if (!terms.every(t => c._search.includes(t))) return false; }
    return true;
  }
  function statusMatches(c) {
    if (state.statusFilter === 'all') return true;
    if (state.statusFilter === 'unmarked') return !state.statusMap[c.id];
    if (state.statusFilter === 'review') return state.statusMap[c.id] === 1;
    if (state.statusFilter === 'mastered') return state.statusMap[c.id] === 2;
    if (state.statusFilter === 'favorite') return state.favorites.has(c.id);
    return true;
  }
  function rebuild(preferCurrent, fallbackIndex) {
    const previousId = state.list[state.index] && state.list[state.index].id;
    state.list = state.order.map(id => BY_ID.get(id)).filter(c => c && baseMatches(c) && statusMatches(c));
    let next = 0;
    if (preferCurrent && previousId) { const found = state.list.findIndex(c => c.id === previousId); if (found >= 0) next = found; else if (fallbackIndex != null) next = Math.min(fallbackIndex, Math.max(0, state.list.length - 1)); }
    state.index = state.list.length ? Math.max(0, Math.min(next, state.list.length - 1)) : 0;
    state.revealed = state.showAll;
  }
  function currentCard() { return state.list[state.index] || null; }

  function renderProgress() {
    const total = CARDS.length;
    let mastered = 0, review = 0, newCount = 0;
    for (const c of CARDS) { const st = state.statusMap[c.id]; if (st === 2) mastered++; else if (st === 1) review++; else newCount++; }
    $('masteredCount').textContent = mastered; $('totalCount').textContent = total;
    $('reviewCount').textContent = review; $('newCount').textContent = newCount; $('favCount').textContent = state.favorites.size;
    const pct = total ? Math.round(mastered / total * 100) : 0;
    $('progressBar').style.width = pct + '%'; $('progressTrack').setAttribute('aria-valuenow', String(pct));
  }
  function renderKinds() {
    const counts = {}; for (const c of CARDS) counts[c.kind] = (counts[c.kind] || 0) + 1;
    $('kindTabs').innerHTML = KIND_ORDER.filter(k => k === 'all' || counts[k]).map(k => `<button type="button" class="filter-btn${state.kind === k ? ' active' : ''}" data-kind="${esc(k)}" aria-pressed="${state.kind === k}"><span>${esc(KIND_TAB_LABEL[k])}</span><span class="count">${k === 'all' ? CARDS.length : counts[k]}</span></button>`).join('');
  }
  function renderCategories() {
    const counts = {}; for (const c of CARDS) counts[c.category] = (counts[c.category] || 0) + 1;
    $('categoryList').innerHTML = `<button type="button" class="filter-btn${state.category === 'all' ? ' active' : ''}" data-category="all" aria-pressed="${state.category === 'all'}"><span>全部章节</span><span class="count">${CARDS.length}</span></button>` +
      CATEGORIES.filter(cat => counts[cat]).map(cat => `<button type="button" class="filter-btn${state.category === cat ? ' active' : ''}" data-category="${esc(cat)}" aria-pressed="${state.category === cat}"><span>${esc(cat)}</span><span class="count">${counts[cat]}</span></button>`).join('');
  }
  function renderStatuses() {
    const base = state.order.map(id => BY_ID.get(id)).filter(c => c && baseMatches(c));
    const counts = { all: base.length, unmarked: 0, review: 0, mastered: 0, favorite: 0 };
    for (const c of base) { const st = state.statusMap[c.id]; if (!st) counts.unmarked++; else if (st === 1) counts.review++; else if (st === 2) counts.mastered++; if (state.favorites.has(c.id)) counts.favorite++; }
    const allButton = `<button type="button" class="filter-btn${state.statusFilter === 'all' ? ' active' : ''}" data-status="all" aria-pressed="${state.statusFilter === 'all'}"><span>全部</span><span class="count">${counts.all}</span></button>`;
    $('statusFilters').innerHTML = allButton + Object.entries(STATUS_LABEL).map(([k, label]) => `<button type="button" class="filter-btn${state.statusFilter === k ? ' active' : ''}" data-status="${k}" aria-pressed="${state.statusFilter === k}"><span>${label}</span><span class="count">${counts[k]}</span></button>`).join('');
  }
  function renderCard() {
    const card = currentCard();
    if (!card) { $('flashcard').hidden = true; $('emptyState').hidden = false; return; }
    $('emptyState').hidden = true; $('flashcard').hidden = false;
    const kind = KIND_LABEL[card.kind] || card.kind;
    $('cardKind').textContent = kind; $('cardKind').className = 'badge kind-badge ' + card.kind;
    $('cardCategory').textContent = card.category;
    const q = card.kind === 'term' ? card.title : card.prompt;
    const caption = card.kind === 'term' ? '名词解释 · 先回忆定义与采分关键词' : kind + ' · ' + card.title;
    $('cardCaption').textContent = caption;
    $('cardQuestion').textContent = q;
    $('cardQuestion').classList.toggle('is-long', q.length > 58);
    $('cardPosition').innerHTML = `<span>${state.index + 1}</span> / ${state.list.length}`;
    const st = state.statusMap[card.id]; const stateBadge = $('cardStateBadge');
    if (state.favorites.has(card.id) && st) { stateBadge.hidden = false; stateBadge.className = 'badge state-badge fav'; stateBadge.textContent = '★ 收藏 · ' + (st === 2 ? '已掌握' : '还要再背'); }
    else if (state.favorites.has(card.id)) { stateBadge.hidden = false; stateBadge.className = 'badge state-badge fav'; stateBadge.textContent = '★ 已收藏'; }
    else if (st) { stateBadge.hidden = false; stateBadge.className = 'badge state-badge' + (st === 1 ? ' review' : ''); stateBadge.textContent = st === 2 ? '✓ 已掌握' : '↻ 还要再背'; }
    else stateBadge.hidden = true;

    const open = state.showAll || state.revealed;
    $('answerMask').hidden = open; $('answerArea').hidden = !open;
    $('answerList').innerHTML = (card.answers || []).map(a => `<li>${esc(a)}</li>`).join('');
    const keywords = card.keywords || [];
    $('keywordWrap').hidden = !keywords.length;
    $('keywordChips').innerHTML = keywords.map(k => `<span class="keyword-chip">${esc(k)}</span>`).join('');
    $('tipBox').hidden = !card.tip;
    $('tipText').textContent = card.tip || '';
    $('reviewBtn').classList.toggle('active', st === 1); $('masteredBtn').classList.toggle('active', st === 2);
    $('reviewBtn').setAttribute('aria-pressed', String(st === 1)); $('masteredBtn').setAttribute('aria-pressed', String(st === 2));
    const fav = state.favorites.has(card.id); $('favBtn').setAttribute('aria-pressed', String(fav)); $('favBtnText').textContent = fav ? '★ 已收藏' : '☆ 收藏';
    $('resultSummary').textContent = `当前筛选 ${state.list.length} 张 / 题库共 ${CARDS.length} 张`;
    $('outlineCount').textContent = state.list.length + ' 张';
  }
  function renderOutline() {
    $('outlineList').innerHTML = state.list.map((c, i) => {
      const st = state.statusMap[c.id]; const cls = 'outline-item' + (i === state.index ? ' active' : '') + (st === 2 ? ' mastered' : '') + (st === 1 ? ' review' : '') + (state.favorites.has(c.id) ? ' fav' : '');
      return `<button type="button" class="${cls}" data-index="${i}"><span class="num">${String(i + 1).padStart(2, '0')}</span><span>${esc(c.title)}<span class="tag">${esc(KIND_LABEL[c.kind] || c.kind)} · ${esc(c.category)}</span></span></button>`;
    }).join('');
  }
  function renderAll() {
    renderProgress(); renderKinds(); renderCategories(); renderStatuses(); renderCard(); renderOutline();
    $('showAllBtn').setAttribute('aria-pressed', String(state.showAll)); $('showAllBtn').textContent = state.showAll ? '遮挡全部答案' : '显示全部答案';
    $('shuffleBtn').setAttribute('aria-pressed', String(state.shuffled)); $('shuffleBtn').textContent = state.shuffled ? '恢复顺序' : '随机抽背';
    $('searchHint').textContent = state.search ? `正在搜索“${state.search}” · 匹配 ${state.list.length} 张` : '可搜索名词、题干、答案关键词。多个词用空格分隔。';
  }
  function scrollToCard() { if (window.matchMedia('(max-width: 900px)').matches) $('flashcard').scrollIntoView({ behavior: 'smooth', block: 'start' }); }

  function move(delta) {
    if (!state.list.length) return;
    state.index = (state.index + delta + state.list.length) % state.list.length; state.revealed = state.showAll; renderAll(); scrollToCard();
  }
  function toggleReveal() {
    if (!currentCard() || state.showAll) return;
    state.revealed = !state.revealed; renderCard();
  }
  function rate(value) {
    const card = currentCard(); if (!card) return;
    const oldIndex = state.index;
    if (state.statusMap[card.id] === value) delete state.statusMap[card.id]; else state.statusMap[card.id] = value;
    persist();
    const assigned = state.statusMap[card.id] === value;
    rebuild(false);
    const sameIndex = state.list.findIndex(c => c.id === card.id);
    if (assigned && state.statusFilter === 'all' && sameIndex >= 0) state.index = (sameIndex + 1) % state.list.length;
    else { const candidate = state.list.findIndex(c => c.id === card.id); state.index = candidate >= 0 ? candidate : Math.min(oldIndex, Math.max(0, state.list.length - 1)); }
    state.revealed = state.showAll; renderAll(); scrollToCard();
    toast(assigned ? (value === 2 ? '已标记为「已掌握」' : '已标记为「还要再背」') : '已取消这个标记');
  }
  function toggleFavorite() {
    const card = currentCard(); if (!card) return; const oldIndex = state.index;
    if (state.favorites.has(card.id)) { state.favorites.delete(card.id); toast('已取消收藏'); } else { state.favorites.add(card.id); toast('已收藏这张卡片'); }
    persist(); rebuild(false, oldIndex); state.revealed = state.showAll; renderAll();
  }
  function clearFilters() {
    state.kind = 'all'; state.category = 'all'; state.statusFilter = 'all'; state.search = ''; $('searchInput').value = '';
    rebuild(false); renderAll();
  }

  $('kindTabs').addEventListener('click', ev => { const b = ev.target.closest('[data-kind]'); if (!b) return; state.kind = b.dataset.kind; rebuild(true, 0); renderAll(); });
  $('categoryList').addEventListener('click', ev => { const b = ev.target.closest('[data-category]'); if (!b) return; state.category = b.dataset.category; rebuild(true, 0); renderAll(); });
  $('statusFilters').addEventListener('click', ev => { const b = ev.target.closest('[data-status]'); if (!b) return; state.statusFilter = b.dataset.status; rebuild(true, 0); renderAll(); });
  $('searchInput').addEventListener('input', ev => { state.search = ev.target.value.trim(); rebuild(true, 0); renderAll(); });
  $('clearFiltersBtn').addEventListener('click', clearFilters);
  $('revealBtn').addEventListener('click', toggleReveal);
  $('prevBtn').addEventListener('click', () => move(-1));
  $('nextBtn').addEventListener('click', () => move(1));
  $('reviewBtn').addEventListener('click', () => rate(1));
  $('masteredBtn').addEventListener('click', () => rate(2));
  $('favBtn').addEventListener('click', toggleFavorite);
  $('outlineList').addEventListener('click', ev => { const b = ev.target.closest('[data-index]'); if (!b) return; state.index = Number(b.dataset.index) || 0; state.revealed = state.showAll; renderAll(); scrollToCard(); });
  $('fontDown').addEventListener('click', () => { if (state.fontIndex > 0) { state.fontIndex--; applyFont(); persist(); } });
  $('fontUp').addEventListener('click', () => { if (state.fontIndex < FONT_SIZES.length - 1) { state.fontIndex++; applyFont(); persist(); } });
  $('showAllBtn').addEventListener('click', () => { state.showAll = !state.showAll; state.revealed = state.showAll; persist(); renderAll(); });
  $('shuffleBtn').addEventListener('click', () => {
    state.shuffled = !state.shuffled;
    state.order = CARDS.map(c => c.id);
    if (state.shuffled) { for (let i = state.order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [state.order[i], state.order[j]] = [state.order[j], state.order[i]]; } }
    rebuild(false); renderAll(); scrollToCard(); toast(state.shuffled ? '已打乱顺序，随机抽背开始' : '已恢复题库顺序');
  });
  $('resetBtn').addEventListener('click', () => {
    if (!window.confirm('确定重置全部“已掌握 / 还要再背”标记和收藏吗？这不会删除题库。')) return;
    state.statusMap = {}; state.favorites.clear(); persist(); rebuild(true, 0); renderAll(); toast('背诵进度和收藏已重置');
  });
  document.addEventListener('keydown', ev => {
    if (ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const t = ev.target || {}; const tag = String(t.tagName || '').toLowerCase(); const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable;
    if (typing) { if (ev.key === 'Escape') { $('searchInput').blur(); } return; }
    const interactive = ev.target.closest && ev.target.closest('button, a, summary, input, textarea, select');
    if (ev.key === ' ' || ev.key === 'Spacebar') { if (interactive && interactive.tagName !== 'ARTICLE') return; ev.preventDefault(); toggleReveal(); return; }
    if (ev.key === 'ArrowLeft') { if (interactive && interactive.tagName === 'DETAILS') return; ev.preventDefault(); move(-1); return; }
    if (ev.key === 'ArrowRight') { ev.preventDefault(); move(1); return; }
    if (interactive) return;
    if (ev.key === '1') rate(1); else if (ev.key === '2') rate(2); else if (ev.key.toLowerCase() === 'f') { ev.preventDefault(); toggleFavorite(); }
  });

  applyFont(); rebuild(false); renderAll();
})();
