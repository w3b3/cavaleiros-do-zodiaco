/**
 * Smart cosmic media component with automatic themed SVG/CSS fallback.
 * Attempts to load the configured image URL; if missing or errored, renders
 * a cohesive Saint Seiya cosmic gradient + constellation + watermark placeholder.
 */

const THEME_PALETTES = {
  cosmo: {
    bgStart: '#162b6e',
    bgMid: '#0d153a',
    bgEnd: '#060816',
    accent: '#7aa8ff',
    glow: 'rgba(122, 168, 255, 0.32)',
  },
  violet: {
    bgStart: '#311457',
    bgMid: '#180d36',
    bgEnd: '#070614',
    accent: '#b784ff',
    glow: 'rgba(155, 107, 255, 0.34)',
  },
  silver: {
    bgStart: '#13324f',
    bgMid: '#0b1b36',
    bgEnd: '#050916',
    accent: '#88d4ff',
    glow: 'rgba(136, 212, 255, 0.3)',
  },
  gold: {
    bgStart: '#452f0c',
    bgMid: '#1c1528',
    bgEnd: '#070814',
    accent: '#f5c542',
    glow: 'rgba(245, 197, 66, 0.35)',
  },
  crimson: {
    bgStart: '#471226',
    bgMid: '#1e0d24',
    bgEnd: '#070611',
    accent: '#ff5d7d',
    glow: 'rgba(255, 77, 109, 0.32)',
  },
  emerald: {
    bgStart: '#0e3832',
    bgMid: '#0b1d2e',
    bgEnd: '#050814',
    accent: '#4ee2b0',
    glow: 'rgba(78, 226, 176, 0.3)',
  },
};

function getPalette(tema) {
  return THEME_PALETTES[tema] || THEME_PALETTES.cosmo;
}

/**
 * Generates deterministic constellation coordinates from a seed string
 * so each episode placeholder has a slightly distinct star pattern.
 */
function buildConstellationSvg(seedText, accent, variant) {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const nextRand = () => {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    return ((hash >>> 0) % 1000) / 1000;
  };

  if (variant === 'hero') {
    const stars = Array.from({ length: 28 }, () => ({
      x: (120 + nextRand() * 1040).toFixed(1),
      y: (30 + nextRand() * 380).toFixed(1),
      r: (1 + nextRand() * 2.2).toFixed(1),
      o: (0.35 + nextRand() * 0.6).toFixed(2),
    }));

    return `
      <svg class="cosmic-svg" viewBox="0 0 1200 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="hero-aura" cx="72%" cy="38%" r="55%">
            <stop offset="0%" stop-color="${accent}" stop-opacity="0.32"/>
            <stop offset="55%" stop-color="${accent}" stop-opacity="0.08"/>
            <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1200" height="500" fill="url(#hero-aura)"/>
        <g transform="translate(860 220)" fill="none" stroke="${accent}" stroke-opacity="0.24">
          <circle r="210" stroke-width="1.2" stroke-dasharray="5 9"/>
          <circle r="165" stroke-width="1"/>
          <circle r="110" stroke-width="1.4" stroke-opacity="0.35"/>
          <polygon points="0,-145 36,-45 140,-45 55,18 88,120 0,58 -88,120 -55,18 -140,-45 -36,-45" stroke-width="1.2" stroke-opacity="0.28"/>
        </g>
        <g fill="#ffe9a3">
          ${stars.map((s) => `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" opacity="${s.o}"/>`).join('')}
        </g>
      </svg>`;
  }

  const nodes = Array.from({ length: 5 }, (_, idx) => ({
    x: 90 + idx * 58 + (nextRand() - 0.5) * 26,
    y: 36 + nextRand() * 98,
  }));

  const pathD = nodes
    .map((n, i) => `${i === 0 ? 'M' : 'L'}${n.x.toFixed(1)},${n.y.toFixed(1)}`)
    .join(' ');

  const bgStars = Array.from({ length: 14 }, () => ({
    x: (16 + nextRand() * 368).toFixed(1),
    y: (12 + nextRand() * 190).toFixed(1),
    r: (0.8 + nextRand() * 1.5).toFixed(1),
    o: (0.25 + nextRand() * 0.65).toFixed(2),
  }));

  return `
    <svg class="cosmic-svg" viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="orb-${seedText.replace(/[^a-z0-9]/gi, '')}" cx="75%" cy="28%" r="60%">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.32"/>
          <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="400" height="225" fill="url(#orb-${seedText.replace(/[^a-z0-9]/gi, '')})"/>
      <path d="${pathD}" fill="none" stroke="${accent}" stroke-width="1.2" stroke-opacity="0.45" stroke-dasharray="3 4"/>
      ${nodes
        .map(
          (n) =>
            `<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="2.6" fill="#ffe9a3" opacity="0.82"/>`
        )
        .join('')}
      ${bgStars
        .map((s) => `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="#ffffff" opacity="${s.o}"/>`)
        .join('')}
    </svg>`;
}

/**
 * Builds a DOM element containing both the cosmic placeholder layer and an optional <img>
 * that smoothly reveals when loaded or cleanly discards itself on error.
 */
export function createCosmicMedia({
  src = '',
  alt = '',
  variant = 'episode',
  tema = 'cosmo',
  watermarkText = '',
  className = '',
  loading = 'lazy',
} = {}) {
  const palette = getPalette(tema);
  const root = document.createElement('div');
  root.className = `cosmic-media cosmic-media--${variant} ${className}`.trim();
  root.style.setProperty('--cm-bg-start', palette.bgStart);
  root.style.setProperty('--cm-bg-mid', palette.bgMid);
  root.style.setProperty('--cm-bg-end', palette.bgEnd);
  root.style.setProperty('--cm-accent', palette.accent);
  root.style.setProperty('--cm-glow', palette.glow);

  const fallback = document.createElement('div');
  fallback.className = 'cosmic-media__fallback';
  fallback.setAttribute('aria-hidden', 'true');
  fallback.innerHTML = buildConstellationSvg(
    `${variant}-${tema}-${watermarkText}`,
    palette.accent,
    variant
  );

  if (watermarkText) {
    const wm = document.createElement('span');
    wm.className = 'cosmic-media__watermark';
    wm.textContent = watermarkText;
    fallback.appendChild(wm);
  }

  root.appendChild(fallback);

  if (src) {
    const img = document.createElement('img');
    img.className = 'cosmic-media__img';
    img.alt = alt;
    img.decoding = 'async';
    img.loading = loading;

    img.addEventListener('load', () => {
      if (img.naturalWidth > 0) {
        root.classList.add('is-loaded');
      } else {
        img.remove();
      }
    });

    img.addEventListener('error', () => {
      root.classList.add('is-fallback');
      img.remove();
    });

    img.src = src;
    root.appendChild(img);
  } else {
    root.classList.add('is-fallback');
  }

  return root;
}
