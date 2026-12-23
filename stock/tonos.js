// Colores de ropa con su nombre como se dice en Chile: reconoce lo que se escribe, arma la paleta y compara tonos.
import { COL } from './dibujos.js?v=20261223013440';

const lista = t => t.split(', ').map(x => { const i = x.lastIndexOf(' '); return [x.slice(0, i), '#' + x.slice(i + 1)]; });
// Los que ya vienen fijos en dibujos.js van con su mismo tono.
export const FAMILIAS = {
  Rojos: lista('Rojo c21f3a, Rojo vivo e5202b, Carmesí a8142f, Guinda 8a1538, Granate 7a1528, Burdeo 6b1a2c, Vino 551a2b, Frambuesa b3214f, Sandía ee4b5a, Coral ff7058, Terracota b8553a, Ladrillo 9c4230'),
  Rosados: lista('Rosado f0a3bd, Rosado bebé f8cfdc, Palo rosa d3a09f, Rosa viejo b97a80, Oro rosa dba793, Chicle f76fa8, Fucsia d92b84, Magenta c2187a, Rosado neón ff3f98, Salmón f79a85, Durazno fbc2a0'),
  Morados: lista('Morado 6f3a9c, Lila c5a5dc, Lavanda b9b0e4, Malva a9789f, Orquídea b65fc0, Violeta 7b3fb8, Obispo 5a2472, Ciruela 6b2a52, Uva 4e2455, Berenjena 3b1d3f'),
  Azules: lista('Azul 2450a4, Azul marino 1b2747, Azul noche 12172e, Azul rey 1f3fae, Azulino 2a52e0, Azul petróleo 14495a, Azul acero 4c6f91, Jeans 55779f, Celeste 7ab8de, Celeste bebé c3def2, Calipso 13a3c4, Turquesa 22b5b8'),
  Verdes: lista('Verde 1f7a5a, Verde agua a5dccb, Menta b7ecd0, Jade 1fa27c, Esmeralda 08875c, Verde botella 12402f, Verde militar 565c36, Verde musgo 5d6b33, Verde oliva 7a7a35, Verde salvia 9cab8d, Verde pistacho b9cf8a, Verde manzana 77b93a, Verde limón b5dc2f, Verde neón 5cf23c'),
  'Amarillos y naranjos': lista('Amarillo f7cf2e, Amarillo pastel fbeca0, Mantequilla f8e6ae, Amarillo neón e6f93a, Mostaza cf9b1f, Ocre b9822c, Dorado cf9f3f, Naranjo f07c1e, Mandarina f9942b, Damasco f6b27a, Naranjo quemado c2551b'),
  'Cafés y beige': lista('Café 6b432c, Chocolate 47291d, Moca 8a6450, Canela a45c34, Tostado a66a3e, Cobre b0653a, Bronce 8c6a35, Camel bd8a55, Caqui a9986b, Taupe 8c7d70, Arena d4bd94, Beige dcc8a8, Nude e3bfa5, Champaña ead3ad, Crema f5ead0'),
  'Blancos, grises y negro': lista('Blanco f3efe9, Marfil f6f0de, Crudo eee4d0, Perla e6e1da, Plateado a9aeb8, Gris claro cdcfd3, Gris 8e9197, Plomo 6f737a, Gris oscuro 55585f, Grafito 3a3c42, Negro 2c2730'),
};
const TONOS = Object.values(FAMILIAS).flat();
const OTROS = { bordo: 'Burdeo', bordeaux: 'Burdeo', borgona: 'Burdeo', 'vino tinto': 'Vino', cereza: 'Guinda', marron: 'Café', naranja: 'Naranjo', navy: 'Azul marino', marino: 'Azul marino', 'azul electrico': 'Azulino', 'azul francia': 'Azul rey', petroleo: 'Azul petróleo', denim: 'Jeans', mezclilla: 'Jeans', rosa: 'Rosado', 'palo de rosa': 'Palo rosa', 'rosa palo': 'Palo rosa', 'rosado viejo': 'Rosa viejo', 'rose gold': 'Oro rosa', purpura: 'Morado', aqua: 'Verde agua', aguamarina: 'Verde agua', 'verde menta': 'Menta', 'verde jade': 'Jade', 'verde esmeralda': 'Esmeralda', militar: 'Verde militar', musgo: 'Verde musgo', oliva: 'Verde oliva', salvia: 'Verde salvia', pistacho: 'Verde pistacho', melon: 'Damasco', piel: 'Nude', carne: 'Nude', hueso: 'Marfil', 'blanco invierno': 'Marfil', champagne: 'Champaña', khaki: 'Caqui', kaki: 'Caqui', beis: 'Beige', plata: 'Plateado', oro: 'Dorado', 'azul cielo': 'Celeste', cielo: 'Celeste' };

// "Rojas", "rojo" y "Color rojo" son lo mismo.
export const clave = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim()
  .replace(/^color /, '').split(' ').map(p => p.replace(/([lnrs])es$/, '$1').replace(/s$/, '').replace(/a$/, 'o')).join(' ');
const ALIAS = new Map([...TONOS.map(([n]) => [clave(n), n]), ...Object.entries(OTROS).map(([k, n]) => [clave(k), n])]);
const TONO = new Map(TONOS);
export const enLista = nombre => Object.keys(COL).find(c => clave(c) === clave(nombre)); // los que ya se pueden marcar

const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mezclar = (c, con, k) => '#' + rgb(c).map((x, i) => Math.round(x + (rgb(con)[i] - x) * k).toString(16).padStart(2, '0')).join('');
const MATIZ = { claro: ['#ffffff', .4], clarito: ['#ffffff', .5], pastel: ['#ffffff', .6], bebe: ['#ffffff', .6], oscuro: ['#000000', .35], fuerte: ['#000000', .12] };
for (const k of Object.keys(MATIZ)) MATIZ[clave(k)] = MATIZ[k];

const exacto = k => { const n = Object.keys(COL).find(c => clave(c) === k) || ALIAS.get(k); return n && n !== 'Estampado' ? { nombre: n, tono: COL[n] || TONO.get(n) } : null; };
// Devuelve { nombre, tono, seguro }. Si solo conoce el comienzo ("verde selva"), da ese tono como partida y seguro va en false.
export function reconocer(texto) {
  const k = clave(texto), e = exacto(k);
  if (e) return { ...e, seguro: true };
  const p = k.split(' ');
  for (let n = p.length - 1; n > 0; n--) {
    const base = exacto(p.slice(0, n).join(' '));
    if (!base) continue;
    const m = n === p.length - 1 && MATIZ[p[n]];
    return m ? { nombre: null, tono: mezclar(base.tono, ...m), seguro: true } : { ...base, seguro: false };
  }
  return null;
}
// Es un color de la lista o el comienzo de uno.
export const conocido = texto => { const k = clave(texto); return [...Object.keys(COL).map(clave), ...ALIAS.keys()].some(c => c.startsWith(k)); };
function errores(a, b) {
  let f = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const g = [i]; for (let j = 1; j <= b.length; j++) g[j] = Math.min(g[j - 1] + 1, f[j] + 1, f[j - 1] + (a[i - 1] !== b[j - 1])); f = g; }
  return f[b.length];
}
// Hasta 6 colores que calzan con lo escrito, aunque esté a medias o con una letra cambiada.
export function sugerir(texto) {
  const k = clave(texto);
  if (k.length < 2) return [];
  const claves = new Map([...Object.keys(COL).map(c => [clave(c), c]), ...[...ALIAS].filter(([c]) => !enLista(c))]);
  const nota = c => c === k ? 0 : c.startsWith(k) ? 1 : c.split(' ').some(p => p.startsWith(k)) ? 2 : k.length > 3 && errores(c, k) <= (k.length > 6 ? 2 : 1) ? 3 : 9;
  const r = [...claves].map(([c, n]) => [nota(c), n]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  return [...new Set(r)].filter(n => n !== 'Estampado').slice(0, 6).map(n => ({ nombre: n, tono: COL[n] || TONO.get(n) }));
}

// Distancia entre dos tonos según cómo los ve el ojo (OKLab): bajo 0,04 cuesta distinguirlos en una prenda.
const lab = c => {
  const [r, g, b] = rgb(c).map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
};
const distancia = (a, b) => Math.hypot(...lab(a).map((x, i) => x - lab(b)[i]));
const cerca = (tono, a) => a.map(([nombre, t]) => ({ nombre, d: distancia(tono, t) })).sort((x, y) => x.d - y.d)[0];
export const parecido = tono => { const c = cerca(tono, Object.entries(COL).filter(([, t]) => /^#[0-9a-f]{6}$/i.test(t))); return c && c.d < .04 ? c.nombre : null; };
export const nombrar = tono => cerca(tono, TONOS.filter(([n]) => !enLista(n))).nombre;
export const familia = tono => { const n = cerca(tono, TONOS).nombre; return Object.keys(FAMILIAS).find(k => FAMILIAS[k].some(x => x[0] === n)); };
export const aHsv = c => {
  const [r, g, b] = rgb(c).map(x => x / 255), v = Math.max(r, g, b), d = v - Math.min(r, g, b);
  return { h: d ? (60 * (v === r ? (g - b) / d : v === g ? 2 + (b - r) / d : 4 + (r - g) / d) + 360) % 360 : 0, s: v ? d / v : 0, v };
};
