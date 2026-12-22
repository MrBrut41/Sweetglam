// Colores, íconos y dibujos de las prendas sin foto.
export const COL = { Rojo: '#c21f3a', Fucsia: '#d92b84', Rosado: '#f0a3bd', Morado: '#6f3a9c', Azul: '#2450a4', Celeste: '#7ab8de', Verde: '#1f7a5a', Dorado: '#cf9f3f', Plateado: '#a9aeb8', Negro: '#2c2730', Blanco: '#f3efe9', Estampado: 'url(#estampado)' };
// Tonos para los colores que agregan ellos.
export const TONOS = ['#7b1e2b', '#e8553d', '#f08a4b', '#f6b79a', '#f7d64a', '#e8d9b5', '#c9a77c', '#8a5a36', '#4f3426', '#a3b34a', '#5f6b3a', '#7fd1b9', '#1f9e9a', '#0f4c5c', '#1b2a52', '#8f9fe0', '#c7b3e5', '#a86fc4', '#5a1846', '#e6a0c4', '#ff6fae', '#dfe3e8', '#7d7d85', '#4a4a52'];
// Estampado no es un color liso: en los dibujos usa el patrón de index.html y en los botones, estos fondos.
export const fondo = c => c === 'Estampado' ? 'conic-gradient(#d92b84,#cf9f3f,#1f7a5a,#7ab8de,#6f3a9c,#d92b84)' : COL[c];
export const tinte = c => `color-mix(in srgb,${c === 'Estampado' ? '#d92b84' : COL[c] || '#999'} 22%,var(--card))`;

const I = {
  home: 'M3 11 12 4l9 7v9h-6v-6H9v6H3z', sell: 'M4 4h9l8 8-9 9-8-8zM8.5 8.5h.01', in: 'M12 3v11m-5-5 5 5 5-5M4 20h16',
  find: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 21 21', win: 'M4 20V10m6 10V4m6 16v-7m4 7H2',
};
export const ic = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${I[k]}"/></svg>`;

const SH = {
  Vestidos: 'M30 16 35 29Q40 34 45 29L50 16 53 17 51 42Q67 68 71 93 40 102 9 93 13 68 29 42L27 17Z',
  'Trajes de baño': 'M28 14 33 34Q40 42 47 34L52 14 55 15 56 48Q54 62 62 74 48 78 43 92L37 92Q32 78 18 74 26 62 24 48L25 15Z',
  Accesorios: 'M16 44H64L70 88Q40 94 10 88Z',
};
const SOMBRA = {
  Vestidos: 'M45 29 50 16 53 17 51 42Q67 68 71 93 58 97 46 98 52 66 43 42Z',
  'Trajes de baño': 'M47 34 52 14 55 15 56 48Q54 62 62 74 48 78 43 92 50 60 47 34Z',
  Accesorios: 'M46 44H64L70 88Q60 91 50 91Z',
};
const DETALLE = {
  Vestidos: '<path d="M29 42Q40 46 51 42L51.500 46Q40 50 28.500 46Z" fill="#f6d594"/>',
  'Trajes de baño': '',
  Accesorios: '<path d="M26 44Q28 18 40 18T54 44" fill="none" stroke="#d9a94e" stroke-width="4"/><circle cx="40" cy="58" r="4" fill="#f6d594"/>',
};
export const shape = (cat, c) => `<path d="${SH[cat]}" fill="${c}"/><path d="${SOMBRA[cat]}" fill="#000" opacity=".16"/>${DETALLE[cat]}`;
