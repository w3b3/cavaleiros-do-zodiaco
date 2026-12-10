/**
 * Pure domain model and progress store for Cavaleiros do Zodíaco episode tracking.
 * Zero DOM dependencies so all state transitions can be tested directly in Node.
 */

export const EPISODE_STORAGE_KEY = 'ss_episode_progress_v1';
export const STAGE_STORAGE_KEY = 'ss_watched_ids';
export const ANTI_SPOILER_KEY = 'ss_anti_spoiler_v1';

/**
 * Normalizes any supported JSON input into { schemaVersion, etapas }.
 * Accepts:
 *   - { etapas: [...] }
 *   - [...] (array of etapas)
 *   - { etapaId, titulo, subArcos, ... } (single etapa object)
 */
export function normalizeCatalog(raw) {
  let list = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (raw && Array.isArray(raw.etapas)) {
    list = raw.etapas;
  } else if (raw && typeof raw === 'object' && raw.etapaId) {
    list = [raw];
  }

  const etapas = list.map((etapa, idx) => ({
    etapaId: String(etapa.etapaId || `etapa-${String(idx + 1).padStart(2, '0')}`),
    slug: String(etapa.slug || etapa.etapaId || `etapa-${idx + 1}`),
    etapaNumero: Number.isFinite(etapa.etapaNumero) ? etapa.etapaNumero : idx + 1,
    totalEtapas: Number.isFinite(etapa.totalEtapas) ? etapa.totalEtapas : 11,
    tipo: etapa.tipo || 'serie',
    formato: etapa.formato || '',
    aqui: Boolean(etapa.aqui),
    titulo: String(etapa.titulo || 'Etapa sem título'),
    sinopse: String(etapa.sinopse || ''),
    ondeEncaixar: String(etapa.ondeEncaixar || ''),
    heroImage: String(etapa.heroImage || ''),
    subArcos: Array.isArray(etapa.subArcos)
      ? etapa.subArcos.map((arc, arcIdx) => ({
          id: String(arc.id || `sub-arco-${arcIdx + 1}`),
          titulo: String(arc.titulo || `Sub-arco ${arcIdx + 1}`),
          tema: arc.tema || ['cosmo', 'violet', 'silver', 'gold'][arcIdx % 4],
          episodios: Array.isArray(arc.episodios)
            ? arc.episodios.map((ep, epIdx) => ({
                id: String(ep.id || `${etapa.etapaId || 'ep'}-${epIdx + 1}`),
                numero: Number.isFinite(ep.numero) ? ep.numero : epIdx + 1,
                titulo: String(ep.titulo || `Episódio ${epIdx + 1}`),
                sinopse: String(ep.sinopse || ''),
                thumbnail: String(ep.thumbnail || ''),
              }))
            : [],
        }))
      : [],
  }));

  return {
    schemaVersion: raw?.schemaVersion || 1,
    etapas,
  };
}

/**
 * Merges episode catalog data with the canonical ROTEIRO_STAGES metadata so
 * pure episode JSON files (with just etapaId, titulo, heroImage, subArcos)
 * automatically receive stage pills, synopsis, and marathon placement.
 */
export function mergeCatalogWithStages(rawCatalog, stages) {
  const normalized = normalizeCatalog(rawCatalog);
  const byKey = new Map();

  for (const etapa of normalized.etapas) {
    byKey.set(etapa.etapaId.toLowerCase(), etapa);
    byKey.set(etapa.slug.toLowerCase(), etapa);
  }

  const merged = stages.map((stage) => {
    const epData =
      byKey.get(stage.etapaId.toLowerCase()) ||
      byKey.get(stage.slug.toLowerCase()) ||
      null;

    return {
      etapaId: stage.etapaId,
      slug: stage.slug,
      etapaNumero: stage.etapaNumero,
      totalEtapas: stage.totalEtapas || stages.length,
      tipo: stage.tipo,
      formato: stage.formato,
      aqui: Boolean(stage.aqui),
      titulo: epData?.titulo || stage.titulo,
      sinopse: epData?.sinopse || stage.sinopse,
      ondeEncaixar: epData?.ondeEncaixar || stage.ondeEncaixar,
      heroImage: epData?.heroImage || stage.heroImage,
      subArcos: epData?.subArcos || [],
    };
  });

  // Preserve any custom stages present in rawCatalog that aren't in stages
  const seenIds = new Set(merged.map((m) => m.etapaId.toLowerCase()));
  for (const extra of normalized.etapas) {
    if (!seenIds.has(extra.etapaId.toLowerCase())) {
      merged.push(extra);
    }
  }

  return {
    schemaVersion: normalized.schemaVersion,
    etapas: merged,
  };
}

/**
 * Finds an etapa by etapaId, slug, or 1-based etapaNumero; falls back to the first etapa.
 */
export function findEtapa(catalog, queryId) {
  const etapas = catalog?.etapas || [];
  if (etapas.length === 0) return null;
  if (!queryId) return etapas[0];

  const needle = String(queryId).trim().toLowerCase();
  return (
    etapas.find(
      (e) =>
        e.etapaId.toLowerCase() === needle ||
        e.slug.toLowerCase() === needle ||
        String(e.etapaNumero) === needle
    ) || etapas[0]
  );
}

export function formatEpisodeNumber(num) {
  const n = Number(num);
  if (!Number.isFinite(n)) return String(num || '');
  return n < 100 ? String(n).padStart(2, '0') : String(n);
}

export function getStageEpisodes(etapa) {
  if (!etapa || !Array.isArray(etapa.subArcos)) return [];
  return etapa.subArcos.flatMap((arc) => arc.episodios || []);
}

export function getNextPendingEpisode(etapa, watchedSet) {
  const episodes = getStageEpisodes(etapa);
  return episodes.find((ep) => !watchedSet.has(ep.id)) || null;
}

export function computeSubArcProgress(subArc, watchedSet) {
  const episodes = subArc?.episodios || [];
  const total = episodes.length;
  const watched = episodes.reduce((acc, ep) => (watchedSet.has(ep.id) ? acc + 1 : acc), 0);
  const percent = total > 0 ? Math.round((watched / total) * 100) : 0;
  return {
    watched,
    total,
    percent,
    completed: total > 0 && watched === total,
  };
}

export function computeStageProgress(etapa, watchedSet) {
  const episodes = getStageEpisodes(etapa);
  const total = episodes.length;
  const watched = episodes.reduce((acc, ep) => (watchedSet.has(ep.id) ? acc + 1 : acc), 0);
  const percent = total > 0 ? Math.round((watched / total) * 100) : 0;
  return {
    watched,
    total,
    percent,
    completed: total > 0 && watched === total,
    nextEpisode: getNextPendingEpisode(etapa, watchedSet),
  };
}

export function filterEpisodes(episodios, watchedSet, statusFilter = 'all') {
  if (!Array.isArray(episodios)) return [];
  if (statusFilter === 'pending') {
    return episodios.filter((ep) => !watchedSet.has(ep.id));
  }
  if (statusFilter === 'watched') {
    return episodios.filter((ep) => watchedSet.has(ep.id));
  }
  return episodios;
}

export function toggleEpisodeWatched(watchedSet, episodeId) {
  const next = new Set(watchedSet);
  if (next.has(episodeId)) {
    next.delete(episodeId);
  } else {
    next.add(episodeId);
  }
  return next;
}

export function setSubArcWatched(watchedSet, subArc, shouldMarkWatched) {
  const next = new Set(watchedSet);
  for (const ep of subArc?.episodios || []) {
    if (shouldMarkWatched) {
      next.add(ep.id);
    } else {
      next.delete(ep.id);
    }
  }
  return next;
}

/**
 * Storage wrapper that persists individual watched episode IDs,
 * Anti-Spoiler preference, and synchronizes stage completion with `ss_watched_ids`.
 */
export function createProgressStore(storage) {
  function readJson(key, fallback) {
    if (!storage) return fallback;
    try {
      const raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(key, value) {
    if (!storage) return;
    try {
      storage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota/privacy mode errors gracefully
    }
  }

  function getWatchedEpisodes() {
    const arr = readJson(EPISODE_STORAGE_KEY, []);
    return new Set(Array.isArray(arr) ? arr : []);
  }

  function syncStageCompletion(watchedSet, etapa) {
    if (!etapa || !etapa.slug) return;
    const episodes = getStageEpisodes(etapa);
    if (episodes.length === 0) return;

    const { completed } = computeStageProgress(etapa, watchedSet);
    const stageList = readJson(STAGE_STORAGE_KEY, []);
    const stageSet = new Set(Array.isArray(stageList) ? stageList : []);

    if (completed) {
      stageSet.add(etapa.slug);
    } else {
      stageSet.delete(etapa.slug);
    }
    writeJson(STAGE_STORAGE_KEY, Array.from(stageSet));
  }

  function saveWatchedEpisodes(watchedSet, etapa = null) {
    writeJson(EPISODE_STORAGE_KEY, Array.from(watchedSet));
    if (etapa) {
      syncStageCompletion(watchedSet, etapa);
    }
  }

  function getAntiSpoiler() {
    if (!storage) return false;
    try {
      return storage.getItem(ANTI_SPOILER_KEY) === 'true';
    } catch {
      return false;
    }
  }

  function setAntiSpoiler(enabled) {
    if (!storage) return;
    try {
      storage.setItem(ANTI_SPOILER_KEY, enabled ? 'true' : 'false');
    } catch {
      // Ignore
    }
  }

  return {
    getWatchedEpisodes,
    saveWatchedEpisodes,
    syncStageCompletion,
    getAntiSpoiler,
    setAntiSpoiler,
  };
}
