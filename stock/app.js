import * as db from './datos.js?v=20261223013440';
import { COL, fondo, hex, ic, shape, tinte } from './dibujos.js?v=20261223013440';
import { FAMILIAS, aHsv, conocido, enLista, familia, nombrar, parecido, reconocer, sugerir } from './tonos.js?v=20261223013440';
import { parts, vale, suggest, real } from './precios.js?v=20261223013440';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const $$ = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('es-CL');
const num = s => Number(String(s ?? '').replace(/\D/g, '')) || 0;
const dec = s => parseFloat(String(s).replace(',', '.')) || 0;
const uuid = () => crypto.randomUUID();
const NUMERO = '1.1'; // la que se ve en Ajustes: no se sube por cambios mínimos
const DAY = 864e5, PAY = ['Efectivo', 'Transferencia', 'Débito', 'Crédito'];
const ROPA = ['XS', 'S', 'M', 'L', 'XL', '1XL', '2XL', '3XL'];
const NUMEROS = Array.from({ length: 13 }, (_, i) => String(32 + i)); // del 32 al 44
const UNICA = 'Única'; // un accesorio no lleva talla: por dentro se guarda así, pero no se muestra
const TALLAS = { Vestidos: ROPA, 'Trajes de baño': ROPA, Enteritos: ROPA, Tapados: ROPA, Calzado: NUMEROS, Accesorios: [UNICA] };
const EJEMPLO = { Calzado: 'Sandalia dorada', Accesorios: 'Collar de perlas' }; // nombre de muestra al ingresar
const CATS = Object.keys(TALLAS), MAX_FOTOS = 4;
const GASTOS = ['Bolsas y empaque', 'Envíos', 'Publicidad', 'Bencina', 'Otros'];
const PLAZO = 12; // horas para cambiar una prenda; pasado eso solo se avisa
const TERMINA = {
  990: { txt: 'En 990', nota: ' El precio termina en 990, por eso el % final puede subir un poco.' },
  cerrado: { txt: 'Precio cerrado', nota: ' El precio se cierra en miles, por eso el % final puede subir un poco.' },
  no: { txt: 'Sin redondear', nota: '' },
};
const INFORMES = ['Ventas', 'Gastos', 'Stock']; // se marcan en cualquier combinación
const RANGOS = ['Hoy', '7 días', 'Este mes', 'Mes pasado', '1 año', 'Todo', 'Elegir fechas']; // periodos de un informe
const VERSION = '20261223013440'; // la pone publicar.sh

let S = null;          // copia en memoria de lo que hay en la base de datos
let sesion = null;     // sesión iniciada en este celular
let view = 'inicio';   // pantalla actual
let f = {};            // lo que se está escribiendo en la pantalla actual
let anima = '', entro = false; // animación del logo: entra una vez al abrir la app y brilla al llegar a Inicio
let ver = false;        // si se muestran ganancias y costos
let per = 30, undo = null, toastTimer, ocupado = false, preparando = 0;

// ---------- Consultas sobre la copia en memoria ----------
const item = id => S.items.find(p => p.id === id);
const have = (id, z) => S.lots.filter(l => l.pid === id && (!z || l.size === z)).reduce((a, l) => a + l.left, 0);
const free = (id, z) => have(id, z) - S.res.filter(r => r.pid === id && (!z || r.size === z)).length;
// ---------- Carritos ----------
// Uno por clienta. Viven en este celular hasta que se venden, y no apartan stock.
let C = null;          // { activo, lista: [{ id, n, nombre, pay, items: [{ op, pid, size, price, rid }] }] }
const guardarCarros = () => { try { localStorage.setItem('carros-' + sesion.user.id, JSON.stringify(C)); } catch { /* sin espacio: siguen en memoria */ } };
const carro = () => C.lista.find(c => c.id === C.activo);
const deQuien = c => (c.nombre || '').trim() || 'Clienta ' + c.n;
function nuevoCarro() {
  let n = 1;
  while (C.lista.some(c => c.n === n)) n++;
  C.lista.push({ id: uuid(), n, nombre: '', pay: 'Efectivo', items: [] });
  C.activo = C.lista.at(-1).id;
}
function sacarCarro(id) {
  C.lista = C.lista.filter(c => c.id !== id);
  if (!C.lista.length) nuevoCarro(); else if (!carro()) C.activo = C.lista[0].id;
  guardarCarros();
}
// Pone los carritos al día con lo que hay en la base de datos.
function ordenarCarros() {
  if (!C) {
    try { C = JSON.parse(localStorage.getItem('carros-' + sesion.user.id)); } catch { /* se parte de cero */ }
    if (!C?.lista?.length) { C = { lista: [] }; nuevoCarro(); }
  }
  for (const c of C.lista) {
    if (!S.cfg.formal && TARJETA.includes(c.pay)) c.pay = 'Efectivo';
    c.items = c.items.filter(x => item(x.pid) && !S.sales.some(v => v.id === x.op)); // si ya se vendió, sale del carrito
    for (const x of c.items) if (x.rid && !S.res.some(r => r.id === x.rid)) x.rid = null;
  }
  C.lista = C.lista.filter(c => c.items.length || (c.nombre || '').trim() || c.id === C.activo);
  guardarCarros();
}
const iguales = (c, id, z) => c.items.filter(x => x.pid === id && !x.rid && (!z || x.size === z)).length;
// Aviso si no alcanza para todo lo que hay en los carritos.
function choque(id, z) {
  const hay = Math.max(0, free(id, z)), otras = C.lista.filter(c => c.id !== C.activo && iguales(c, id, z));
  if (hay < iguales(carro(), id, z)) return hay ? `Ya no alcanza, queda ${hay}` : 'Ya no queda';
  return otras.length && hay < C.lista.reduce((n, c) => n + iguales(c, id, z), 0) ? `${hay === 1 ? 'Queda' : 'Quedan'} ${hay} y también está en el carrito de ${otras.map(deQuien).join(' y ')}` : '';
}
const total = a => a.reduce((n, x) => n + num(x.price), 0);
const prendas = n => `${n} ${n === 1 ? 'prenda' : 'prendas'}`;
// Lo libre, sin contar lo que ya va en el carrito abierto.
const libre = (id, z) => free(id, z) - iguales(carro(), id, z);
const sizesOf = p => [...new Set([...TALLAS[p.cat], ...S.lots.filter(l => l.pid === p.id).map(l => l.size)])];
const sinTalla = p => sizesOf(p).every(z => z === UNICA);
const conTalla = (p, z) => esc(p.name) + (z === UNICA ? '' : ', ' + esc(z));
const quedan = n => n > 1 ? `Quedan ${n}` : n === 1 ? 'Queda 1' : 'Agotado';
const TARJETA = ['Débito', 'Crédito'];
const feeOf = pay => TARJETA.includes(pay) ? S.cfg.fee : 0;
// Las tarjetas se ven, pero quedan bloqueadas hasta que el negocio esté formalizado (Ajustes).
const pagos = (k, cur) => chips(PAY, k, cur, x => !S.cfg.formal && TARJETA.includes(x)) + (S.cfg.formal ? '' : '<p class="mut" style="margin-top:8px">Débito y crédito se activan cuando el negocio esté formalizado.</p>');
const base = () => S.cfg.mode === 'recargo' ? 'sobre el costo' : 'sobre la venta';
const plano = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const find = (q, c) => S.items.filter(p => (!c || c === 'Todo' || p.cat === c) && plano(p.name + ' ' + p.color + ' ' + p.cat).includes(plano(q)));
const hoy = () => new Date().toLocaleDateString('sv'); // año-mes-día de este celular
const since = (d, a = S.sales) => {
  const n = new Date(), t = new Date(n.getFullYear(), n.getMonth(), n.getDate() - d + 1).getTime();
  return a.filter(x => x.at >= t).sort((a, b) => b.at - a.at);
};
// Desde y hasta cuándo (sin incluirlo) va cada periodo de un informe.
function rango(k) {
  const n = new Date(), a = n.getFullYear(), m = n.getMonth(), d = n.getDate(), t = (...x) => new Date(...x).getTime(), fin = t(a, m, d + 1);
  if (k === 'Elegir fechas') {
    const [x, y] = [f.desde || hoy(), f.hasta || hoy()].sort(), h = new Date(y + 'T00:00'); // si las pusieron al revés, da lo mismo
    return [new Date(x + 'T00:00').getTime(), h.setDate(h.getDate() + 1)];
  }
  return { Hoy: [t(a, m, d), fin], '7 días': [t(a, m, d - 6), fin], 'Este mes': [t(a, m, 1), fin], 'Mes pasado': [t(a, m - 1, 1), t(a, m, 1)], '1 año': [t(a, m, d - 364), fin], Todo: [0, fin] }[k];
}
// Lo que trae el informe elegido. La pantalla, el PDF y el Excel parten de aquí.
function informe() {
  const [desde, hasta] = rango(f.rango), dia = t => new Date(t).toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric' }), fin = dia(hasta - 1);
  const de = a => a.filter(x => x.at >= desde && x.at < hasta).sort((a, b) => b.at - a.at);
  return { que: f.que, desde, hasta, costos: ver, ventas: de(S.sales), gastos: de(S.gastos),
    periodo: !desde ? `hasta el ${fin}` : dia(desde) === fin ? `del ${fin}` : `del ${dia(desde)} al ${fin}` };
}
const nombreInforme = () => f.que.length === INFORMES.length ? 'completo' : f.que.join('-');
const gastado = d => since(d, S.gastos).reduce((a, g) => a + g.monto, 0);
// Tallas que se vendieron hace poco y de las que queda una o ninguna libre. Primero las que más se venden.
function porAgotarse() {
  const n = {};
  for (const x of since(60)) { const k = n[x.pid] ??= { p: item(x.pid), z: {}, n: 0 }; k.z[x.size] = 1; k.n++; }
  return Object.values(n).map(k => ({ ...k, z: sizesOf(k.p).filter(z => k.z[z] && free(k.p.id, z) < 2) })).filter(k => k.z.length)
    .sort((a, b) => b.n - a.n);
}
const duracion = min => {
  const m = Math.max(1, Math.floor(min)), h = Math.floor(m / 60), d = Math.floor(h / 24);
  return d ? `${d} ${d === 1 ? 'día' : 'días'}` : h ? `${h} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`;
};
const hace = t => 'hace ' + duracion((Date.now() - t) / 6e4);
const cuantas = x => { const n = new Set(x.map(v => v.grupo)).size; return (n < x.length ? `${x.length} prendas en ` : '') + `${n} ${n === 1 ? 'venta' : 'ventas'}`; };
const when = t => {
  const a = new Date(t), b = new Date();
  const d = Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / DAY);
  return d === 0 ? 'hoy' : d === 1 ? 'ayer' : a.toLocaleDateString('es-CL', { day: 'numeric', month: 'short', ...(a.getFullYear() !== b.getFullYear() && { year: 'numeric' }) });
};

// ---------- Piezas de pantalla ----------
const top_ = (t, b = 'inicio') => `<div class="top"><button data-a="go" data-v="${b}" aria-label="Volver">‹</button><h1>${esc(t)}</h1></div>`;
const chips = (a, k, cur, off = () => 0, lab = x => x) => `<div class="chips">${a.map(x => `<button data-a="set" data-k="${k}" data-v="${esc(x)}" aria-pressed="${x === cur}" ${off(x) ? 'disabled' : ''}>${esc(lab(x))}</button>`).join('')}</div>`;
// Ícono de cada tipo de prenda: web/tipo-*.webp
const icono = c => `<img class="tipo" alt="" src="tipo-${plano(c).replace(/ /g, '-')}.webp?v=20261223013440">`;
const boton = (c, a, puesto) => `<button data-a="${a}" data-k="color" data-v="${esc(c)}" aria-pressed="${puesto}"><i style="background:${esc(fondo(c))}"></i>${esc(c)}</button>`;
const otroColor = () => f.otro
  ? `<div class="box"><div class="previa"><span class="th"></span><span><b></b><span class="mut" role="status"></span></span></div>
    <label for="otroNombre">Escribe el color</label><input id="otroNombre" maxlength="30" autocomplete="off" placeholder="Burdeo, verde agua, palo rosa…" value="${esc(f.otroNombre)}"><div class="chips sw" id="sugeridos"></div>
    <label>O búscalo en la paleta</label><div class="familias" role="group" aria-label="Familias de colores">${Object.entries(FAMILIAS).map(([k, l]) => `<button type="button" data-a="familia" data-v="${k}" aria-label="${k}"><i style="background:linear-gradient(135deg,${l[0][1]} 50%,${l[1][1]} 50%)"></i></button>`).join('')}</div><p class="mut" id="familia"></p><div class="tonos" id="tonos"></div>
    <details><summary>Ajustar el tono a mano</summary><div class="rueda" id="rueda" tabindex="0" role="group" aria-label="Rueda de colores. Muévete con las flechas."><i></i><b></b></div><label for="brillo">Más oscuro o más claro</label><input id="brillo" type="range" min="0" max="100"></details>
    <div id="igual"></div>${err_}${go_('addcolor', 'Agregar color')}${go_('nocolor', 'Cancelar', 'alt')}</div>`
  : '';
const paleta = (a, puesto) => `<div class="chips sw">${Object.keys(COL).map(c => boton(c, a, puesto(c))).join('')}${f.otro ? '' : '<button data-a="otro">+ Otro color</button>'}</div>${otroColor()}`;
const colores = cur => paleta('set', c => c === cur);
// Al ingresar se pueden marcar varios. f.cols guarda lo escrito de cada color, aunque se desmarque.
const marcados = () => Object.keys(f.cols).filter(c => f.cols[c].on);
const variosColores = () => paleta('color', c => !!f.cols[c]?.on);
// Las tallas se ven desde el principio: lo anotado antes de marcar un color se guarda en f.cols[''] y pasa al primero que se marque.
const nuevoColor = () => ({ on: false, qty: {}, fotos: [], op: uuid() });
function marcar(c, on) {
  const solo = !marcados().some(x => x !== c), x = f.cols[c] ??= nuevoColor(), suelto = f.cols[''] ??= nuevoColor();
  x.on = on;
  if (solo && on && Object.values(suelto.qty).some(Boolean)) { x.qty = suelto.qty; suelto.qty = {}; }
  if (solo && !on) { suelto.qty = x.qty; x.qty = {}; }
}
const cantidades = (tallas, c) => `<label>${tallas[0] === UNICA ? '¿Cuántas llegaron?' : '¿Cuántas llegaron de cada talla?'}</label><div class="q ${tallas[0] === UNICA ? 'sola' : ''}">${tallas.map(z => `<div>${z === UNICA ? '' : z}<span><button data-a="q" data-c="${esc(c)}" data-v="${z}" data-d="-1" aria-label="Quitar una${z === UNICA ? '' : ' ' + z}">−</button>${f.cols[c].qty[z] || 0}<button data-a="q" data-c="${esc(c)}" data-v="${z}" data-d="1" aria-label="Agregar una${z === UNICA ? '' : ' ' + z}">+</button></span></div>`).join('')}</div>`;
const interruptor = (a, on, nota, aviso) => `<button class="row sw-web" data-a="${a}" role="switch" aria-checked="${!!on}"><span><b>Mostrar en el catálogo web</b><span class="${aviso ? 'aviso' : 'mut'}">${esc(nota)}</span></span><i></i></button>`;
// Oferta en la ficha: un botón que abre el campo, o la oferta vigente con cómo cambiarla o quitarla.
function oferta(p) {
  if (f.ofertar) return `<div class="box"><label for="oferta" style="margin-top:0">Precio de oferta</label><input id="oferta" inputmode="numeric" placeholder="Menos de ${$$(p.price)}" value="${f.oferta ? $$(f.oferta) : ''}"><div id="calc" style="margin-top:8px"></div>${go_('ponoferta', 'Guardar oferta')}${err_}${go_('nooferta', 'Cancelar', 'alt')}</div>`;
  if (!p.oferta) return go_('ofertar', 'Poner en oferta', 'alt');
  return `<div class="box"><p><b>En oferta: ${baja(p, p.oferta)}% menos</b></p><p class="mut">Antes ${$$(p.price)}, ahora ${$$(p.oferta)}</p><div class="two">${go_('ofertar', 'Cambiar', 'alt')}${go_('sinoferta', 'Quitar oferta', 'alt')}</div></div>`;
}
const normal = p => p.oferta ? `<p class="mut" style="margin-top:6px">Este es el precio normal. Está en oferta a ${$$(p.oferta)}.</p>` : '';
const bajoOferta = (p, n) => p?.oferta && n <= p.oferta && `Está en oferta a ${$$(p.oferta)}: el precio normal tiene que ser mayor. Si no, quita la oferta primero.`;
const baja = (p, o) => Math.round((1 - o / p.price) * 100);
// Al ingresar: lo que ya existía parte como estaba; en lo nuevo, los colores sin foto no salen en el catálogo.
const sinFoto = () => marcados().filter(c => !f.cols[c].fotos.length);
function webIngreso(old) {
  f.web ??= !!old?.web;
  const faltan = old ? [] : sinFoto(), varios = marcados().length > 1;
  if (old && !old.fotos.length) return interruptor('webing', f.web, 'Primero agrégale una foto, en Buscar prenda');
  if (!f.web) return interruptor('webing', false, 'Las clientas no la ven');
  if (!faltan.length) return interruptor('webing', true, 'Las clientas la verán al guardar');
  return interruptor('webing', true, varios ? `Sin foto no sale. Falta en: ${faltan.join(', ')}` : 'Falta la foto: sin foto no sale', true);
}
const fig = p => p.fotos[0]
  ? `<img class="th" alt="" loading="lazy" src="${esc(db.urlFoto(p.fotos[0]))}">`
  : `<span class="th" style="flex:none;background:${tinte(p.color)}"><svg viewBox="0 0 80 104" aria-hidden="true">${shape(p.cat, COL[p.color] || '#999')}</svg></span>`;
// Con oferta: el precio normal tachado y debajo el de oferta.
const precio = p => p.oferta ? `<s><span class="solo-voz">Antes </span>${$$(p.price)}</s><span class="solo-voz">Oferta </span>${$$(p.oferta)}` : $$(p.price);
const prow = (p, a) => `<button class="row" data-a="${a}" data-v="${p.id}">${fig(p)}<span><b>${esc(p.name)}</b><span class="mut">${esc(p.color)} · ${sinTalla(p) ? quedan(free(p.id)) : sizesOf(p).filter(z => free(p.id, z) > 0).map(z => esc(z) + ' (' + free(p.id, z) + ')').join(', ') || 'Agotado'}${p.web ? ' · En el catálogo' : ''}</span></span><strong>${precio(p)}</strong></button>`;
const srow = x => {
  const p = item(x.pid);
  return `<button class="row" data-a="venta" data-v="${x.id}">${fig(p)}<span><b>${conTalla(p, x.size)}</b><span class="mut">${Date.now() - x.at < DAY ? hace(x.at) : when(x.at)} · ${esc(x.pay)}</span>${ver ? `<span class="mut">${parts(x).win < 0 ? 'perdiste' : 'ganaste'} ${$$(Math.abs(parts(x).win))}</span>` : ''}</span><strong>${$$(x.price)}</strong></button>`;
};
const arow = ({ p, z, n }) => `<button class="row" data-a="open" data-v="${p.id}">${fig(p)}<span><b>${esc(p.name)}</b><span class="mut">${esc(p.color)} · ${n} ${n === 1 ? 'vendida' : 'vendidas'} en 60 días</span><span class="aviso">${z.map(z => `${z === UNICA ? '' : esc(z) + ': '}${free(p.id, z) > 0 ? 'queda 1' : have(p.id, z) ? 'reservada' : 'agotada'}`).join(' · ')}</span></span></button>`;
const rrow = r => {
  const p = item(r.pid), tarde = r.vence && r.vence < hoy();
  return `<div class="row reserva">${fig(p)}<span><b>${conTalla(p, r.size)}</b><span class="mut">${esc(r.who)} · ${when(r.at)}</span>${r.fono ? `<span class="mut"><a href="tel:${esc(r.fono.replace(/[^\d+]/g, ''))}">${esc(r.fono)}</a></span>` : ''}${r.abono ? `<span class="mut">Abonó ${$$(r.abono)}, debe ${$$(Math.max(0, vale(p) - r.abono))}</span>` : ''}${r.vence ? `<span class="${tarde ? 'aviso' : 'mut'}">${tarde ? 'Se venció el' : 'Guardar hasta el'} ${new Date(r.vence + 'T00:00').toLocaleDateString('es-CL', { day: 'numeric', month: 'long' })}</span>` : ''}</span><button data-a="resell" data-v="${r.id}">Vender</button><button data-a="unres" data-v="${r.id}">Soltar</button></div>`;
};
const verDesc = () => { const d = num(f.desc); return !d ? '' : f.dtipo === 'En %' ? d + '%' : $$(d); };
const quienes = () => C.lista.length > 1 || carro().items.length ? `<div class="chips quien">${C.lista.map(c => `<button data-a="abrir" data-v="${c.id}" aria-pressed="${c.id === C.activo}">${esc(deQuien(c))} (${c.items.length})</button>`).join('')}<button data-a="otraClienta">+ Otra clienta</button></div>` : '';
// Ganancias y costos parten ocultos, porque la clienta puede estar mirando el teléfono.
const tapado = x => ver ? x : '<span aria-label="oculto">•••••</span>';
const ojo = () => `<button class="ojo" data-a="ojo" aria-label="${ver ? 'Ocultar' : 'Mostrar'} ganancias y costos">${ic(ver ? 'ojo' : 'ojoNo')}</button>`;
const go_ = (a, txt, alt = '') => `<button class="go ${alt}" data-a="${a}">${txt}</button>`;
const err_ = '<p class="err" id="err" role="alert"></p>';
const ln = (a, b, c = '') => `<div class="l ${c}"><span>${a}</span><b>${b}</b></div>`;
// o: donde se guardan las fotos elegidas (la prenda que se edita o uno de los colores que llegaron).
// Cada foto es { ruta } si ya está subida, o { blob, preview } si falta subirla.
const campoFotos = (o, c = '') => `<label for="photo${esc(c)}">Fotos (opcional, hasta ${MAX_FOTOS})</label>${o.fotos.length ? `<div class="fotos">${o.fotos.map((x, i) => `<div><img alt="Foto ${i + 1}" src="${esc(x.preview || db.urlFoto(x.ruta))}">${i ? `<button data-a="principal" data-c="${esc(c)}" data-i="${i}">Dejar principal</button>` : '<b>Principal</b>'}<button data-a="quitar" data-c="${esc(c)}" data-i="${i}">Quitar</button></div>`).join('')}</div>` : ''}${o.fotos.length < MAX_FOTOS ? `<input id="photo${esc(c)}" data-c="${esc(c)}" type="file" accept="image/*" multiple><p class="mut" style="margin-top:6px">${o.fotos.length ? 'Puedes agregar otra, como la espalda o un detalle.' : 'Parte por el frente: la primera es la que se ve en la lista.'}</p>` : ''}`;

function desglose(x) {
  const r = parts(x), pc = real(S.cfg, r.win, r.cost, x.price - r.iva), neg = r.win < 0;
  let h = ln(x.formal && x.doc === 'factura' ? 'Costo sin IVA' : 'Te costó', $$(r.cost));
  if (r.fee) h += ln(`Comisión máquina (${String(x.fee).replace('.', ',')}%)`, $$(r.fee));
  if (r.iva) h += ln('IVA (19%)', $$(r.iva));
  h += ln(`${neg ? 'Pierdes' : 'Ganas'} ${Math.abs(pc)}%`, $$(Math.abs(r.win)), 't ' + (neg ? 'neg' : '')) + `<p class="mut">Porcentaje ${base()}</p>`;
  if (!x.formal) {
    const q = parts({ ...x, formal: true }), z = real(S.cfg, q.win, q.cost, x.price - q.iva);
    h += `<p class="mut" style="margin-top:10px;border-top:1px solid var(--line);padding-top:10px">Ya formalizados, a este mismo precio: IVA ${$$(q.iva)} y ${q.win < 0 ? 'perderían' : 'ganarían'} ${$$(Math.abs(q.win))} (${Math.abs(z)}%).</p>`;
  }
  return h;
}

// Destellos sobre las estrellas que ya trae el logo: posición y tamaño en % del círculo.
const DESTELLOS = [[50, 21, 26], [79, 21, 34], [22, 16, 24], [87, 49, 20], [71, 81, 28], [28, 82, 18]];
// Íconos para filtrar por tipo, bajo el buscador de Vender y de Buscar prenda
const filtros = () => `<div class="filtro" role="group" aria-label="Tipo de prenda">${CATS.map(c => `<button data-a="filtro" data-v="${c}" aria-pressed="${c === f.fc}">${icono(c)}${c}</button>`).join('')}</div>`;
const logo = () => `<h1 class="logo ${anima}" data-a="brillar"><img src="logo.webp?v=20261223013440" alt="Tiendita Sweetglam" width="132" height="132"><i></i>${DESTELLOS.map(([x, y, t], i) => `<svg viewBox="-10 -10 20 20" aria-hidden="true" style="left:${x}%;top:${y}%;width:${t}%;animation-delay:${.7 + i * .28}s"><path d="M0-10C.4-1.6 1.6-.4 10 0 1.6.4.4 1.6 0 10-.4 1.6-1.6.4-10 0-1.6-.4-.4-1.6 0-10Z"/></svg>`).join('')}</h1>`;

// ---------- Pantallas ----------
// Resumen y detalle de lo marcado en Informes. Va aparte para refrescarlo sin cerrar el calendario.
function resultado() {
  const { ventas, gastos, periodo } = informe(), s = k => ventas.reduce((a, v) => a + parts(v)[k], 0), ga = gastos.reduce((a, g) => a + g.monto, 0);
  const sumas = (nombres, a, k, monto) => nombres.map(n => [n, a.filter(x => x[k] === n).reduce((t, x) => t + x[monto], 0)]).filter(x => x[1]).map(x => ln(x[0], $$(x[1]))).join('');
  const stock = S.items.filter(p => have(p.id)).sort((a, b) => a.name.localeCompare(b.name, 'es') || a.color.localeCompare(b.color, 'es')), costo = (id = null) => S.lots.reduce((a, l) => a + (!id || l.pid === id ? l.left * l.cost : 0), 0);
  const partes = {
    Ventas: () => [ln(cuantas(ventas), $$(total(ventas)), 'total') + sumas(PAY, ventas, 'pay', 'price')
      + (ver ? `<hr>${ln('Te costó', $$(-s('cost')))}${s('iva') ? ln('IVA de la venta', $$(-s('iva'))) : ''}${s('fee') ? ln('Comisión de la máquina', $$(-s('fee'))) : ''}${ga ? ln('Gastos del negocio', $$(-ga)) : ''}${ln('Ganancia', $$(s('win') - ga), 'total')}` : ''),
    ventas.map(srow), 'No hay ventas en este periodo.'],
    Gastos: () => [ln(`${gastos.length} ${gastos.length === 1 ? 'gasto' : 'gastos'}`, $$(ga), 'total') + sumas([...new Set(gastos.map(g => g.tipo))], gastos, 'tipo', 'monto'),
      gastos.map(g => `<div class="row"><span><b>${esc(g.detalle || g.tipo)}</b><span class="mut">${when(g.at)}${g.detalle ? ' · ' + esc(g.tipo) : ''}</span></span><strong>${$$(g.monto)}</strong></div>`), 'No hay gastos en este periodo.'],
    Stock: () => [ln(prendas(stock.reduce((a, p) => a + have(p.id), 0)), '', 'total') + ln('Si se vende todo a su precio', $$(stock.reduce((a, p) => a + have(p.id) * vale(p), 0))) + (S.res.length ? ln('Reservadas', S.res.length) : '') + (ver ? ln('Lo que costó', $$(costo())) : ''),
      stock.map(p => `<div class="row">${fig(p)}<span><b>${esc(p.name)}</b><span class="mut">${esc(p.color)} · ${sinTalla(p) ? quedan(have(p.id)) : sizesOf(p).filter(z => have(p.id, z)).map(z => `${esc(z)} (${have(p.id, z)})`).join(', ')}</span>${ver ? `<span class="mut">costó ${$$(costo(p.id))}</span>` : ''}</span><strong>${$$(vale(p))}</strong></div>`), 'No hay prendas en stock.'],
  }, elegidas = f.que.map(q => [q, ...partes[q]()]), hay = elegidas.some(x => x[2].length), fechas = f.que.some(q => q !== 'Stock'), secretos = f.que.some(q => q !== 'Gastos'), costos = f.que.includes('Ventas') ? ['costos y ganancias', 'costos ni ganancias'] : ['los costos', 'los costos'];
  return `<h2>Resumen ${secretos ? ojo() : ''}</h2><p class="mut">${fechas ? periodo[0].toUpperCase() + periodo.slice(1) + '.' : ''}${f.que.includes('Stock') ? ' El stock es lo que hay hoy.' : ''}</p>
    ${elegidas.map(([q, resumen, filas, nada]) => `<div class="box" data-parte="${q}"><p class="mut">${q}</p>${filas.length ? resumen : `<p>${nada}</p>`}</div>`).join('')}
    ${hay ? `${go_('pdf', 'Descargar en PDF')}${go_('excel', 'Descargar en Excel', 'alt')}${secretos ? `<p class="mut" id="trae" style="margin-top:8px">${ver ? `El archivo sale con ${costos[0]}. Para sacarlos, cierra el ojito.` : `El archivo sale sin ${costos[1]}. Para incluirlos, toca el ojito.`}</p>` : ''}` : ''}
    ${elegidas.filter(x => x[2].length).map(([q, , filas]) => `<h2>${q}</h2>${filas.slice(0, f.enteras?.includes(q) ? filas.length : 10).join('')}${filas.length > 10 && !f.enteras?.includes(q) ? `<button class="go alt" data-a="entera" data-v="${q}">Ver los ${filas.length}</button>` : ''}`).join('')}`;
}

const V = {
  inicio() {
    const w = since(30).reduce((a, x) => a + parts(x).win, 0) - gastado(30), pa = porAgotarse(), n = S.items.reduce((a, p) => a + have(p.id), 0);
    return `<div class="hero"><div class="r"><button data-a="go" data-v="ajustes">Ajustes</button>${logo()}<button data-a="salir">Salir</button></div><div class="cristal"><b>${tapado($$(w))} ${ojo()}</b><p>de ganancia en 30 días · ${n} ${n === 1 ? 'prenda' : 'prendas'} en stock</p></div></div>
    ${f.salir ? `<div class="box" id="salir"><p><b>¿Cerrar la sesión de ${esc(S.yo.nombre)}?</b></p><p class="mut">Para volver a entrar vas a necesitar el correo y la clave.</p>${go_('nosalir', 'No, seguir aquí', 'alt')}${go_('logout', 'Sí, cerrar sesión')}</div>` : ''}
    <div class="big">${[['vender', 'Vender'], ['ingresar', 'Ingresar mercadería'], ['stock', 'Buscar prenda'], ['ganancias', 'Historial de ventas']].map(([v, t]) => `<button${v === 'vender' ? ' class="p"' : ''} data-a="go" data-v="${v}"><img alt="" width="96" height="96" src="inicio-${v}.webp?v=20261223013440">${t}</button>`).join('')}</div>
    ${S.res.length ? `<h2>Reservadas</h2>${S.res.map(rrow).join('')}` : ''}
    ${pa.length ? `<h2>Por agotarse</h2>${pa.slice(0, 3).map(arow).join('')}${pa.length > 3 ? go_('agotarse', `Ver las ${pa.length}`, 'alt') : ''}` : ''}
    <h2>Últimas ventas</h2>${S.sales.slice(0, 4).map(srow).join('') || '<p class="mut">Todavía no hay ventas.</p>'}`;
  },
  agotarse() { return top_('Por agotarse') + `<p class="mut">Lo que vendiste en los últimos 60 días y ya casi no queda: una o ninguna.</p>${porAgotarse().map(arow).join('') || '<p class="mut">Nada por ahora.</p>'}`; },
  gastos() {
    f.tipo ??= GASTOS[0]; f.fecha ??= hoy(); f.op ??= uuid();
    return top_('Gastos', 'ganancias') + `<label style="margin-top:0">¿En qué gastaste?</label>${chips(GASTOS, 'tipo', f.tipo)}
    <label for="monto">¿Cuánto?</label><input id="monto" inputmode="numeric" placeholder="$0" value="${f.monto ? $$(f.monto) : ''}">
    <label for="detalle">Detalle (opcional)</label><input id="detalle" maxlength="80" placeholder="Bolsas para diciembre" value="${esc(f.detalle)}">
    <label for="fecha">Fecha</label><input id="fecha" type="date" max="${hoy()}" value="${esc(f.fecha)}">
    ${go_('addgasto', 'Guardar gasto')}${err_}<p class="mut" style="margin-top:8px">No anotes aquí la compra de ropa. Esa ya se descuenta sola con el costo de cada prenda.</p>
    <h2>Gastos anotados</h2>${since(36500, S.gastos).map(g => `<div class="row"><span><b>${esc(g.detalle || g.tipo)}</b><span class="mut">${when(g.at)}${g.detalle ? ' · ' + esc(g.tipo) : ''}</span></span><strong>${$$(g.monto)}</strong><button data-a="delgasto" data-v="${g.id}">Borrar</button></div>`).join('') || '<p class="mut">Todavía no hay gastos.</p>'}`;
  },
  vender() {
    const p = f.pid && item(f.pid), mio = carro();
    if (!p) return top_('Vender') + quienes() + `<input id="q" type="search" placeholder="Escribe: vestido rojo" aria-label="Buscar prenda" value="${esc(f.q)}">${filtros()}<div id="list"></div>`;
    if (sinTalla(p) && !f.rid) f.size = libre(p.id) > 0 ? UNICA : null; // no hay nada que elegir
    return top_('Vender', 'vender') + `<div class="row">${fig(p)}<span><b>${esc(p.name)}</b><span class="mut">${esc(p.color)} · ${p.oferta === f.base ? `oferta ${$$(f.base)}, antes ${$$(p.price)}` : $$(f.base)}</span></span><button data-a="clear">Cambiar</button></div>
    ${sinTalla(p) ? '' : `<label>Talla</label>${chips(sizesOf(p), 'size', f.size, z => f.rid ? z !== f.size : libre(p.id, z) < 1)}`}
    <label for="desc">Descuento (opcional)</label>${chips(['En pesos', 'En %'], 'dtipo', f.dtipo)}<input id="desc" inputmode="numeric" placeholder="${f.dtipo === 'En %' ? '10%' : '$0'}" style="margin-top:8px" value="${verDesc()}"><div id="calc"></div>${err_}
    ${go_('alcarro', ic('cart') + (C.lista.length > 1 ? `Agregar al carrito de ${esc(deQuien(mio))}` : 'Agregar al carrito'), 'alt')}
    <h2>O vender solo esta</h2><label style="margin-top:0">¿Cómo paga?</label>${pagos('pay', f.pay)}${go_('sell', 'Vender ahora')}`;
  },
  carrito() {
    const c = carro();
    return top_('Carrito', 'vender') + quienes() + `<label for="clienta">Nombre de la clienta (opcional)</label><input id="clienta" maxlength="40" placeholder="${esc('Clienta ' + c.n)}" value="${esc(c.nombre)}">
    ${c.items.map((x, i) => { const p = item(x.pid), mal = !x.rid && choque(x.pid, x.size); return `<div class="row">${fig(p)}<span><b>${conTalla(p, x.size)}</b><span class="mut">${esc(p.color)} · ${$$(num(x.price))}${x.base > x.price ? ` (descuento ${$$(x.base - x.price)})` : ''}</span>${mal ? `<span class="aviso">${esc(mal)}</span>` : ''}</span><button data-a="sacar" data-i="${i}">Quitar</button></div>`; }).join('') || '<p class="mut" style="padding:20px 0">Este carrito está vacío.</p>'}
    ${go_('masprendas', c.items.length ? 'Agregar otra prenda' : 'Buscar prendas', 'alt')}
    ${c.items.length ? `<label>¿Cómo paga?</label>${pagos('cpay', c.pay)}<div id="calc"></div>${err_}${go_('venderCarro', c.items.length === 1 ? 'Vender' : `Vender las ${c.items.length} prendas`)}` : ''}
    ${c.items.length || C.lista.length > 1 ? go_('botarCarro', 'Borrar este carrito', 'alt del') : ''}`;
  },
  venta() {
    const x = S.sales.find(x => x.id === f.vid), p = item(x.pid), h = (Date.now() - x.at) / 36e5, otras = S.sales.filter(y => y.grupo === x.grupo && y.id !== x.id);
    return top_('Venta', 'ganancias') + `<div class="row">${fig(p)}<span><b>${conTalla(p, x.size)}</b><span class="mut">${esc(p.color)} · ${esc(x.pay)}</span></span><strong>${$$(x.price)}</strong></div>
    <div class="box"><p><b>Se vendió ${hace(x.at)}</b></p><p class="mut">${new Date(x.at).toLocaleString('es-CL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}${x.cambio ? ' · ya tuvo un cambio' : ''}</p>
    <p style="margin-top:8px;font-weight:600;color:var(${h < PLAZO ? '--ok' : '--bad'})">${h < PLAZO ? `Le quedan ${duracion((PLAZO - h) * 60)} para cambiarla.` : `Ya pasaron las ${PLAZO} horas para cambios. Puedes hacer el cambio igual, si lo decides.`}</p></div>
    ${go_('cambio', sinTalla(p) ? 'Cambiar por otra prenda' : 'Cambiar por otra talla o prenda')}
    ${f.dev ? `<div class="box" id="dev"><p><b>¿Devolver esta prenda?</b></p><p class="mut">Vuelve al stock y la venta se descuenta. Tienes que devolverle ${$$(x.price)} a la clienta.</p>${go_('nodev', 'No', 'alt')}${go_('ret', 'Sí, devolver')}</div>` : go_('dev', 'Devolver', 'alt')}${err_}
    ${otras.length ? `<h2>En la misma venta</h2>${otras.map(srow).join('')}` : ''}`;
  },
  cambiar() {
    const x = S.sales.find(x => x.id === f.vid), v = item(x.pid), p = item(f.pid);
    const trae = `<h2 style="margin-top:0">Devuelve</h2><div class="row">${fig(v)}<span><b>${conTalla(v, x.size)}</b><span class="mut">${esc(v.color)} · pagó ${$$(x.price)}</span></span></div>`;
    if (f.buscar) return top_('Cambio', 'ganancias') + trae + `<h2>¿Qué se lleva?</h2><input id="q" type="search" placeholder="Escribe: vestido rojo" aria-label="Buscar prenda" value="${esc(f.q)}"><div id="list"></div>`;
    return top_('Cambio', 'ganancias') + trae + `<h2>Se lleva</h2><div class="row">${fig(p)}<span><b>${esc(p.name)}</b><span class="mut">${esc(p.color)}</span></span><button data-a="otraprenda">Otra prenda</button></div>
    ${sinTalla(p) ? '' : `<label>Talla</label>${chips(sizesOf(p), 'size', f.size, z => free(p.id, z) < 1 || (p.id === x.pid && z === x.size))}`}
    <label for="price">Precio</label><input id="price" inputmode="numeric" value="${$$(num(f.price))}"><div id="calc"></div>${go_('cambiarok', 'Guardar cambio')}${err_}`;
  },
  ingresar() {
    const old = f.pid && item(f.pid);
    if (!old && !f.cat) return top_('Ingresar mercadería') + `<p class="elige">¿Qué vas a ingresar?</p><div class="tipos">${CATS.map(c => `<button data-a="tipo" data-v="${c}" aria-pressed="${c === f.antes}">${icono(c)}${c}</button>`).join('')}</div>`;
    f.doc ??= 'boleta'; f.cols ??= old ? { [old.color]: { on: true, qty: {}, fotos: [], op: uuid() } } : {};
    const cat = old ? old.cat : f.cat, cols = marcados(), tallas = TALLAS[cat];
    if (!old) f.cols[''] ??= nuevoColor();
    return top_('Ingresar mercadería') + `<div class="puesto">${icono(cat)}<span><span class="mut">Estás ingresando</span><b>${cat}</b></span>${old ? '' : '<button data-a="tipos">Cambiar</button>'}</div>` + (old
      ? `<div class="row">${fig(old)}<span><b>${esc(old.name)}</b><span class="mut">Se suma al stock que ya existe</span></span><button data-a="clear">Es otra</button></div>`
      : `<label for="name">Nombre</label><input id="name" maxlength="120" placeholder="${EJEMPLO[cat] || 'Vestido largo satín'}" value="${esc(f.name)}"><label>¿En qué colores llegó?</label>${variosColores()}<p class="mut" style="margin-top:8px">Marca todos los que llegaron. Si la prenda mezcla varios colores, usa Estampado.</p>`) +
    (old ? cantidades(tallas, old.color)
      : (cols.length ? '' : `<div class="col">${cantidades(tallas, '')}<p class="mut" style="margin-top:10px">Falta marcar el color, arriba. Lo que anotes aquí queda en el color que elijas.</p></div>`) + cols.map(c => `<div class="col"><h2><i style="background:${esc(fondo(c))}"></i>${esc(c)}</h2>${cantidades(tallas, c)}${campoFotos(f.cols[c], c)}</div>`).join('')) +
    `    <label for="cost">¿Cuánto te costó cada una?</label><input id="cost" inputmode="numeric" placeholder="$10.000" value="${f.cost ? $$(num(f.cost)) : ''}">
    <label>¿Qué documento te dieron?</label>${chips(['boleta', 'factura', 'ninguno'], 'doc', f.doc, () => 0, x => x[0].toUpperCase() + x.slice(1))}
    <div class="two"><div><label for="pc">% de ganancia</label><input id="pc" inputmode="decimal"></div><div><label for="newp">Precio de venta</label><input id="newp" inputmode="numeric" value="${f.newp ? $$(num(f.newp)) : ''}"></div></div><p class="mut" style="margin-top:6px">Cambia cualquiera de los dos y el otro se calcula solo.${TERMINA[S.cfg.round].nota}</p>${old ? normal(old) : ''}<div id="calc"></div>${webIngreso(old)}${go_('add', 'Guardar en stock')}${err_}`;
  },
  stock() {
    return top_('Buscar prenda') + `<input id="q" type="search" placeholder="Nombre, color o tipo" aria-label="Buscar prenda" value="${esc(f.q)}">${filtros()}<div id="list"></div>`;
  },
  prenda() {
    const p = item(f.pid), v = S.lots.filter(l => l.pid === p.id), sin = sinTalla(p);
    if (sin) f.size = free(p.id) > 0 ? UNICA : null;
    return top_(p.name, 'stock') + `<div class="row">${fig(p)}<span><b>${esc(p.color)}</b><span class="mut">${esc(p.cat)}</span></span><strong>${precio(p)}</strong></div>
    ${oferta(p)}
    ${p.fotos.length ? `<div class="galeria">${p.fotos.map((x, i) => `<img alt="Foto ${i + 1} de ${p.fotos.length}" src="${esc(db.urlFoto(x))}">`).join('')}</div>` : ''}
    ${sin ? `<p class="cuantas">${quedan(free(p.id))}</p>` : `<label>Elige una talla</label>${chips(sizesOf(p), 'size', f.size, z => free(p.id, z) < 1, z => z + ' · ' + free(p.id, z))}`}
    ${go_('psell', 'Vender')}<label for="who">Reservar a nombre de</label><input id="who" maxlength="80" placeholder="Nombre de la clienta" value="${esc(f.who)}">${f.mas ? `<label for="abono">¿Dejó un abono? (opcional)</label><input id="abono" inputmode="numeric" placeholder="$0" value="${f.abono ? $$(f.abono) : ''}"><label for="fono">Teléfono (opcional)</label><input id="fono" type="tel" maxlength="20" placeholder="9 1234 5678" value="${esc(f.fono)}"><label for="vence">Guardar hasta el (opcional)</label><input id="vence" type="date" min="${hoy()}" value="${esc(f.vence)}">` : `<button class="mas" data-a="mas">+ Abono, teléfono o plazo</button>`}${go_('res', 'Reservar', 'alt')}${f.ofertar ? '' : err_}
    ${interruptor('web', p.web, !p.fotos.length ? 'Primero agrégale una foto' : !p.web ? 'Las clientas no la ven' : free(p.id) > 0 ? 'Las clientas la ven' : 'Agotada: vuelve a salir cuando llegue más')}
    ${go_('more', 'Llegaron más de esta', 'alt')}${go_('edit', 'Editar precio, nombre o fotos', 'alt')}
    <h2>Compras ${ojo()}</h2>${v.map(l => `<div class="row"><span><b>${l.size === UNICA ? quedan(l.left) : l.left ? `${l.left} en talla ${esc(l.size)}` : `Talla ${esc(l.size)}, agotada`}</b><span class="mut">${when(l.at)} · ${l.doc === 'ninguno' ? 'sin documento' : 'con ' + l.doc}${ver ? ` · costó ${$$(l.cost)}` : ''}</span></span><button data-a="fix" data-v="${l.id}">Corregir</button></div>`).join('')}
    ${f.del ? `<div class="box"><p><b>¿Eliminar ${esc(p.name)}, ${esc(p.color.toLowerCase())}?</b></p><p class="mut">Se borra con todo su stock y sus fotos. No se puede deshacer.</p>${go_('nodel', 'No, dejarla', 'alt')}${go_('delok', 'Sí, eliminar', 'del')}</div>` : go_('del', 'Eliminar prenda', 'alt del')}`;
  },
  editar() {
    const p = item(f.pid);
    f.name ??= p.name; f.color ??= p.color; f.edit ??= p.price; f.fotos ??= p.fotos.map(ruta => ({ ruta }));
    return top_('Editar prenda', 'stock') + `<label for="edit" style="margin-top:0">Precio de venta</label><input id="edit" inputmode="numeric" value="${$$(num(f.edit))}">${normal(p)}<label for="name">Nombre</label><input id="name" maxlength="120" value="${esc(f.name)}"><label>Color</label>${colores(f.color)}${campoFotos(f)}${go_('saveitem', 'Guardar cambios')}${err_}`;
  },
  corregir() {
    const l = S.lots.find(l => l.id === f.lot), p = item(l.pid);
    f.left ??= l.left; f.cost ??= l.cost;
    return top_('Corregir compra', 'stock') + `<div class="row">${fig(p)}<span><b>${esc(p.name)}</b><span class="mut">${l.size === UNICA ? 'Llegó' : `Talla ${esc(l.size)} · llegó`} ${when(l.at)}</span></span></div>
    <label for="left">¿Cuántas quedan de verdad?</label><input id="left" inputmode="numeric" value="${esc(f.left)}">
    <label for="cost">¿Cuánto costó cada una?</label><input id="cost" inputmode="numeric" value="${$$(num(f.cost))}">
    <p class="mut" style="margin-top:12px">Úsalo si el conteo no cuadra, una prenda se dañó o el costo quedó mal escrito. No cuenta como venta, y las ventas ya hechas no cambian.</p>${go_('savelot', 'Guardar corrección')}${err_}`;
  },
  ganancias() {
    const x = since(per), ga = gastado(per), s = k => x.reduce((a, v) => a + (k === 'price' ? v.price : parts(v)[k]), 0);
    const m = PAY.map(p => [p, x.filter(v => v.pay === p).reduce((a, v) => a + v.price, 0)]).filter(v => v[1]), mx = Math.max(1, ...m.map(v => v[1]));
    const inv = S.lots.reduce((a, l) => a + l.left * l.cost, 0), lim = Date.now() - 60 * DAY;
    const old = S.items.filter(p => have(p.id) && !S.sales.some(v => v.pid === p.id && v.at > lim) && Math.min(...S.lots.filter(l => l.pid === p.id && l.left).map(l => l.at)) < lim);
    return top_('Historial de ventas') + chips([1, 7, 30, 365], 'per', per, () => 0, d => d === 1 ? 'Hoy' : d === 365 ? '1 año' : d + ' días') + `<div class="box">${ln(cuantas(x), $$(s('price')), 'total')}</div>${go_('informes', ic('doc') + 'Informes', 'alt')}
    ${x.slice(0, f.todas ? x.length : 10).map(srow).join('') || '<p class="mut" style="padding:20px 0">No hay ventas en este periodo.</p>'}${x.length > 10 && !f.todas ? go_('todas', `Ver las ${prendas(x.length)}`, 'alt') : ''}
    <h2>Ganancia ${ojo()}</h2><div><div class="fig" ${ver && s('win') < ga ? 'style="color:var(--bad)"' : ''}>${tapado($$(s('win') - ga))}</div><p class="mut">${ver && x.length ? `${real(S.cfg, s('win') - ga, s('cost'), s('price') - s('iva'))}% ${base()}` : ''}</p></div>
    ${ver ? `<div class="box">${ln('Vendiste', $$(s('price')))}${ln('Te costó', $$(-s('cost')))}${s('iva') ? ln('IVA de la venta', $$(-s('iva'))) : ''}${s('fee') ? ln('Comisión de la máquina', $$(-s('fee'))) : ''}${ga ? ln('Gastos del negocio', $$(-ga)) : ''}</div>` : ''}${go_('gastos', 'Anotar o ver gastos', 'alt')}
    ${m.length ? `<h2>Cómo te pagaron</h2>${m.map(v => `<div class="bar"><div><span>${v[0]}</span><b>${$$(v[1])}</b></div><i style="width:${v[1] / mx * 100}%"></i></div>`).join('')}` : ''}
    <h2>Plata en ropa: ${tapado($$(inv))}</h2><p class="mut">Lo que costaron las prendas que siguen en stock.</p>
    ${old.length ? `<h2>Más de 60 días sin venderse</h2>${old.map(p => prow(p, 'open')).join('')}` : ''}`;
  },
  informes() {
    f.que ??= ['Ventas']; f.rango ??= 'Este mes'; f.desde ??= hoy().slice(0, 8) + '01'; f.hasta ??= hoy();
    return top_('Informes', 'ganancias') + `<label style="margin-top:0">¿Qué quieres ver? Puedes marcar varias</label><div class="chips">${INFORMES.map(q => `<button data-a="que" data-v="${q}" aria-pressed="${f.que.includes(q)}">${q}</button>`).join('')}</div>
    ${f.que.some(q => q !== 'Stock') ? `<label>¿De cuándo?</label>${chips(RANGOS, 'rango', f.rango)}${f.rango === 'Elegir fechas' ? `<div class="fechas"><div><label for="desde">Desde</label><input id="desde" type="date" max="${hoy()}" value="${f.desde}"></div><div><label for="hasta">Hasta</label><input id="hasta" type="date" max="${hoy()}" value="${f.hasta}"></div></div>` : ''}` : ''}
    <div id="resultado">${resultado()}</div>`;
  },
  ajustes() {
    const c = f.cfg ??= structuredClone(S.cfg);
    return top_('Ajustes') + `<h2 style="margin-top:0">Porcentaje de ganancia</h2>
    <label>El porcentaje es</label>${chips(['recargo', 'margen'], 'mode', c.mode, () => 0, x => x === 'recargo' ? 'Sobre el costo' : 'Sobre la venta')}
    ${CATS.map((k, i) => `<label for="pct${i}">${k} (%)</label><input id="pct${i}" data-cat="${k}" inputmode="numeric" value="${c.pct[k]}">`).join('')}<div id="calc"></div>
    <label>¿Cómo terminan los precios?</label>${chips(Object.keys(TERMINA), 'round', c.round, () => 0, x => TERMINA[x].txt)}<p class="mut" style="margin-top:8px">Precio cerrado es en miles exactos, como $17.000.</p>
    <label for="fee">Comisión de la máquina (%)</label><input id="fee" inputmode="decimal" value="${String(c.fee).replace('.', ',')}"><p class="mut">Pon la que cobre su máquina. Con 0 no se descuenta nada.</p>
    <label>¿El negocio ya está formalizado?</label>${chips(['Todavía no', 'Sí, con IVA'], 'formal', c.formal ? 'Sí, con IVA' : 'Todavía no')}<p class="mut" style="margin-top:8px">Con IVA, los precios nuevos y las próximas ventas descuentan el 19%. Lo ya vendido no cambia. También se activan débito y crédito al vender.</p>
    ${go_('savecfg', 'Guardar ajustes')}${err_}
    <h2>Respaldo</h2><p class="mut">Es una copia para recuperar los datos si algo falla, no para leerla. Las fotos no van incluidas.</p>${go_('backup', 'Descargar respaldo', 'alt')}
    <h2>Tu cuenta</h2><p class="mut">${esc(S.yo.nombre)} · administración</p>${go_('logout', 'Cerrar sesión', 'alt')}<p class="mut" style="margin-top:24px;text-align:center">Versión ${NUMERO}</p>`;
  },
};
const NAV = [['inicio', 'Inicio', 'home'], ['vender', 'Vender', 'sell'], ['ingresar', 'Ingresar', 'in'], ['stock', 'Buscar', 'find'], ['ganancias', 'Historial', 'win']];
const DE = { prenda: 'stock', editar: 'stock', corregir: 'stock', venta: 'ganancias', cambiar: 'ganancias', gastos: 'ganancias', informes: 'ganancias', carrito: 'vender', agotarse: 'inicio' }; // a qué sección pertenece cada pantalla interna
const INTERNAS = Object.keys(DE); // no se abren por enlace

function mensaje(html) { $('#nav').hidden = true; $('#app').innerHTML = `<div class="login"><img src="icon-192.png" alt="">${html}</div>`; }
const pantallaLogin = () => mensaje(`<h1>Sweetglam Stock</h1><form id="login"><label for="mail">Correo</label><input id="mail" type="email" autocomplete="username" required><label for="pass">Clave</label><input id="pass" type="password" autocomplete="current-password" required><button class="go">Entrar</button>${err_}</form>`);

// ---------- Dibujar ----------
function calc() {
  const c = $('#calc');
  if (!c) return;
  // Al vender no se muestra costo ni ganancia: la clienta puede estar mirando el teléfono.
  if (view === 'vender' && f.pid) {
    const d = num(f.desc);
    f.price = Math.max(0, f.base - (f.dtipo === 'En %' ? Math.round(f.base * Math.min(d, 100) / 1000) * 10 : d));
    c.innerHTML = `<div class="box">${d ? ln('Precio', $$(f.base)) + ln('Descuento', $$(f.price - f.base)) : ''}${ln('Total', $$(f.price), 'total')}</div>`;
  }
  if (view === 'prenda') {
    const p = item(f.pid), o = num(f.oferta), pierde = S.lots.some(l => l.pid === p.id && l.left && parts({ price: o, cost: l.cost, doc: l.doc, fee: 0, formal: S.cfg.formal }).win < 0);
    c.innerHTML = !o ? '' : o >= p.price ? `<p class="aviso">Tiene que ser menos que ${$$(p.price)}.</p>` : `<p class="mut">Antes ${$$(p.price)}, ahora ${$$(o)}: ${baja(p, o)}% menos.</p>${pierde ? '<p class="aviso">Ojo: a este precio no recuperas lo que pagaste por ella.</p>' : ''}`;
  }
  if (view === 'carrito') c.innerHTML = `<div class="box">${ln(`Total, ${prendas(carro().items.length)}`, $$(total(carro().items)), 'total')}</div>`;
  const lleva = view === 'carrito' ? carro().items : view === 'vender' && f.pid ? [f] : [], abono = lleva.reduce((a, x) => a + (S.res.find(r => r.id === x.rid)?.abono || 0), 0);
  if (abono) c.innerHTML += `<div class="box">${ln('Ya abonó', $$(abono))}${ln('Falta cobrar', $$(Math.max(0, total(lleva) - abono)), 'total')}</div>`;
  if (view === 'cambiar') {
    const antes = S.sales.find(x => x.id === f.vid).price, d = num(f.price) - antes;
    c.innerHTML = `<div class="box">${ln('Pagó antes', $$(antes))}${ln('Lo que se lleva vale', $$(num(f.price)))}${ln(d > 0 ? 'Tiene que pagar' : d < 0 ? 'Devuélvele' : 'Sin diferencia', d ? $$(Math.abs(d)) : '', 'total')}</div>`;
  }
  if (view === 'ingresar') {
    const cat = f.pid ? item(f.pid).cat : f.cat, pct = f.pct ?? S.cfg.pct[cat], s = suggest(S.cfg, num(f.cost), cat, f.doc, pct);
    if (!f.manual) { f.newp = s; $('#newp').value = s ? $$(s) : ''; }
    const x = { price: num(f.newp), cost: num(f.cost), doc: f.doc, fee: 0, formal: S.cfg.formal }, r = parts(x);
    if (document.activeElement !== $('#pc')) $('#pc').value = f.manual && s && x.price ? real(S.cfg, r.win, r.cost, x.price - r.iva) : pct;
    c.innerHTML = s && x.price ? `<div class="box">${desglose(x)}${f.manual && x.price !== s ? `<button data-a="usesug" style="background:var(--bg);width:100%;margin-top:10px">Volver al ${pct}%: ${$$(s)}</button>` : ''}</div>` : '';
  }
  if (view === 'ajustes') c.innerHTML = `<div class="box"><p class="mut">Una prenda que cuesta $10.000, comprada con boleta, quedaría en:</p>${CATS.map(k => ln(k, $$(suggest(f.cfg, 10000, k, 'boleta')))).join('')}</div>`;
}
function list() {
  const l = $('#list');
  if (!l) return;
  const a = find(f.q, f.fc).filter(p => view === 'stock' || libre(p.id) > 0)
    .filter(p => view !== 'cambiar' || !sinTalla(p) || p.id !== S.sales.find(x => x.id === f.vid).pid); // cambiar un accesorio por el mismo no tiene sentido
  l.innerHTML = a.map(p => prow(p, { stock: 'open', cambiar: 'llevar' }[view] || 'pick')).join('') || `<p class="mut" style="padding:20px 0">${S.items.length ? f.fc && !plano(f.q) ? `No hay prendas de este tipo${view === 'vender' ? ' para vender' : ''}. Toca el ícono de nuevo para verlas todas.` : 'No encontré esa prenda. Prueba con otra palabra.' : 'Todavía no hay prendas. Parte por "Ingresar mercadería".'}</p>`;
}
// "Otro color": vista previa, sugerencias, paleta y rueda muestran siempre el mismo tono (f.tono).
function pintarColor() {
  const r = $('#rueda');
  if (!r) return;
  const { h, s, v } = f.hsv, a = h * Math.PI / 180, b = r.querySelector('b'), n = f.otroNombre.trim(), previa = $('.previa'), th = previa.querySelector('.th');
  const c = reconocer(n), ya = n && enLista(n), suyo = c?.seguro && c.nombre && c.tono === f.tono; // Crema se parece a Blanco, pero es otro color: ahí no se avisa
  const p = !ya && !suyo && f.tono && parecido(f.tono);
  r.querySelector('i').style.opacity = 1 - v;
  b.style.cssText = `left:${50 + 50 * s * Math.cos(a)}%;top:${50 - 50 * s * Math.sin(a)}%;background:${hex(f.hsv)}`;
  b.hidden = !f.tono;
  $('#brillo').value = Math.round(v * 100);
  previa.classList.toggle('vacia', !f.tono);
  previa.style.setProperty('--tono', f.tono || 'transparent');
  th.innerHTML = `<svg viewBox="0 0 80 104" aria-hidden="true">${shape(f.pid ? item(f.pid).cat : f.cat, f.tono || '#999999')}</svg>`;
  previa.querySelector('b').textContent = n || (f.tono ? 'Ponle un nombre' : 'Elige un color');
  previa.querySelector('.mut').textContent = !f.tono ? 'Aquí vas a ver cómo queda.' : f.aprox ? `No conozco ese nombre. Partí de ${f.aprox}: ajusta el tono si hace falta.` : ya && f.tono !== COL[ya] ? `Ya tienes un ${ya} con otro tono. Si este es distinto, ponle otro nombre.` : !f.auto && c?.seguro && c.tono !== f.tono && c.nombre ? `${c.nombre} suele ser otro tono. Si lo quieres, tócalo en las sugerencias.` : 'Así se va a ver.';
  const tonos = (l, clase) => l.map(x => `<button type="button" data-a="tono" data-v="${esc(x.nombre)}" data-t="${esc(x.tono)}" data-en="${clase ? 'paleta' : 'texto'}" aria-pressed="${x.tono === f.tono}"><i style="background:${esc(x.tono)}"></i>${clase ? `<span>${esc(x.nombre)}</span>` : esc(x.nombre)}</button>`).join('');
  $('#sugeridos').innerHTML = tonos(sugerir(f.escrito)); // solo cambian al escribir, para que nada se mueva bajo el dedo
  $('#familia').textContent = f.fam;
  document.querySelectorAll('.familias button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === f.fam));
  $('#tonos').innerHTML = tonos(FAMILIAS[f.fam].map(([nombre, t]) => ({ nombre, tono: COL[nombre] || t })), true);
  $('#igual').innerHTML = p ? `<p class="mut">Es casi igual a <b>${esc(p)}</b>, que ya está en tu lista. Con uno solo es más fácil buscar después.</p><button class="go alt" type="button" data-a="usarcolor" data-v="${esc(p)}">Usar ${esc(p)}</button>` : '';
  $('[data-a=addcolor]').textContent = ya ? `Usar ${ya}` : 'Agregar color';
}
function ponerTono(t) { f.tono = t; if (t) { f.hsv = aHsv(t); f.fam = familia(t); } }
// En la rueda, el nombre lo propone la app mientras no lo hayan escrito.
function elegirTono(cambio) {
  Object.assign(f.hsv, cambio); f.tono = hex(f.hsv); f.mano = true; f.deTexto = false; f.aprox = '';
  if (f.auto || !f.otroNombre.trim()) { f.otroNombre = $('#otroNombre').value = parecido(f.tono) || nombrar(f.tono); f.auto = true; }
  err_limpiar(); pintarColor();
}
// Al escribir se marca el tono solo, salvo que ya lo hayan ajustado a mano: ahí queda como sugerencia.
function escribirColor(texto) {
  f.otroNombre = f.escrito = texto; f.auto = false;
  const c = reconocer(texto);
  if (!texto.trim()) f.mano = false;
  if (!f.mano) {
    if (c && (c.seguro || f.deTexto || !f.tono)) { ponerTono(c.tono); f.deTexto = true; f.aprox = c.seguro ? '' : c.nombre; }
    else if (!c && f.deTexto) { f.tono = null; f.aprox = ''; }
  }
  err_limpiar(); pintarColor();
}
function draw() {
  // Otro celular pudo borrar lo que se estaba mirando.
  if ((f.pid && !item(f.pid)) || (f.lot && !S.lots.some(l => l.id === f.lot)) || (f.rid && !S.res.some(r => r.id === f.rid)) || (f.vid && !S.sales.some(x => x.id === f.vid))) { f = {}; if (INTERNAS.includes(view)) view = DE[view]; }
  ordenarCarros();
  $('#app').innerHTML = V[view]();
  list(); calc(); pintarColor();
  const cur = DE[view] || view;
  $('#nav').hidden = false;
  $('#nav').innerHTML = NAV.map(n => `<button data-a="go" data-v="${n[0]}" ${cur === n[0] ? 'aria-current="page"' : ''}>${ic(n[2])}${n[1]}</button>`).join('') + (view !== 'carrito' && (carro().items.length || C.lista.length > 1) ? `<button class="barra" data-a="verCarro">${ic('cart')}<span>${C.lista.length > 1 || carro().nombre.trim() ? esc(deQuien(carro())) : 'Carrito'} · ${prendas(carro().items.length)}</span><b>${$$(total(carro().items))}</b></button>` : '');
  $('#toast').classList.toggle('alto', !!$('.barra'));
}
function redraw(foco) { const y = scrollY; draw(); scrollTo(0, y); if (foco) document.querySelector(foco)?.focus({ preventScroll: true }); }
function go(v, nf = {}) {
  if (nf !== f) for (const o of [f, ...Object.values(f.cols || {})]) for (const x of o.fotos || []) if (x.preview) URL.revokeObjectURL(x.preview);
  $('#toast').hidden = true; // si no, tapa el botón de guardar
  if (v === 'vender') ver = false;
  f = nf; view = v;
  anima = entro ? 'brilla' : 'entra brilla';
  draw(); scrollTo(0, 0);
  anima = ''; if (v === 'inicio') entro = true; // así no se repite cuando la pantalla solo se refresca
  if (location.hash.slice(1) !== v) location.hash = v;
}

// ---------- Avisos y guardado ----------
const err = m => { const e = $('#err'); if (e) { e.textContent = m; if (m) e.scrollIntoView({ block: 'nearest' }); } else toast(m, null, true); };
function toast(m, deshacer, malo = false) {
  const t = $('#toast');
  undo = deshacer || null;
  t.classList.toggle('bad', malo);
  t.innerHTML = `<span>${esc(m)}</span>${undo ? '<button data-a="undo">Deshacer</button>' : ''}`;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.hidden = true, 8000);
}
async function recargar() {
  const datos = await db.cargar(sesion.user.id);
  if (!sesion) return;
  if (datos) Object.assign(COL, datos.colores);
  S = datos;
}
// Hace un cambio en la base de datos y después vuelve a leer todo. Un toque doble no guarda dos veces.
async function guardar(cambio, { msg, luego, deshacer }) {
  if (ocupado) return;
  ocupado = true;
  err_limpiar();
  document.querySelectorAll('.go').forEach(b => b.disabled = true);
  try {
    await cambio();
  } catch (e) {
    ocupado = false;
    document.querySelectorAll('.go').forEach(b => b.disabled = false);
    err(e.message);
    recargar().catch(() => {}); // si falló por stock, que la próxima pantalla ya venga al día
    return;
  }
  // Ya quedó guardado: si falla solo la lectura, no hay que pedirle que lo repita.
  let alDia = true;
  try { await recargar(); } catch { alDia = false; }
  ocupado = false;
  if (!S || !sesion) return;
  luego ? go(luego) : redraw();
  toast(alDia ? msg : msg + '. Sin señal para actualizar la pantalla.', deshacer);
}
const err_limpiar = () => { const e = $('#err'); if (e) e.textContent = ''; };

const informes = () => import('./informes.js?v=20261223013440');
// Prepara un archivo y lo baja al celular o computador.
async function descargar(tipo, armar, nombre = 'respaldo') {
  if (ocupado) return;
  ocupado = true;
  err_limpiar();
  toast('Preparando el archivo…');
  try {
    const url = URL.createObjectURL(await armar());
    Object.assign(document.createElement('a'), { href: url, download: `sweetglam-${nombre.toLowerCase()}-${new Date().toLocaleDateString('sv')}.${tipo}` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 6e4);
    toast('Archivo listo. Búscalo en tus descargas.');
  } catch (e) { console.error(e); toast(/import|fetch|module/i.test(e.message) ? 'No se pudo preparar el archivo. Revisa internet e intenta de nuevo.' : e.message, null, true); }
  ocupado = false;
}
async function subirFotos(o) {
  for (const x of o.fotos) x.ruta ??= await db.subirFoto(x.blob); // si se reintenta, no se suben de nuevo
  return o.fotos.map(x => x.ruta);
}
const ofrecer = (id, o) => db.rpc('poner_oferta', { p_prenda: id, p_oferta: o ?? null });
const reservar = r => db.rpc('reservar', { p_id: r.id, p_prenda: r.pid, p_talla: r.size, p_clienta: r.who, p_telefono: r.fono || '', p_abono: num(r.abono), p_vence: r.vence || null });
const faltaVenta = (talla = 'Elige la talla.') => !f.size ? (sinTalla(item(f.pid)) ? 'Ya no queda ninguna.' : talla) : num(f.price) ? '' : view === 'vender' ? 'El descuento no puede ser todo el precio.' : 'Escribe el precio final.';
// v: lo que se vende. grupo: el mismo si se reintenta, para no vender dos veces.
function cobrar(v, pay, grupo, despues = () => {}) {
  const rs = v.filter(x => x.rid).map(x => ({ ...S.res.find(r => r.id === x.rid) }));
  guardar(async () => {
    await db.rpc('vender_varias', { p_grupo: grupo, p_pago: pay, p_prendas: v.map(x => ({ id: x.op, prenda: x.pid, talla: x.size, precio: num(x.price), reserva: x.rid ?? null })) });
    despues();
  }, { msg: v.length > 1 ? `Venta de ${v.length} prendas guardada` : 'Venta guardada', luego: 'vender', deshacer: async () => {
    for (const x of v) await db.rpc('devolver', { p_venta: x.op });
    for (const r of rs) await reservar(r);
  } });
}
const agregarGasto = g => db.rpc('agregar_gasto', { p_id: g.id, p_tipo: g.tipo, p_detalle: g.detalle || '', p_monto: num(g.monto), p_fecha: g.fecha });
const elegir = (id, o = {}) => { const p = item(id), z = sizesOf(p).filter(z => libre(id, z) > 0); return { pid: id, op: uuid(), price: vale(p), base: vale(p), dtipo: 'En pesos', pay: f.pay || 'Efectivo', size: z.length === 1 ? z[0] : null, ...o }; };

// ---------- Botones ----------
const A = {
  go: d => go(d.v), pick: d => { go(view, elegir(d.v)); }, open: d => go('prenda', { pid: d.v }), clear: () => go(view),
  set({ k, v }) {
    if (k === 'per') per = +v;
    else if (k === 'mode') {
      const c = f.cfg;
      if (v !== c.mode) for (const n of CATS) { const p = c.pct[n]; c.pct[n] = Math.round(v === 'margen' ? p / (100 + p) * 100 : p / (100 - Math.min(p, 95)) * 100); }
      c.mode = v;
    } else if (k === 'round') f.cfg.round = v;
    else if (k === 'formal') f.cfg.formal = v !== 'Todavía no';
    else if (k === 'dtipo') { f.dtipo = v; f.desc = ''; }
    else if (k === 'cpay') carro().pay = v;
    else f[k] = v;
    redraw(`[data-k="${k}"][data-v="${CSS.escape(v)}"],select[data-k="${k}"]`);
  },
  // Al cambiar de tipo se conserva lo escrito, menos las cantidades y el %, que dependen del tipo.
  tipos() { f.antes = f.cat; f.cat = null; draw(); scrollTo(0, 0); },
  tipo(d) {
    if (f.antes && f.antes !== d.v) { for (const c in f.cols) f.cols[c].qty = {}; f.pct = null; }
    f.cat = d.v; draw(); scrollTo(0, 0);
  },
  filtro(d) { f.fc = f.fc === d.v ? '' : d.v; redraw(`[data-a=filtro][data-v="${d.v}"]`); }, // tocar el mismo ícono muestra todo
  color(d) {
    marcar(d.v, !f.cols[d.v]?.on);
    redraw(`[data-a=color][data-v="${CSS.escape(d.v)}"]`);
  },
  quitar(d) {
    const [x] = (d.c ? f.cols[d.c] : f).fotos.splice(d.i, 1);
    if (x.preview) URL.revokeObjectURL(x.preview);
    redraw();
  },
  principal(d) { const a = (d.c ? f.cols[d.c] : f).fotos; a.unshift(...a.splice(d.i, 1)); redraw(); },
  otro() { Object.assign(f, { otro: true, otroNombre: '', escrito: '', tono: null, hsv: { h: 0, s: 0, v: 1 }, fam: 'Rojos', auto: false, mano: false, deTexto: false, aprox: '' }); redraw('#otroNombre'); $('.previa').parentElement.scrollIntoView(); }, // arriba, para que el teclado no lo tape
  familia(d) { f.fam = d.v; pintarColor(); },
  // Al tocar un tono de la paleta se respeta un nombre propio ("Verde selva"); uno conocido o a medias pasa a ser el del tono.
  tono(d) {
    const n = f.otroNombre.trim(), propio = n && !f.auto && d.en === 'paleta' && !conocido(n);
    if (!propio) { f.otroNombre = $('#otroNombre').value = d.v; f.auto = true; }
    ponerTono(d.t); f.mano = d.en === 'paleta'; f.deTexto = !f.mano; f.aprox = ''; err_limpiar(); pintarColor();
  },
  usarcolor(d) { if (f.cols) marcar(d.v, true); else f.color = d.v; f.otro = false; redraw(); toast(`${d.v} quedó marcado`); },
  nocolor() { f.otro = false; redraw(); },
  addcolor() {
    const g = f, n = (g.otroNombre || '').trim().replace(/\s+/g, ' '), nombre = n.charAt(0).toUpperCase() + n.slice(1);
    const poner = c => { if (g.cols) marcar(c, true); else g.color = c; g.otro = false; };
    if (!nombre) return err('Escribe el nombre del color.');
    const ya = enLista(nombre);
    if (ya) { poner(ya); redraw(); return toast(`${ya} ya estaba en la lista. Quedó marcado.`); }
    if (!g.tono) return err('Elige el tono en la paleta o en la rueda.');
    guardar(async () => { await db.rpc('agregar_color', { p_nombre: nombre, p_tono: g.tono }); COL[nombre] = g.tono; poner(nombre); }, { msg: `${nombre} quedó en la lista de colores` });
  },
  q(d) { const q = f.cols[d.c].qty; q[d.v] = Math.max(0, (q[d.v] || 0) + +d.d); redraw(`[data-a=q][data-c="${CSS.escape(d.c)}"][data-v="${d.v}"][data-d="${d.d}"]`); },
  usesug() { f.manual = false; calc(); },
  alcarro() {
    const m = faltaVenta();
    if (m) return err(m);
    const { op, pid, size, price, base, rid } = f;
    carro().items.push({ op, pid, size, price: num(price), base, rid });
    go('vender');
    const ojo = !rid && choque(pid, size);
    toast(ojo ? `Agregada. Ojo: ${ojo[0].toLowerCase() + ojo.slice(1)}` : `Agregada al carrito${C.lista.length > 1 ? ' de ' + deQuien(carro()) : ''}`, null, !!ojo);
  },
  sacar(d) { carro().items.splice(d.i, 1); redraw(); },
  verCarro: () => go('carrito'), masprendas: () => go('vender'),
  abrir(d) { C.activo = d.v; if (f.pid && f.size && !f.rid && libre(f.pid, f.size) < 1) f.size = null; redraw(); },
  otraClienta() { nuevoCarro(); redraw(); toast(`Carrito de ${deQuien(carro())} abierto. El otro queda guardado.`); },
  botarCarro() {
    const c = carro();
    sacarCarro(c.id);
    go(carro().items.length ? 'carrito' : 'vender');
    toast(`Carrito de ${deQuien(c)} borrado`, c.items.length ? async () => { if (C.lista.some(x => x.n === c.n)) c.n = Math.max(...C.lista.map(x => x.n)) + 1; C.lista.push(c); C.activo = c.id; } : null);
  },
  sell() { const m = faltaVenta(); m ? err(m) : cobrar([{ ...f }], f.pay, f.op); },
  venderCarro() { const c = carro(); cobrar([...c.items], c.pay, c.id, () => sacarCarro(c.id)); },
  venta: d => go('venta', { vid: d.v }),
  dev() { f.dev = true; redraw(); $('#dev').scrollIntoView({ block: 'nearest' }); }, nodev() { f.dev = false; redraw(); },
  ret() { const id = f.vid; guardar(() => db.rpc('devolver', { p_venta: id }), { msg: 'Devolución: volvió al stock', luego: 'ganancias' }); },
  cambio() { const x = S.sales.find(x => x.id === f.vid); go('cambiar', { vid: x.id, pid: x.pid, price: x.price, op: uuid(), buscar: sinTalla(item(x.pid)) }); },
  otraprenda() { f.buscar = true; f.q = ''; redraw('#q'); },
  llevar(d) {
    const x = S.sales.find(x => x.id === f.vid), p = item(d.v), z = sizesOf(p).filter(z => free(p.id, z) > 0 && !(p.id === x.pid && z === x.size));
    Object.assign(f, { buscar: false, pid: p.id, price: p.id === x.pid ? x.price : vale(p), size: z.length === 1 ? z[0] : null });
    redraw();
  },
  cambiarok() {
    const m = faltaVenta('Elige la talla que se lleva.');
    if (m) return err(m);
    const g = { ...f };
    guardar(() => db.rpc('cambiar', { p_id: g.op, p_venta: g.vid, p_prenda: g.pid, p_talla: g.size, p_precio: num(g.price) }),
      { msg: 'Cambio guardado', luego: 'ganancias', deshacer: () => db.rpc('deshacer_cambio', { p_id: g.op }) });
  },
  add() {
    const g = f, antes = g.pid && { ...item(g.pid) }, cols = marcados(), llegaron = c => Object.values(g.cols[c].qty).reduce((a, b) => a + b, 0);
    if (preparando) return err('Espera un momento, estoy preparando las fotos.');
    if (!g.pid && !(g.name || '').trim()) return err('Ponle un nombre a la prenda.');
    if (g.otro) return err('Termina de agregar el color nuevo, o toca Cancelar.');
    if (!cols.length) return err('Marca el color de la prenda.');
    const falta = cols.find(c => !llegaron(c));
    if (falta) return err(cols.length > 1 ? `Indica cuántas llegaron en ${falta.toLowerCase()}, o desmarca ese color.` : 'Indica cuántas llegaron.');
    if (!num(g.cost)) return err('Escribe cuánto te costó cada una.');
    if (!num(g.newp)) return err('Escribe el precio de venta.');
    if (bajoOferta(antes, num(g.newp))) return err(bajoOferta(antes, num(g.newp)));
    const compra = { p_costo: num(g.cost), p_documento: g.doc, p_precio: num(g.newp) };
    const tallas = c => Object.fromEntries(Object.entries(g.cols[c].qty).filter(x => x[1]));
    const publicar = antes || !g.web ? [] : cols.filter(c => g.cols[c].fotos.length), ocultos = g.web && !antes ? sinFoto() : [];
    const pone = (id, v) => db.rpc('publicar_prenda', { p_prenda: id, p_publicada: v }), cambiaWeb = antes && g.web !== antes.web;
    guardar(async () => {
      if (antes) {
        await db.rpc('ingresar', { p_ingreso: g.cols[cols[0]].op, p_prenda: antes.id, p_nombre: null, p_categoria: null, p_color: null, p_fotos: [], p_cantidades: tallas(cols[0]), ...compra });
        if (cambiaWeb) await pone(antes.id, g.web);
        return;
      }
      const lista = [];
      for (const c of cols) lista.push({ ingreso: g.cols[c].op, color: c, fotos: await subirFotos(g.cols[c]), cantidades: tallas(c) });
      await db.rpc('ingresar_colores', { p_colores: lista, p_nombre: g.name, p_categoria: g.cat, ...compra });
      if (publicar.length) for (const id of await db.prendasDe(publicar.map(c => g.cols[c].op))) await pone(id, true);
    }, {
      msg: `${cols.reduce((a, c) => a + llegaron(c), 0)} en stock${ocultos.length ? `. Falta la foto para el catálogo${cols.length > 1 ? ': ' + ocultos.join(', ') : ''}` : publicar.length || (cambiaWeb && g.web) ? ' y en el catálogo' : ''}`, luego: 'stock',
      deshacer: async () => {
        for (const c of cols) {
          await db.rpc('anular_ingreso', { p_ingreso: g.cols[c].op });
          await db.borrarFotos(g.cols[c].fotos.map(x => x.ruta));
        }
        if (antes) await db.rpc('editar_prenda', { p_prenda: antes.id, p_nombre: antes.name, p_color: antes.color, p_precio: antes.price, p_fotos: antes.fotos });
        if (cambiaWeb) await pone(antes.id, antes.web);
      },
    });
  },
  ofertar() { f.ofertar = true; f.oferta = item(f.pid).oferta || 0; redraw('#oferta'); },
  nooferta() { f.ofertar = false; redraw('[data-a=ofertar]'); },
  ponoferta() {
    const p = { ...item(f.pid) }, o = num(f.oferta), g = f;
    if (!o) return err('Escribe el precio de oferta.');
    if (o >= p.price) return err(`El precio de oferta tiene que ser menos que ${$$(p.price)}.`);
    guardar(async () => { await ofrecer(p.id, o); g.ofertar = false; }, { msg: 'Quedó en oferta', deshacer: () => ofrecer(p.id, p.oferta) });
  },
  sinoferta() { const p = { ...item(f.pid) }; guardar(() => ofrecer(p.id, null), { msg: `Oferta quitada. Vuelve a ${$$(p.price)}`, deshacer: () => ofrecer(p.id, p.oferta) }); },
  webing() {
    const old = f.pid && item(f.pid);
    if (old && !old.fotos.length) return err('Agrégale una foto antes de mostrarla en el catálogo.');
    f.web = !f.web; redraw('[data-a=webing]');
  },
  psell() { if (!f.size) return err(sinTalla(item(f.pid)) ? 'Ya no queda ninguna.' : 'Primero elige una talla.'); go('vender', elegir(f.pid, { size: f.size })); },
  more: () => go('ingresar', { pid: f.pid }), edit: () => go('editar', { pid: f.pid }), fix: d => go('corregir', { lot: d.v }),
  res() {
    if (!f.size) return err(sinTalla(item(f.pid)) ? 'Ya no queda ninguna.' : 'Primero elige una talla.');
    if (!(f.who || '').trim()) return err('Escribe el nombre de la clienta.');
    if (num(f.abono) > vale(item(f.pid))) return err('El abono es mayor que el precio de la prenda.');
    if (f.vence && f.vence < hoy()) return err('Esa fecha ya pasó. Elige otra.');
    f.op ??= uuid();
    const g = { ...f };
    guardar(() => reservar({ ...g, id: g.op }), { msg: 'Prenda reservada', luego: 'inicio', deshacer: () => db.rpc('soltar_reserva', { p_id: g.op }) });
  },
  saveitem() {
    if (preparando) return err('Espera un momento, estoy preparando las fotos.');
    if (f.otro) return err('Termina de agregar el color nuevo, o toca Cancelar.');
    if (!(f.name || '').trim()) return err('Ponle un nombre a la prenda.');
    if (!num(f.edit)) return err('Escribe un precio.');
    const g = f, p = item(g.pid);
    if (bajoOferta(p, num(g.edit))) return err(bajoOferta(p, num(g.edit)));
    guardar(async () => {
      const fotos = await subirFotos(g);
      await db.rpc('editar_prenda', { p_prenda: p.id, p_nombre: g.name, p_color: g.color, p_precio: num(g.edit), p_fotos: fotos });
      await db.borrarFotos(p.fotos.filter(x => !fotos.includes(x)));
    }, { msg: 'Prenda actualizada', luego: 'stock' });
  },
  web() {
    const p = item(f.pid), pone = v => db.rpc('publicar_prenda', { p_prenda: p.id, p_publicada: v });
    if (!p.web && !p.fotos.length) return err('Agrégale una foto antes de mostrarla en el catálogo.');
    guardar(() => pone(!p.web), { msg: p.web ? 'Ya no sale en el catálogo' : 'Ahora sale en el catálogo', deshacer: () => pone(p.web) });
  },
  del() { f.del = true; redraw(); $('[data-a=delok]').scrollIntoView({ block: 'center' }); },
  nodel() { f.del = false; redraw(); },
  delok() {
    const id = f.pid;
    guardar(async () => { await db.borrarFotos(await db.rpc('eliminar_prenda', { p_prenda: id }) || []); }, { msg: 'Prenda eliminada', luego: 'stock' });
  },
  savelot() {
    if (String(f.left).trim() === '' || num(f.left) > 999) return err('Escribe cuántas quedan. Si no queda ninguna, pon 0.');
    const l = { ...S.lots.find(l => l.id === f.lot) }, c = (n, m) => db.rpc('corregir_lote', { p_lote: l.id, p_quedan: n, p_costo: m }), g = { ...f };
    guardar(() => c(num(g.left), num(g.cost)), { msg: 'Corrección guardada', luego: 'stock', deshacer: () => c(l.left, l.cost) });
  },
  resell(d) {
    const r = S.res.find(r => r.id === d.v), c = C.lista.find(c => c.items.some(x => x.rid === d.v));
    if (c) { C.activo = c.id; return go('carrito'); } // ya está en un carrito
    go('vender', elegir(r.pid, { size: r.size, rid: r.id }));
  },
  unres(d) {
    const r = S.res.find(r => r.id === d.v);
    guardar(() => db.rpc('soltar_reserva', { p_id: r.id }), { msg: r.abono ? `Reserva soltada. Había abonado ${$$(r.abono)}` : 'Reserva soltada', deshacer: () => reservar(r) });
  },
  brillar() { const l = $('.logo'); l.classList.remove('entra', 'brilla'); void l.offsetWidth; l.classList.add('brilla'); },
  ojo() { ver = !ver; redraw('.ojo'); },
  que({ v }) {
    if (f.que.length === 1 && f.que[0] === v) return toast('Deja marcada al menos una.');
    f.que = INFORMES.filter(q => f.que.includes(q) !== (q === v));
    redraw(`[data-a=que][data-v="${v}"]`);
  },
  entera(d) { f.enteras = [...(f.enteras || []), d.v]; redraw(); },
  todas() { f.todas = true; redraw(); },
  mas() { f.mas = true; redraw('#abono'); },
  agotarse: () => go('agotarse'), informes: () => go('informes'), gastos: () => go('gastos'),
  addgasto() {
    if (!num(f.monto)) return err('Escribe cuánto gastaste.');
    if (!f.fecha || f.fecha > hoy()) return err('Revisa la fecha del gasto.');
    const g = { ...f, id: f.op };
    guardar(() => agregarGasto(g), { msg: 'Gasto guardado', luego: 'gastos', deshacer: () => db.rpc('borrar_gasto', { p_id: g.id }) });
  },
  delgasto(d) { const g = S.gastos.find(g => g.id === d.v); guardar(() => db.rpc('borrar_gasto', { p_id: g.id }), { msg: 'Gasto borrado', deshacer: () => agregarGasto(g) }); },
  savecfg() {
    const c = f.cfg;
    guardar(() => db.rpc('guardar_ajustes', { p_modo: c.mode, p_redondeo: c.round, p_comision: c.fee, p_formal: c.formal, p_pct: c.pct }), { msg: 'Ajustes guardados', luego: 'inicio' });
  },
  // El archivo trae lo mismo que se eligió en pantalla, con o sin costos según el ojito al momento de tocar.
  pdf() {
    const costos = ver;
    descargar('pdf', async () => { await recargar(); return (await informes()).pdf({ ...informe(), costos, cuantas, tallas: sizesOf, items: S.items, lots: S.lots, res: S.res }); }, nombreInforme());
  },
  excel() {
    const i = informe();
    descargar('xlsx', async () => (await informes()).excel(await db.respaldo(), [UNICA, ...ROPA, ...NUMEROS], i), nombreInforme());
  },
  backup: () => descargar('json', async () => new Blob([JSON.stringify(await db.respaldo(), null, 1)], { type: 'application/json' })),
  salir() { f.salir = true; redraw(); $('#salir').scrollIntoView({ block: 'nearest' }); }, nosalir() { f.salir = false; redraw(); },
  logout: () => db.salir(),
  undo() { const u = undo; undo = null; $('#toast').hidden = true; if (u) guardar(u, { msg: 'Deshecho', luego: DE[view] || view }); },
  retry: () => iniciar(),
};

document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !(ocupado && b.dataset.a !== 'go')) A[b.dataset.a](b.dataset); });
document.addEventListener('submit', async e => {
  e.preventDefault();
  if (e.target.id !== 'login') return;
  const b = e.target.querySelector('.go');
  b.disabled = true; err('');
  try { await db.entrar($('#mail').value.trim(), $('#pass').value); } catch (x) { b.disabled = false; err(x.message); }
});
// Rueda de color: se puede tocar o arrastrar el dedo.
function apuntar(e) {
  const r = $('#rueda').getBoundingClientRect(), R = r.width / 2, x = e.clientX - r.left - R, y = r.top + R - e.clientY;
  elegirTono({ h: (Math.atan2(y, x) * 180 / Math.PI + 360) % 360, s: Math.min(1, Math.hypot(x, y) / R) });
}
document.addEventListener('pointerdown', e => { const r = e.target.closest?.('#rueda'); if (r) { r.setPointerCapture(e.pointerId); apuntar(e); } });
document.addEventListener('pointermove', e => { if (e.target.id === 'rueda' && e.target.hasPointerCapture(e.pointerId)) apuntar(e); });
document.addEventListener('keydown', e => {
  if (e.target.id !== 'rueda') return;
  const { h, s } = f.hsv, c = { ArrowLeft: { h: (h + 5) % 360 }, ArrowRight: { h: (h + 355) % 360 }, ArrowUp: { s: Math.min(1, s + .05) }, ArrowDown: { s: Math.max(0, s - .05) } }[e.key];
  if (c) { e.preventDefault(); elegirTono(c); }
});
document.addEventListener('input', e => {
  const t = e.target, i = t.id;
  if (t.tagName === 'SELECT') return A.set({ k: t.dataset.k, v: t.value });
  if (t.type === 'file' || ['mail', 'pass'].includes(i)) return;
  if (['price', 'cost', 'newp', 'edit', 'oferta', 'monto', 'abono'].includes(i)) { const n = num(t.value); f[i] = n; t.value = n ? $$(n) : ''; if (i === 'newp') f.manual = true; calc(); }
  else if (i === 'desc') {
    const p = f.dtipo === 'En %', borra = p && e.inputType === 'deleteContentBackward' && !t.value.includes('%'); // borrar el signo % borra el último número
    f.desc = borra ? Math.floor(num(t.value) / 10) : p ? Math.min(100, num(t.value)) : num(t.value);
    t.value = verDesc();
    if (p && f.desc) t.setSelectionRange(t.value.length, t.value.length);
    calc();
  }
  else if (i === 'pc') { f.pct = Math.min(S.cfg.mode === 'margen' ? 95 : 900, Math.max(0, dec(t.value))); f.manual = false; calc(); }
  else if (t.dataset.cat) { f.cfg.pct[t.dataset.cat] = Math.min(num(t.value), f.cfg.mode === 'margen' ? 95 : 900); calc(); }
  else if (i === 'clienta') { carro().nombre = t.value; guardarCarros(); const b = $('.quien [aria-pressed=true]'); if (b) b.textContent = `${deQuien(carro())} (${carro().items.length})`; }
  else if (['desde', 'hasta'].includes(i)) { f[i] = t.value; $('#resultado').innerHTML = resultado(); }
  else if (i === 'brillo') elegirTono({ v: t.value / 100 });
  else if (i === 'otroNombre') escribirColor(t.value);
  else if (i === 'fee') f.cfg.fee = Math.min(30, Math.max(0, dec(t.value)));
  else { f[i] = t.value; list(); }
});
// Las fotos se achican en el celular antes de subirlas, para gastar pocos datos y poco espacio.
async function achicar(archivo) {
  const b = await createImageBitmap(archivo), k = Math.min(1, 1200 / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
  c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  b.close();
  return new Promise((ok, mal) => c.toBlob(x => x ? ok(x) : mal(), 'image/jpeg', .8));
}
document.addEventListener('change', async e => {
  if (e.target.type !== 'file' || !e.target.files.length) return;
  const g = f, o = e.target.dataset.c ? f.cols[e.target.dataset.c] : f, elegidas = [...e.target.files], caben = elegidas.slice(0, MAX_FOTOS - o.fotos.length);
  let aviso = elegidas.length > caben.length ? `Caben hasta ${MAX_FOTOS} fotos. Las demás no se agregaron.` : '';
  preparando++;
  for (const a of caben) {
    try {
      const blob = await achicar(a);
      if (f === g && o.fotos.length < MAX_FOTOS) o.fotos.push({ blob, preview: URL.createObjectURL(blob) });
    } catch { aviso = 'No pude abrir una de las fotos. Prueba con otra.'; }
  }
  preparando--;
  if (f !== g) return;
  redraw();
  if (aviso) toast(aviso, null, true);
});
addEventListener('hashchange', () => { const h = location.hash.slice(1) || 'inicio'; if (S && h !== view && V[h] && !INTERNAS.includes(h)) go(h); });
// Al volver a la app se actualiza, por si se vendió algo desde otro celular.
document.addEventListener('visibilitychange', async () => {
  if (document.hidden && ver) { ver = false; if (S && ['inicio', 'ganancias', 'prenda', 'informes'].includes(view)) redraw(); }
  if (document.hidden || !S || ocupado) return;
  buscarVersion();
  try { await recargar(); } catch { return; }
  if (!S) return iniciar();
  if (['inicio', 'ganancias'].includes(view) && !ocupado) redraw(); else if (view === 'stock') list();
});

// ---------- Inicio ----------
// Si se publicó una versión nueva, la carga, salvo que haya algo a medio escribir.
async function buscarVersion() {
  try {
    const r = await fetch('version.txt', { cache: 'no-store' });
    const v = r.ok && (await r.text()).trim();
    if (!v || v === VERSION || new URLSearchParams(location.search).get('v') === v) return;
    if (!ocupado && ['inicio', 'ganancias', 'stock'].includes(view)) location.replace(`?v=${v}${location.hash}`);
  } catch { /* sin señal: se revisa la próxima vez */ }
}
async function iniciar() {
  buscarVersion();
  try { await recargar(); } catch (e) { return mensaje(`<h1>No pude cargar</h1><p class="mut" style="text-align:center;margin-top:10px">Revisa internet e intenta de nuevo.</p>${go_('retry', 'Reintentar')}`); }
  if (!sesion) return;
  if (!S) return mensaje(`<h1>Sin acceso</h1><p class="mut" style="text-align:center;margin-top:10px">Entraste bien, pero esta cuenta todavía no tiene permiso para ver la tienda.</p>${go_('logout', 'Salir')}`);
  const h = location.hash.slice(1);
  go(V[h] && !INTERNAS.includes(h) ? h : 'inicio');
}

if (!db.configurada) mensaje('<h1>Falta conectar</h1><p class="mut" style="text-align:center;margin-top:10px">Completa config.js con los datos de Supabase.</p>');
else db.alCambiarSesion((evento, nueva) => {
  const antes = sesion?.user.id;
  sesion = nueva;
  if (!nueva) { S = C = null; ver = false; f = {}; $('#toast').hidden = true; pantallaLogin(); }
  else if (antes !== nueva.user.id) { S = C = null; setTimeout(iniciar); } // fuera del callback: supabase-js se bloquea si se consulta aquí dentro
});
