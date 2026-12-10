import { ROTEIRO_STAGES, STAGE_LABELS } from './stages-catalog.js';
import {
  mergeCatalogWithStages,
  findEtapa,
  formatEpisodeNumber,
  computeSubArcProgress,
  computeStageProgress,
  filterEpisodes,
  toggleEpisodeWatched,
  setSubArcWatched,
  createProgressStore,
  STAGE_STORAGE_KEY,
} from './episodes-model.js';
import { createCosmicMedia } from './cosmic-image.js';

const store = createProgressStore(typeof localStorage !== 'undefined' ? localStorage : null);

const state = {
  catalog: null,
  etapa: null,
  watchedSet: store.getWatchedEpisodes(),
  antiSpoiler: store.getAntiSpoiler(),
  activeArcId: 'all',
  statusFilter: 'all',
};

const els = {
  backLink: document.getElementById('nav-back-link'),
  stageSelect: document.getElementById('stage-select'),
  heroBackdrop: document.getElementById('hero-backdrop'),
  heroBadges: document.getElementById('hero-badges'),
  heroTitle: document.getElementById('hero-title'),
  heroSynopsis: document.getElementById('hero-synopsis'),
  heroPlacement: document.getElementById('hero-placement-text'),
  progressCounter: document.getElementById('hero-progress-counter'),
  progressTrack: document.getElementById('hero-progress-track'),
  progressFill: document.getElementById('hero-progress-fill'),
  quickActionBtn: document.getElementById('quick-action-btn'),
  antiSpoilerToggle: document.getElementById('anti-spoiler-toggle'),
  episodesShell: document.getElementById('episodes-shell'),
  arcTablist: document.getElementById('arc-tablist'),
  filterGroup: document.getElementById('status-filter-group'),
  carouselsRegion: document.getElementById('carousels-region'),
  liveRegion: document.getElementById('live-status'),
};

function announce(message) {
  if (els.liveRegion) {
    els.liveRegion.textContent = message;
  }
}

function getStageQueryParam() {
  const params = new URLSearchParams(window.location.search);
  return params.get('etapa') || params.get('id') || 'etapa-01';
}

function readStageWatchedSet() {
  try {
    const raw = localStorage.getItem(STAGE_STORAGE_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function toggleLegacyStageWatched(slug) {
  const set = readStageWatchedSet();
  if (set.has(slug)) {
    set.delete(slug);
  } else {
    set.add(slug);
  }
  try {
    localStorage.setItem(STAGE_STORAGE_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // Ignore storage errors
  }
  return set.has(slug);
}

function renderStageSelect() {
  if (!els.stageSelect || !state.catalog) return;
  els.stageSelect.innerHTML = '';
  for (const etapa of state.catalog.etapas) {
    const opt = document.createElement('option');
    opt.value = etapa.etapaId;
    const epCount = etapa.subArcos.reduce((s, a) => s + a.episodios.length, 0);
    const suffix = epCount > 0 ? ` (${epCount} ep.)` : '';
    opt.textContent = `${String(etapa.etapaNumero).padStart(2, '0')}. ${etapa.titulo}${suffix}`;
    opt.selected = etapa.etapaId === state.etapa.etapaId;
    els.stageSelect.appendChild(opt);
  }
}

function renderHero() {
  const etapa = state.etapa;
  if (!etapa) return;

  document.title = `${etapa.titulo} — Cavaleiros do Zodíaco`;

  if (els.backLink) {
    els.backLink.href = `index.html#${etapa.etapaNumero}`;
  }

  // Hero Backdrop (Smart Cosmic Image)
  if (els.heroBackdrop) {
    els.heroBackdrop.innerHTML = '';
    const heroTema = etapa.tipo === 'filme' ? 'crimson' : etapa.etapaNumero === 4 ? 'emerald' : 'gold';
    const media = createCosmicMedia({
      src: etapa.heroImage,
      alt: etapa.titulo,
      variant: 'hero',
      tema: heroTema,
      watermarkText: `ETAPA ${String(etapa.etapaNumero).padStart(2, '0')}`,
      loading: 'eager',
    });
    els.heroBackdrop.appendChild(media);
  }

  // Metadata Badges
  if (els.heroBadges) {
    const tipoLabel = STAGE_LABELS[etapa.tipo] || 'Série';
    els.heroBadges.innerHTML = `
      <span class="step-number">ETAPA ${String(etapa.etapaNumero).padStart(2, '0')} DE ${String(etapa.totalEtapas).padStart(2, '0')}</span>
      <span class="type-pill t-${etapa.tipo}">${tipoLabel}</span>
      ${etapa.formato ? `<span class="format-pill">${etapa.formato}</span>` : ''}
      ${etapa.aqui ? '<span class="here-pill">vocês estão aqui</span>' : ''}
    `;
  }

  if (els.heroTitle) els.heroTitle.textContent = etapa.titulo;
  if (els.heroSynopsis) els.heroSynopsis.textContent = etapa.sinopse;
  if (els.heroPlacement) els.heroPlacement.textContent = etapa.ondeEncaixar;

  updateHeroProgressPanel();
}

function updateHeroProgressPanel() {
  const etapa = state.etapa;
  if (!etapa) return;

  const progress = computeStageProgress(etapa, state.watchedSet);

  if (progress.total > 0) {
    els.progressCounter.textContent = `${progress.watched} / ${progress.total} episódios vistos • ${progress.percent}%`;
    els.progressFill.style.width = `${progress.percent}%`;
    els.progressTrack.setAttribute('aria-valuenow', String(progress.percent));

    if (progress.nextEpisode) {
      const epNum = formatEpisodeNumber(progress.nextEpisode.numero);
      els.quickActionBtn.classList.remove('is-complete');
      els.quickActionBtn.textContent = `▶ Marcar Ep. ${epNum} como visto`;
      els.quickActionBtn.dataset.nextId = progress.nextEpisode.id;
    } else {
      els.quickActionBtn.classList.add('is-complete');
      els.quickActionBtn.textContent = '✓ Todos os episódios vistos!';
      delete els.quickActionBtn.dataset.nextId;
    }
  } else {
    // Stage has no individual episodes loaded yet -> stage-level watch toggle
    const isStageWatched = readStageWatchedSet().has(etapa.slug);
    const pct = isStageWatched ? 100 : 0;
    els.progressCounter.textContent = isStageWatched
      ? 'Etapa marcada como concluída • 100%'
      : 'Rastreamento por etapa • 0%';
    els.progressFill.style.width = `${pct}%`;
    els.progressTrack.setAttribute('aria-valuenow', String(pct));
    els.quickActionBtn.classList.toggle('is-complete', isStageWatched);
    els.quickActionBtn.textContent = isStageWatched
      ? '✓ Etapa concluída (clique para desmarcar)'
      : '✦ Marcar etapa como vista';
    delete els.quickActionBtn.dataset.nextId;
  }

  if (els.antiSpoilerToggle) {
    els.antiSpoilerToggle.checked = state.antiSpoiler;
  }
}

function renderToolbar() {
  const etapa = state.etapa;
  if (!etapa || !els.arcTablist) return;

  const hasEpisodes = etapa.subArcos.some((a) => a.episodios.length > 0);
  els.episodesShell.querySelector('.toolbar').hidden = !hasEpisodes;
  if (!hasEpisodes) return;

  const totalEps = etapa.subArcos.reduce((sum, a) => sum + a.episodios.length, 0);
  const tabsData = [
    {
      id: 'all',
      titulo: 'Todos os Sub-arcos',
      countText: `${totalEps}`,
    },
    ...etapa.subArcos.map((arc) => {
      const p = computeSubArcProgress(arc, state.watchedSet);
      return {
        id: arc.id,
        titulo: arc.titulo,
        countText: `${p.watched}/${p.total}`,
      };
    }),
  ];

  els.arcTablist.innerHTML = '';
  tabsData.forEach((tab) => {
    const isSelected = state.activeArcId === tab.id;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'arc-tab';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(isSelected));
    btn.tabIndex = isSelected ? 0 : -1;
    btn.dataset.arcId = tab.id;
    btn.innerHTML = `<span>${tab.titulo}</span><span class="arc-tab__count">${tab.countText}</span>`;

    btn.addEventListener('click', () => {
      state.activeArcId = tab.id;
      renderToolbar();
      renderCarousels();
      btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });

    els.arcTablist.appendChild(btn);
  });

  if (els.filterGroup) {
    els.filterGroup.querySelectorAll('.filter-pill').forEach((pill) => {
      const active = pill.dataset.filter === state.statusFilter;
      pill.setAttribute('aria-pressed', String(active));
    });
  }
}

function createEpisodeCard(ep, subArc, nextEpisodeId) {
  const isWatched = state.watchedSet.has(ep.id);
  const isNext = !isWatched && ep.id === nextEpisodeId;
  const isSpoilerHidden = state.antiSpoiler && !isWatched;
  const epNum = formatEpisodeNumber(ep.numero);

  const card = document.createElement('article');
  card.className = 'ep-card';
  if (isWatched) card.classList.add('is-watched');
  if (isNext) card.classList.add('is-next');
  if (isSpoilerHidden) card.classList.add('is-spoiler-hidden');
  card.dataset.episodeId = ep.id;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'ep-card__btn';
  btn.setAttribute('aria-pressed', String(isWatched));
  btn.setAttribute(
    'aria-label',
    `Episódio ${epNum}: ${ep.titulo}. Status: ${isWatched ? 'Visto' : isNext ? 'Próximo da fila' : 'Pendente'}. Clique para alternar.`
  );

  const mediaWrapper = document.createElement('div');
  mediaWrapper.className = 'ep-card__media';
  mediaWrapper.appendChild(
    createCosmicMedia({
      src: ep.thumbnail,
      alt: `Miniatura do Episódio ${epNum}: ${ep.titulo}`,
      variant: 'episode',
      tema: subArc.tema || 'cosmo',
      watermarkText: epNum,
      loading: 'lazy',
    })
  );

  const gradient = document.createElement('div');
  gradient.className = 'ep-card__gradient';

  const badges = document.createElement('div');
  badges.className = 'ep-card__badges';
  if (isNext) {
    badges.innerHTML = `<span class="ep-status-pill ep-status-pill--next">▶ Vocês estão aqui</span>`;
  } else if (isWatched) {
    badges.innerHTML = `<span class="ep-status-pill ep-status-pill--watched">✓ Visto</span>`;
  } else {
    badges.innerHTML = `<span class="ep-status-pill ep-status-pill--pending">Pendente</span>`;
  }

  const overlay = document.createElement('div');
  overlay.className = 'ep-card__overlay';
  overlay.innerHTML = `
    <span class="ep-card__eyebrow">EPISÓDIO ${epNum}</span>
    <h3 class="ep-card__title">${ep.titulo}</h3>
    <p class="ep-card__synopsis">${ep.sinopse}</p>
  `;

  btn.appendChild(mediaWrapper);
  btn.appendChild(gradient);
  btn.appendChild(badges);
  btn.appendChild(overlay);
  card.appendChild(btn);

  btn.addEventListener('click', () => {
    state.watchedSet = toggleEpisodeWatched(state.watchedSet, ep.id);
    store.saveWatchedEpisodes(state.watchedSet, state.etapa);
    const nowWatched = state.watchedSet.has(ep.id);
    announce(`Episódio ${epNum} marcado como ${nowWatched ? 'visto' : 'pendente'}.`);
    refreshInteractiveState(ep.id);
  });

  return card;
}

function wireCarouselControls(track, prevBtn, nextBtn) {
  function syncButtons() {
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    const atStart = track.scrollLeft <= 4;
    const atEnd = track.scrollLeft >= maxScroll - 4;

    const prevWasFocused = document.activeElement === prevBtn;
    const nextWasFocused = document.activeElement === nextBtn;

    prevBtn.disabled = atStart;
    nextBtn.disabled = atEnd;

    if (atStart && prevWasFocused && !nextBtn.disabled) {
      nextBtn.focus();
    } else if (atEnd && nextWasFocused && !prevBtn.disabled) {
      prevBtn.focus();
    }
  }

  function scrollByStep(direction) {
    const firstCard = track.querySelector('.ep-card');
    const cardWidth = firstCard ? firstCard.getBoundingClientRect().width + 16 : 340;
    const cardsPerStep = Math.max(1, Math.floor(track.clientWidth / cardWidth));
    track.scrollBy({ left: direction * cardWidth * cardsPerStep, behavior: 'smooth' });
  }

  prevBtn.addEventListener('click', () => scrollByStep(-1));
  nextBtn.addEventListener('click', () => scrollByStep(1));

  let rafPending = false;
  track.addEventListener(
    'scroll',
    () => {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(() => {
        syncButtons();
        rafPending = false;
      });
    },
    { passive: true }
  );

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(syncButtons);
    ro.observe(track);
  }

  requestAnimationFrame(syncButtons);
}

function renderCarousels() {
  const etapa = state.etapa;
  if (!etapa || !els.carouselsRegion) return;

  // Preserve horizontal scroll position per arc track when re-rendering
  const scrollPositions = new Map();
  els.carouselsRegion.querySelectorAll('.carousel-track[data-arc-id]').forEach((t) => {
    scrollPositions.set(t.dataset.arcId, t.scrollLeft);
  });

  els.carouselsRegion.innerHTML = '';

  const hasAnyEpisodes = etapa.subArcos.some((a) => a.episodios.length > 0);
  if (!hasAnyEpisodes) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = `
      <h3>Episódios desta etapa ainda não importados</h3>
      <p>Esta etapa já está integrada ao roteiro e sincronizada com seu progresso geral. Para listar episódios individuais aqui, adicione os capítulos de <strong>${etapa.titulo}</strong> em <code>data/episodes.json</code>.</p>
      <a class="empty-state__btn" href="etapa.html?etapa=etapa-01">Explorar Saga do Santuário (73 ep.)</a>
    `;
    els.carouselsRegion.appendChild(empty);
    return;
  }

  const stageProgress = computeStageProgress(etapa, state.watchedSet);
  const nextEpisodeId = stageProgress.nextEpisode ? stageProgress.nextEpisode.id : null;

  const visibleArcs =
    state.activeArcId === 'all'
      ? etapa.subArcos
      : etapa.subArcos.filter((a) => a.id === state.activeArcId);

  let renderedCount = 0;

  for (const arc of visibleArcs) {
    const filteredEps = filterEpisodes(arc.episodios, state.watchedSet, state.statusFilter);
    if (filteredEps.length === 0) continue;
    renderedCount++;

    const arcProg = computeSubArcProgress(arc, state.watchedSet);

    const section = document.createElement('section');
    section.className = 'arc-section';
    section.setAttribute('aria-roledescription', 'carousel');
    section.setAttribute('aria-label', `Sub-arco ${arc.titulo}`);

    const header = document.createElement('div');
    header.className = 'arc-header';

    const titleGroup = document.createElement('div');
    titleGroup.className = 'arc-title-group';
    titleGroup.innerHTML = `
      <h2 class="arc-title">${arc.titulo}</h2>
      <span class="arc-progress-pill ${arcProg.completed ? 'is-done' : ''}">
        ${arcProg.watched}/${arcProg.total} vistos
      </span>
    `;

    const actions = document.createElement('div');
    actions.className = 'arc-actions';

    const bulkBtn = document.createElement('button');
    bulkBtn.type = 'button';
    bulkBtn.className = `arc-bulk-btn ${arcProg.completed ? 'is-done' : ''}`;
    bulkBtn.textContent = arcProg.completed
      ? '✓ Sub-arco visto (desmarcar)'
      : 'Marcar sub-arco como visto';
    bulkBtn.addEventListener('click', () => {
      const targetWatched = !arcProg.completed;
      state.watchedSet = setSubArcWatched(state.watchedSet, arc, targetWatched);
      store.saveWatchedEpisodes(state.watchedSet, state.etapa);
      announce(
        `${arc.titulo} marcado como ${targetWatched ? 'totalmente visto' : 'pendente'}.`
      );
      refreshInteractiveState();
    });

    const arrows = document.createElement('div');
    arrows.className = 'carousel-arrows';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'arrow-btn';
    prevBtn.setAttribute('aria-label', `Episódios anteriores de ${arc.titulo}`);
    prevBtn.textContent = '‹';

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'arrow-btn';
    nextBtn.setAttribute('aria-label', `Próximos episódios de ${arc.titulo}`);
    nextBtn.textContent = '›';

    arrows.appendChild(prevBtn);
    arrows.appendChild(nextBtn);
    actions.appendChild(bulkBtn);
    actions.appendChild(arrows);

    header.appendChild(titleGroup);
    header.appendChild(actions);

    const viewport = document.createElement('div');
    viewport.className = 'carousel-viewport';

    const track = document.createElement('div');
    track.className = 'carousel-track';
    track.dataset.arcId = arc.id;
    track.tabIndex = 0;
    track.setAttribute('role', 'group');
    track.setAttribute('aria-label', `Episódios de ${arc.titulo}`);

    for (const ep of filteredEps) {
      track.appendChild(createEpisodeCard(ep, arc, nextEpisodeId));
    }

    viewport.appendChild(track);
    section.appendChild(header);
    section.appendChild(viewport);
    els.carouselsRegion.appendChild(section);

    if (scrollPositions.has(arc.id)) {
      track.scrollLeft = scrollPositions.get(arc.id);
    }

    wireCarouselControls(track, prevBtn, nextBtn);
  }

  if (renderedCount === 0) {
    const emptyFilter = document.createElement('div');
    emptyFilter.className = 'empty-state';
    emptyFilter.innerHTML = `
      <h3>Nenhum episódio neste filtro</h3>
      <p>Todos os episódios exibidos já mudaram de status para este recorte.</p>
      <button type="button" class="empty-state__btn" id="reset-filter-btn">Mostrar todos os episódios</button>
    `;
    els.carouselsRegion.appendChild(emptyFilter);
    emptyFilter.querySelector('#reset-filter-btn')?.addEventListener('click', () => {
      state.statusFilter = 'all';
      renderToolbar();
      renderCarousels();
    });
  }
}

function refreshInteractiveState(focusEpisodeId = null) {
  updateHeroProgressPanel();
  renderToolbar();
  renderCarousels();

  if (focusEpisodeId) {
    const btn = els.carouselsRegion?.querySelector(
      `.ep-card[data-episode-id="${focusEpisodeId}"] .ep-card__btn`
    );
    if (btn) btn.focus({ preventScroll: true });
  }
}

function wireStaticListeners() {
  els.quickActionBtn?.addEventListener('click', () => {
    const etapa = state.etapa;
    if (!etapa) return;
    const nextId = els.quickActionBtn.dataset.nextId;

    if (nextId) {
      state.watchedSet = toggleEpisodeWatched(state.watchedSet, nextId);
      store.saveWatchedEpisodes(state.watchedSet, etapa);
      const nextProgress = computeStageProgress(etapa, state.watchedSet);
      announce(
        nextProgress.nextEpisode
          ? `Episódio marcado como visto. Próximo: Ep. ${formatEpisodeNumber(nextProgress.nextEpisode.numero)}.`
          : 'Parabéns! Todos os episódios desta etapa foram vistos.'
      );
      refreshInteractiveState();

      // Scroll next-in-queue card gently into horizontal view
      if (nextProgress.nextEpisode) {
        const nextCard = els.carouselsRegion?.querySelector(
          `.ep-card[data-episode-id="${nextProgress.nextEpisode.id}"]`
        );
        nextCard?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    } else if (etapa.subArcos.every((a) => a.episodios.length === 0)) {
      const nowWatched = toggleLegacyStageWatched(etapa.slug);
      announce(`Etapa ${etapa.titulo} marcada como ${nowWatched ? 'vista' : 'pendente'}.`);
      updateHeroProgressPanel();
    }
  });

  els.antiSpoilerToggle?.addEventListener('change', (e) => {
    state.antiSpoiler = Boolean(e.target.checked);
    store.setAntiSpoiler(state.antiSpoiler);
    announce(
      state.antiSpoiler
        ? 'Modo Anti-Spoiler ativado para episódios pendentes.'
        : 'Modo Anti-Spoiler desativado.'
    );
    renderCarousels();
  });

  els.stageSelect?.addEventListener('change', (e) => {
    const nextEtapaId = e.target.value;
    const url = new URL(window.location.href);
    url.searchParams.set('etapa', nextEtapaId);
    window.history.pushState({}, '', url);
    selectEtapa(nextEtapaId);
  });

  window.addEventListener('popstate', () => {
    selectEtapa(getStageQueryParam());
  });

  // Keyboard navigation across sub-arc tabs
  els.arcTablist?.addEventListener('keydown', (e) => {
    const tabs = Array.from(els.arcTablist.querySelectorAll('[role="tab"]'));
    const currentIndex = tabs.indexOf(document.activeElement);
    if (currentIndex === -1) return;

    let nextIndex = null;
    if (e.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = tabs.length - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      tabs[nextIndex].focus();
      tabs[nextIndex].click();
    }
  });

  els.filterGroup?.addEventListener('click', (e) => {
    const pill = e.target.closest('.filter-pill');
    if (!pill) return;
    state.statusFilter = pill.dataset.filter || 'all';
    renderToolbar();
    renderCarousels();
  });
}

function selectEtapa(etapaQuery) {
  state.etapa = findEtapa(state.catalog, etapaQuery);
  state.activeArcId = 'all';
  state.statusFilter = 'all';
  renderStageSelect();
  renderHero();
  renderToolbar();
  renderCarousels();
}

function initStarfield() {
  const canvas = document.getElementById('stars');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let stars = [];
  let w = 0;
  let h = 0;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function resize() {
    w = canvas.width = window.innerWidth * window.devicePixelRatio;
    h = canvas.height = window.innerHeight * window.devicePixelRatio;
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
    stars = Array.from({ length: Math.min(200, Math.floor(window.innerWidth / 5)) }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 1.4 * window.devicePixelRatio + 0.3,
      v: Math.random() * 0.16 + 0.04,
      p: Math.random() * 6,
    }));
  }

  function frame(t) {
    ctx.clearRect(0, 0, w, h);
    for (const s of stars) {
      const a = 0.5 + 0.5 * Math.sin(t / 700 + s.p);
      ctx.fillStyle = `rgba(255,${(230 + a * 25) | 0},${(180 + a * 75) | 0},${0.25 + a * 0.65})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      if (!reduce) {
        s.y += s.v;
        if (s.y > h) s.y = 0;
      }
    }
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);
}

async function init() {
  initStarfield();
  wireStaticListeners();

  let rawData = null;
  try {
    const res = await fetch('./data/episodes.json', { cache: 'no-cache' });
    if (res.ok) {
      rawData = await res.json();
    }
  } catch {
    // Graceful fallback to stage metadata if offline / file://
  }

  state.catalog = mergeCatalogWithStages(rawData, ROTEIRO_STAGES);
  selectEtapa(getStageQueryParam());
}

init();
