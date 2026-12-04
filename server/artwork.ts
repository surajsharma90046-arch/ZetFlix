interface ArtworkPreset {
  bg1: string;
  bg2: string;
  accent: string;
  label: string;
  sublabel: string;
  shape: 'grid' | 'waves' | 'bracket' | 'orbit' | 'initials';
}

const ARTWORK_PRESETS: Record<string, ArtworkPreset> = {
  'thumb-coding': {
    bg1: '#0f172a',
    bg2: '#1e293b',
    accent: '#38bdf8',
    label: 'REACT + WS',
    sublabel: 'FULL-STACK ARCHITECTURE',
    shape: 'bracket',
  },
  'thumb-study': {
    bg1: '#141b17',
    bg2: '#1f2d24',
    accent: '#4ade80',
    label: 'DEEP WORK',
    sublabel: '90-MIN FOCUS SYSTEM',
    shape: 'grid',
  },
  'thumb-synth': {
    bg1: '#1f1118',
    bg2: '#2e1623',
    accent: '#fb7185',
    label: 'ANALOG JAM',
    sublabel: 'SYNTHWAVE · PHONK',
    shape: 'waves',
  },
  'short-bass': {
    bg1: '#1a120b',
    bg2: '#2c1810',
    accent: '#f59e0b',
    label: '808 PUNCH',
    sublabel: '30 SEC MIX TRICK',
    shape: 'waves',
  },
  'short-code': {
    bg1: '#0b1320',
    bg2: '#16243b',
    accent: '#60a5fa',
    label: 'CSS GRID',
    sublabel: '5 LINES RESPONSIVE',
    shape: 'bracket',
  },
  'short-gaming': {
    bg1: '#1f0d10',
    bg2: '#331218',
    accent: '#f87171',
    label: 'PEEK TIMING',
    sublabel: '144HZ RANKED POV',
    shape: 'orbit',
  },
  'avatar-om': {
    bg1: '#0f2744',
    bg2: '#1d4ed8',
    accent: '#93c5fd',
    label: 'OM',
    sublabel: '',
    shape: 'initials',
  },
  'avatar-hk': {
    bg1: '#3b0d14',
    bg2: '#b91c1c',
    accent: '#fca5a5',
    label: 'HK',
    sublabel: '',
    shape: 'initials',
  },
  'avatar-cine': {
    bg1: '#272013',
    bg2: '#854d0e',
    accent: '#fde047',
    label: 'CF',
    sublabel: '',
    shape: 'initials',
  },
  'banner-code': {
    bg1: '#0b1120',
    bg2: '#172554',
    accent: '#38bdf8',
    label: 'OM EDUCATION',
    sublabel: 'SYSTEMS · TYPESCRIPT · ARCHITECTURE',
    shape: 'grid',
  },
};

export function renderArtworkSvg(slug: string): string {
  const preset = ARTWORK_PRESETS[slug] ?? {
    bg1: '#18181b',
    bg2: '#27272a',
    accent: '#ef4444',
    label: slug.slice(0, 2).toUpperCase() || 'ZF',
    sublabel: 'Z-FLEX STUDIO',
    shape: 'initials',
  };

  if (preset.shape === 'initials') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${preset.bg1}" />
          <stop offset="100%" stop-color="${preset.bg2}" />
        </linearGradient>
      </defs>
      <rect width="256" height="256" fill="url(#g)" />
      <circle cx="128" cy="128" r="96" fill="none" stroke="${preset.accent}" stroke-opacity="0.28" stroke-width="2" />
      <text x="128" y="146" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="82" fill="#ffffff" letter-spacing="-2">${preset.label}</text>
    </svg>`;
  }

  const isPortrait = slug.startsWith('short-');
  const w = isPortrait ? 540 : 960;
  const h = isPortrait ? 900 : 540;

  let decor = '';
  if (preset.shape === 'waves') {
    decor = `
      <path d="M0 ${h * 0.65} Q ${w * 0.25} ${h * 0.52}, ${w * 0.5} ${h * 0.65} T ${w} ${h * 0.65}" fill="none" stroke="${preset.accent}" stroke-width="3" stroke-opacity="0.55" />
      <path d="M0 ${h * 0.72} Q ${w * 0.25} ${h * 0.84}, ${w * 0.5} ${h * 0.72} T ${w} ${h * 0.72}" fill="none" stroke="${preset.accent}" stroke-width="2" stroke-opacity="0.32" />
      <circle cx="${w * 0.8}" cy="${h * 0.26}" r="${isPortrait ? 72 : 90}" fill="${preset.accent}" fill-opacity="0.14" />
    `;
  } else if (preset.shape === 'bracket') {
    decor = `
      <rect x="${w * 0.1}" y="${h * 0.14}" width="${w * 0.8}" height="${h * 0.72}" rx="18" fill="rgba(255,255,255,0.03)" stroke="${preset.accent}" stroke-opacity="0.25" stroke-width="2" />
      <line x1="${w * 0.1}" y1="${h * 0.24}" x2="${w * 0.9}" y2="${h * 0.24}" stroke="${preset.accent}" stroke-opacity="0.2" stroke-width="1.5" />
      <circle cx="${w * 0.15}" cy="${h * 0.19}" r="5" fill="${preset.accent}" fill-opacity="0.7" />
      <circle cx="${w * 0.19}" cy="${h * 0.19}" r="5" fill="#ffffff" fill-opacity="0.25" />
    `;
  } else if (preset.shape === 'orbit') {
    decor = `
      <circle cx="${w * 0.5}" cy="${h * 0.5}" r="${isPortrait ? 150 : 170}" fill="none" stroke="${preset.accent}" stroke-opacity="0.26" stroke-width="2" stroke-dasharray="10 10" />
      <circle cx="${w * 0.5}" cy="${h * 0.5}" r="${isPortrait ? 95 : 110}" fill="none" stroke="${preset.accent}" stroke-opacity="0.45" stroke-width="2" />
      <line x1="${w * 0.5}" y1="${h * 0.22}" x2="${w * 0.5}" y2="${h * 0.78}" stroke="${preset.accent}" stroke-opacity="0.2" stroke-width="1.5" />
      <line x1="${w * 0.2}" y1="${h * 0.5}" x2="${w * 0.8}" y2="${h * 0.5}" stroke="${preset.accent}" stroke-opacity="0.2" stroke-width="1.5" />
    `;
  } else {
    decor = `
      <defs>
        <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
          <path d="M 48 0 L 0 0 0 48" fill="none" stroke="${preset.accent}" stroke-opacity="0.14" stroke-width="1" />
        </pattern>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#grid)" />
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${preset.bg1}" />
        <stop offset="100%" stop-color="${preset.bg2}" />
      </linearGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#bg)" />
    ${decor}
    <text x="${w * 0.5}" y="${h * 0.49}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="${isPortrait ? 48 : 60}" fill="#ffffff" letter-spacing="-1.5">${preset.label}</text>
    <text x="${w * 0.5}" y="${h * 0.57}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="600" font-size="${isPortrait ? 18 : 20}" fill="${preset.accent}" letter-spacing="3">${preset.sublabel}</text>
  </svg>`;
}
