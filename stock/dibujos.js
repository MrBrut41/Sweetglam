// Colores, íconos y dibujos de las prendas sin foto.
export const COL = { Rojo: '#c21f3a', Fucsia: '#d92b84', Rosado: '#f0a3bd', Morado: '#6f3a9c', Azul: '#2450a4', Celeste: '#7ab8de', Verde: '#1f7a5a', Dorado: '#cf9f3f', Plateado: '#a9aeb8', Negro: '#2c2730', Blanco: '#f3efe9', Estampado: 'url(#estampado)' };
// Rueda de color: h es el ángulo (0 a la derecha, sube hacia el amarillo), s la distancia al centro y v la claridad.
export const hex = ({ h, s, v }) => '#' + [5, 3, 1].map(n => { const k = (n + h / 60) % 6; return Math.round(255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); }).join('');
// Estampado no es un color liso: en los dibujos usa el patrón de index.html y en los botones, estos fondos.
export const fondo = c => c === 'Estampado' ? 'conic-gradient(#d92b84,#cf9f3f,#1f7a5a,#7ab8de,#6f3a9c,#d92b84)' : COL[c];
export const tinte = c => `color-mix(in srgb,${c === 'Estampado' ? '#d92b84' : COL[c] || '#999'} 22%,var(--card))`;

const I = {
  ojo: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6', ojoNo: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M4 3l16 18',
  doc: 'M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h7',
  cart: 'M3 4h3l2.4 11h9.8L20.5 7.5H7M10 20h.01M17 20h.01',
  home: 'M3 11 12 4l9 7v9h-6v-6H9v6H3z', sell: 'M4 4h9l8 8-9 9-8-8zM8.5 8.5h.01', in: 'M12 3v11m-5-5 5 5 5-5M4 20h16',
  find: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 21 21', win: 'M4 20V10m6 10V4m6 16v-7m4 7H2',
};
export const ic = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${I[k]}"/></svg>`;

const SH = {
  Vestidos: 'M30 16 35 29Q40 34 45 29L50 16 53 17 51 42Q67 68 71 93 40 102 9 93 13 68 29 42L27 17Z',
  'Trajes de baño': 'M28 14 33 34Q40 42 47 34L52 14 55 15 56 48Q54 62 62 74 48 78 43 92L37 92Q32 78 18 74 26 62 24 48L25 15Z',
  Enteritos: 'M29 14 34 26Q40 31 46 26L51 14 55 15 53 44 60 98H44L40 58 36 98H20L27 44 25 15Z',
  Tapados: 'M30 14 40 22 50 14 60 19 72 66 63 69 57 46 60 98H20L23 46 17 69 8 66 20 19Z',
  Calzado: 'M8 79Q9 71 21 68Q40 63 53 42Q58 36 66 39Q72 45 71 56L68 66V90H63L61 71Q51 73 42 81Q36 86 26 86H13Q8 85 8 79Z',
  Accesorios: 'M16 44H64L70 88Q40 94 10 88Z',
};
const SOMBRA = {
  Vestidos: 'M45 29 50 16 53 17 51 42Q67 68 71 93 58 97 46 98 52 66 43 42Z',
  'Trajes de baño': 'M47 34 52 14 55 15 56 48Q54 62 62 74 48 78 43 92 50 60 47 34Z',
  Enteritos: 'M46 26 51 14 55 15 53 44 60 98H50L45 48Z',
  Tapados: 'M40 22 50 14 60 19 72 66 63 69 57 46 60 98H40Z',
  Calzado: 'M8 81Q22 82 34 77Q48 68 60 66L69 60 68 66V90H63L61 71Q51 73 42 81Q36 86 26 86H13Q8 85 8 81Z',
  Accesorios: 'M46 44H64L70 88Q60 91 50 91Z',
};
const DETALLE = {
  Vestidos: '<path d="M29 42Q40 46 51 42L51.500 46Q40 50 28.500 46Z" fill="#f6d594"/>',
  'Trajes de baño': '',
  Enteritos: '<path d="M27 43H53L53.400 47.500H26.500Z" fill="#f6d594"/>',
  Tapados: '<path d="M30 14 40 42 50 14" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="2"/><circle cx="36" cy="54" r="2.200" fill="#f6d594"/><circle cx="36" cy="68" r="2.200" fill="#f6d594"/>',
  Calzado: '<path d="M24 67Q29 73 38 71Q51 61 58 47" fill="none" stroke="#f6d594" stroke-width="2.200" stroke-linecap="round"/>',
  Accesorios: '<path d="M26 44Q28 18 40 18T54 44" fill="none" stroke="#d9a94e" stroke-width="4"/><circle cx="40" cy="58" r="4" fill="#f6d594"/>',
};
export const shape = (cat, c) => `<path d="${SH[cat]}" fill="${c}"/><path d="${SOMBRA[cat]}" fill="#000" opacity=".16"/>${DETALLE[cat]}`;
