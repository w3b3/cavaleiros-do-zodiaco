import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  normalizeCatalog,
  mergeCatalogWithStages,
  findEtapa,
  formatEpisodeNumber,
  getNextPendingEpisode,
  computeSubArcProgress,
  computeStageProgress,
  filterEpisodes,
  toggleEpisodeWatched,
  setSubArcWatched,
  createProgressStore,
} from '../js/episodes-model.js';
import { ROTEIRO_STAGES } from '../js/stages-catalog.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

const sampleSingleEtapa = {
  etapaId: 'etapa-01',
  slug: 'santuario',
  titulo: 'Saga do Santuário',
  heroImage: '/assets/heroes/santuario.jpg',
  subArcos: [
    {
      id: 'torneio-galactico',
      titulo: 'Torneio Galáctico',
      episodios: [
        { id: 'ep-001', numero: 1, titulo: 'Ep 1', sinopse: 'Sinopse 1', thumbnail: '/assets/thumbs/ep-001.jpg' },
        { id: 'ep-002', numero: 2, titulo: 'Ep 2', sinopse: 'Sinopse 2', thumbnail: '/assets/thumbs/ep-002.jpg' },
      ],
    },
    {
      id: 'cavaleiros-negros',
      titulo: 'Cavaleiros Negros',
      episodios: [
        { id: 'ep-003', numero: 3, titulo: 'Ep 3', sinopse: 'Sinopse 3', thumbnail: '/assets/thumbs/ep-003.jpg' },
      ],
    },
  ],
};

test('normalizeCatalog accepts single etapa object, array, or { etapas } wrapper', () => {
  const fromSingle = normalizeCatalog(sampleSingleEtapa);
  assert.equal(fromSingle.etapas.length, 1);
  assert.equal(fromSingle.etapas[0].etapaId, 'etapa-01');
  assert.equal(fromSingle.etapas[0].subArcos.length, 2);

  const fromArray = normalizeCatalog([sampleSingleEtapa]);
  assert.equal(fromArray.etapas.length, 1);

  const fromWrapper = normalizeCatalog({ etapas: [sampleSingleEtapa] });
  assert.equal(fromWrapper.etapas.length, 1);
});

test('findEtapa resolves by etapaId, slug, or fallback to first', () => {
  const catalog = normalizeCatalog({ etapas: [sampleSingleEtapa] });
  assert.equal(findEtapa(catalog, 'etapa-01').titulo, 'Saga do Santuário');
  assert.equal(findEtapa(catalog, 'santuario').etapaId, 'etapa-01');
  assert.equal(findEtapa(catalog, 'unknown').etapaId, 'etapa-01');
  assert.equal(findEtapa(catalog, null).etapaId, 'etapa-01');
});

test('formatEpisodeNumber pads 2 digits for <100 and keeps 3 digits as-is', () => {
  assert.equal(formatEpisodeNumber(1), '01');
  assert.equal(formatEpisodeNumber(9), '09');
  assert.equal(formatEpisodeNumber(10), '10');
  assert.equal(formatEpisodeNumber(114), '114');
});

test('progress & next-episode calculations update accurately as episodes are marked', () => {
  const etapa = normalizeCatalog(sampleSingleEtapa).etapas[0];
  let watched = new Set();

  let stageProg = computeStageProgress(etapa, watched);
  assert.deepEqual(
    { watched: stageProg.watched, total: stageProg.total, percent: stageProg.percent, completed: stageProg.completed },
    { watched: 0, total: 3, percent: 0, completed: false }
  );
  assert.equal(stageProg.nextEpisode.id, 'ep-001');

  watched = toggleEpisodeWatched(watched, 'ep-001');
  stageProg = computeStageProgress(etapa, watched);
  assert.equal(stageProg.watched, 1);
  assert.equal(stageProg.percent, 33);
  assert.equal(stageProg.nextEpisode.id, 'ep-002');

  // Mark entire first sub-arc watched
  watched = setSubArcWatched(watched, etapa.subArcos[0], true);
  const sub1 = computeSubArcProgress(etapa.subArcos[0], watched);
  assert.deepEqual(sub1, { watched: 2, total: 2, percent: 100, completed: true });
  assert.equal(getNextPendingEpisode(etapa, watched).id, 'ep-003');

  // Mark remaining episode watched -> stage completed
  watched = toggleEpisodeWatched(watched, 'ep-003');
  stageProg = computeStageProgress(etapa, watched);
  assert.equal(stageProg.completed, true);
  assert.equal(stageProg.percent, 100);
  assert.equal(stageProg.nextEpisode, null);
});

test('filterEpisodes filters pending and watched cleanly', () => {
  const eps = sampleSingleEtapa.subArcos[0].episodios;
  const watched = new Set(['ep-001']);
  assert.equal(filterEpisodes(eps, watched, 'all').length, 2);
  assert.deepEqual(filterEpisodes(eps, watched, 'pending').map((e) => e.id), ['ep-002']);
  assert.deepEqual(filterEpisodes(eps, watched, 'watched').map((e) => e.id), ['ep-001']);
});

test('progress store persists episodes, anti-spoiler setting, and syncs stage completion with ss_watched_ids', () => {
  const storage = makeMemoryStorage();
  const store = createProgressStore(storage);
  const etapa = normalizeCatalog(sampleSingleEtapa).etapas[0];

  assert.equal(store.getAntiSpoiler(), false);
  store.setAntiSpoiler(true);
  assert.equal(store.getAntiSpoiler(), true);

  let watched = store.getWatchedEpisodes();
  assert.equal(watched.size, 0);

  watched = setSubArcWatched(watched, etapa.subArcos[0], true);
  watched = setSubArcWatched(watched, etapa.subArcos[1], true);
  store.saveWatchedEpisodes(watched, etapa);

  assert.deepEqual(JSON.parse(storage.getItem('ss_watched_ids')), ['santuario']);

  // Unmarking one episode removes stage completion from ss_watched_ids
  watched = toggleEpisodeWatched(watched, 'ep-002');
  store.saveWatchedEpisodes(watched, etapa);
  assert.deepEqual(JSON.parse(storage.getItem('ss_watched_ids')), []);
});

test('all four data/episodes*.json files merge accurately into the 11 marathon stages (145 episodes total)', () => {
  const files = [
    'episodes.json',
    'episodes-asgard.json',
    'episodes-poseidon.json',
    'episodes-hades.json',
  ];
  const docs = files.map((f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8')));
  const catalog = mergeCatalogWithStages(docs, ROTEIRO_STAGES);
  assert.equal(catalog.etapas.length, 11);

  const countEps = (etapa) => etapa.subArcos.reduce((sum, arc) => sum + arc.episodios.length, 0);

  const santuario = findEtapa(catalog, 'etapa-01');
  assert.equal(santuario.slug, 'santuario');
  assert.equal(santuario.subArcos.length, 4);
  assert.equal(countEps(santuario), 73);

  // Filme 1 (etapa-02) must NOT be clobbered by episodes-asgard.json's local etapaId
  const eris = findEtapa(catalog, 'etapa-02');
  assert.equal(eris.slug, 'filme-eris');
  assert.equal(countEps(eris), 0);

  const asgard = findEtapa(catalog, 'etapa-04');
  assert.equal(asgard.slug, 'saga-asgard');
  assert.equal(asgard.subArcos.length, 4);
  assert.equal(countEps(asgard), 26);

  const poseidon = findEtapa(catalog, 'etapa-05');
  assert.equal(poseidon.slug, 'saga-poseidon');
  assert.equal(poseidon.subArcos.length, 3);
  assert.equal(countEps(poseidon), 15);

  const hadesSantuario = findEtapa(catalog, 'etapa-08');
  assert.equal(hadesSantuario.slug, 'hades-santuario');
  assert.equal(hadesSantuario.subArcos.length, 1);
  assert.equal(countEps(hadesSantuario), 13);

  const hadesInferno = findEtapa(catalog, 'etapa-09');
  assert.equal(hadesInferno.slug, 'hades-inferno-eliseos');
  assert.equal(hadesInferno.subArcos.length, 2);
  assert.equal(countEps(hadesInferno), 18);

  const totalEpisodes = catalog.etapas.reduce((sum, e) => sum + countEps(e), 0);
  assert.equal(totalEpisodes, 145);
});
