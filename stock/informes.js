// Descargas para leer o trabajar los datos: PDF y Excel. Se carga solo cuando se pide una.
import { parts, vale } from './precios.js?v=20261223013440';

const pesos = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('es-CL');
const fecha = t => new Date(t).toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric' });
const porNombre = (a, b) => a.name.localeCompare(b.name, 'es') || a.color.localeCompare(b.color, 'es');
const suma = (a, f) => a.reduce((n, x) => n + f(x), 0);

const cargados = {};
const script = src => cargados[src] ??= new Promise((ok, mal) => {
  const s = Object.assign(document.createElement('script'), { src, onload: ok, onerror: () => { delete cargados[src]; mal(new Error('No se pudo preparar el archivo. Revisa internet e intenta de nuevo.')); } });
  document.head.append(s);
});

// ---------- PDF ----------
// La letra del PDF solo tiene caracteres latinos: los emojis y otros símbolos se omiten.
const limpio = s => String(s).normalize('NFC').replace(/[^\x20-\x7e\u00a1-\u00ff]/g, '').trim();
const CIRUELA = [74, 18, 56], GRIS = [117, 86, 106], ROSA = [251, 238, 243];

const talla = z => z === 'Única' ? '' : z; // los accesorios no llevan talla

// que: lista con 'Ventas', 'Gastos' o 'Stock'. costos: si se incluyen costos y ganancias.
export async function pdf({ que, costos, periodo, cuantas, items, lots, res, ventas, gastos, tallas }) {
  await script('vendor/jspdf.js?v=20261223013440');
  await script('vendor/autotable.js?v=20261223013440');
  const d = new window.jspdf.jsPDF({ unit: 'mm', format: 'letter' }), M = 14, W = d.internal.pageSize.getWidth();
  const logo = new Image();
  logo.src = 'icon-192.png';
  await logo.decode().then(() => d.addImage(logo, 'PNG', M, 10, 18, 18)).catch(() => {});
  d.setTextColor(...CIRUELA).setFont('helvetica', 'bold').setFontSize(18).text('Tiendita Sweetglam', M + 23, 18);
  d.setTextColor(...GRIS).setFont('helvetica', 'normal').setFontSize(10).text([que.filter(q => q !== 'Stock').map((q, i) => i ? q.toLowerCase() : q).join(' y ') + ` ${periodo}`, `Stock al ${fecha(Date.now())}`].slice(que.some(q => q !== 'Stock') ? 0 : 1, que.includes('Stock') ? 2 : 1).join('. '), M + 23, 24);

  const stock = items.map(p => {
    const l = lots.filter(x => x.pid === p.id && x.left > 0), n = suma(l, x => x.left);
    return { ...p, n, costo: suma(l, x => x.left * x.cost), detalle: tallas(p).map(z => [z, suma(l.filter(x => x.size === z), x => x.left)]).filter(x => x[1]).map(x => talla(x[0]) && `${x[0]}: ${x[1]}`).join('   ') };
  }).filter(p => p.n).sort(porNombre);
  const v = ventas.map(x => ({ ...x, ...parts(x), costoVenta: parts(x).cost, p: items.find(p => p.id === x.pid) })).sort((a, b) => a.at - b.at);

  let y = 34;
  const tabla = o => { d.autoTable({ startY: y, margin: { left: M, right: M, bottom: 16 }, theme: 'striped', styles: { fontSize: 9, cellPadding: 1.8, textColor: [43, 12, 32] }, headStyles: { fillColor: CIRUELA, textColor: 255 }, footStyles: { fillColor: ROSA, textColor: CIRUELA }, alternateRowStyles: { fillColor: [253, 247, 250] }, showFoot: 'lastPage', rowPageBreak: 'avoid', ...o }); y = d.lastAutoTable.finalY; };
  const titulo = t => { if (y > 240) { d.addPage(); y = 8; } d.setTextColor(...CIRUELA).setFont('helvetica', 'bold').setFontSize(13).text(t, M, y + 10); y += 13; };
  const nota = t => { d.setTextColor(...GRIS).setFont('helvetica', 'normal').setFontSize(10).text(t, M, y + 4); y += 6; };
  const der = (...c) => Object.fromEntries(c.map(i => [i, { halign: 'right' }]));
  // Los títulos y totales de las columnas de números también van a la derecha.
  const alinear = (...c) => h => { if (h.section !== 'body' && c.includes(h.column.index)) h.cell.styles.halign = 'right'; };

  const iva = suma(v, x => x.iva), fee = suma(v, x => x.fee), ga = suma(gastos, g => g.monto);
  const resumen = filas => { tabla({ theme: 'plain', columnStyles: { 0: { cellWidth: 62 }, 1: { fontStyle: 'bold' } }, body: filas.filter(Boolean) }); y += 5; };
  const porGrupo = (a, k, monto) => Object.entries(a.reduce((t, x) => ({ ...t, [x[k]]: (t[x[k]] || 0) + x[monto] }), {})).map(([n, x]) => [n, pesos(x)]);

  if (que.includes('Ventas')) titulo('Ventas');
  if (que.includes('Ventas') && !v.length) nota('No hay ventas en este periodo.');
  else if (que.includes('Ventas')) {
    resumen([
      ['Ventas', `${cuantas(v)} por ${pesos(suma(v, x => x.price))}`], ...porGrupo(v, 'pay', 'price').map(([n, x]) => [`Pagado con ${n.toLowerCase()}`, x]),
      ...(costos ? [['Costo de lo vendido', pesos(suma(v, x => x.costoVenta))], iva && ['IVA de la venta', pesos(iva)], fee && ['Comisión de la máquina', pesos(fee)], ga && ['Gastos del negocio', pesos(ga)], ['Ganancia', pesos(suma(v, x => x.win) - ga)]] : []),
    ]);
    const con = (a, b) => costos ? [...a, ...b] : a;
    tabla({ head: [con(['Fecha', 'Prenda', 'Color', 'Talla', 'Pago', 'Precio'], ['Costo', 'Ganancia'])], columnStyles: der(5, 6, 7), didParseCell: alinear(5, 6, 7),
      body: v.map(x => con([fecha(x.at), limpio(x.p.name), limpio(x.p.color), talla(x.size), x.pay, pesos(x.price)], [pesos(x.costoVenta), pesos(x.win)])),
      foot: [con(['Total', '', '', '', '', pesos(suma(v, x => x.price))], [pesos(suma(v, x => x.costoVenta)), pesos(suma(v, x => x.win))])] });
  }

  if (que.includes('Gastos')) titulo('Gastos');
  if (que.includes('Gastos') && !gastos.length) nota('No hay gastos en este periodo.');
  else if (que.includes('Gastos')) {
    resumen([['Total gastado', pesos(ga)], ...porGrupo(gastos, 'tipo', 'monto')]);
    tabla({ head: [['Fecha', 'Tipo', 'Detalle', 'Monto']], columnStyles: der(3), didParseCell: alinear(3), body: [...gastos].reverse().map(g => [fecha(g.at), g.tipo, limpio(g.detalle), pesos(g.monto)]), foot: [['Total', '', '', pesos(ga)]] });
  }

  if (que.includes('Stock')) titulo('Stock');
  if (que.includes('Stock') && !stock.length) nota('No hay prendas en stock.');
  else if (que.includes('Stock')) {
    resumen([['Prendas en stock', String(suma(stock, p => p.n))], costos && ['Lo que costó ese stock', pesos(suma(stock, p => p.costo))], ['Si se vende todo a su precio', pesos(suma(stock, p => p.n * vale(p)))]]);
    tabla({ head: [['Prenda', 'Color', 'Tipo', 'Tallas', 'Quedan', 'Precio']], columnStyles: der(4, 5), didParseCell: alinear(4, 5),
      body: stock.map(p => [limpio(p.name), limpio(p.color), p.cat, p.detalle, p.n, pesos(vale(p))]), foot: [['Total', '', '', '', suma(stock, p => p.n), '']] });
    if (res.length) {
      titulo('Reservas');
      tabla({ head: [['Prenda', 'Color', 'Talla', 'Clienta', 'Desde', 'Hasta', 'Abonó']], columnStyles: der(6), didParseCell: alinear(6), body: res.map(r => { const p = items.find(p => p.id === r.pid); return [limpio(p.name), limpio(p.color), talla(r.size), limpio(r.who), fecha(r.at), r.vence ? fecha(r.vence + 'T00:00') : '', r.abono ? pesos(r.abono) : '']; }) });
      nota('Las prendas reservadas también están contadas en el stock.');
    }
  }

  const n = d.getNumberOfPages();
  for (let i = 1; i <= n; i++) d.setPage(i).setTextColor(...GRIS).setFont('helvetica', 'normal').setFontSize(8).text(`Página ${i} de ${n}`, W - M, d.internal.pageSize.getHeight() - 8, { align: 'right' });
  return d.output('blob');
}

// ---------- Excel ----------
// Recibe las tablas completas. Cada hoja lleva una fila por dato, para filtrar y sumar.
export async function excel(r, tallas, { que, desde, hasta, costos }) {
  const { default: escribir } = await import('./vendor/excel.js?v=20261223013440');
  const P = Object.fromEntries(r.prendas.map(p => [p.id, p])), L = Object.fromEntries(r.lotes.map(l => [l.id, l])), quien = Object.fromEntries(r.miembros.map(m => [m.user_id, m.nombre]));
  // Excel no guarda zona horaria: se escribe la hora de Chile tal como se ve en el celular.
  const dia = t => { const x = new Date(t); return new Date(x - x.getTimezoneOffset() * 6e4); };
  const T = (header, value, width = 14) => ({ header, value, width, type: String });
  const N = (header, value, width = 12) => ({ header, value, width, type: Number });
  const C = (header, value, width = 14) => ({ header, value, width, type: Number, format: '"$"#,##0' });
  const K = (...c) => ({ ...C(...c), costo: true }); // costos y ganancias: van solo si se piden
  const F = (header, value) => ({ header, value: x => dia(value(x)), width: 18, type: Date, format: 'dd-mm-yyyy hh:mm' });
  const D = (header, value) => ({ header, value: x => value(x) && new Date(value(x)), width: 12, type: Date, format: 'dd-mm-yyyy' }); // solo el día
  const hoja = (sheet, filas, todas, cols = todas.filter(c => costos || !c.costo)) => ({ sheet, stickyRowsCount: 1, columns: cols.map(c => ({ width: c.width })), data: [
    cols.map(c => ({ value: c.header, type: String, fontWeight: 'bold', color: '#ffffff', backgroundColor: '#4a1238' })),
    ...filas.map(x => cols.map(c => { const v = c.value(x); return v == null || v === '' ? null : { value: v, type: c.type, ...(c.format && { format: c.format }) }; })),
  ] });
  const prenda = id => [T('Prenda', x => P[id(x)].nombre, 28), T('Color', x => P[id(x)].color), T('Tipo', x => P[id(x)].categoria, 16)];
  const antes = k => (a, b) => a[k] < b[k] ? -1 : 1;
  const cuenta = v => parts({ price: v.precio, cost: v.costo, doc: v.documento, fee: Number(v.comision), formal: v.formal });

  const entre = (a, k) => a.filter(x => { const t = +new Date(k === 'fecha' ? x[k] + 'T00:00' : x[k]); return t >= desde && t < hasta; }); // solo el periodo elegido

  const reservadas = {}, stock = {};
  for (const x of r.reservas) reservadas[x.prenda_id + x.talla] = (reservadas[x.prenda_id + x.talla] || 0) + 1;
  for (const l of r.lotes) { const s = stock[l.prenda_id + l.talla] ??= { id: l.prenda_id, talla: l.talla, quedan: 0, costo: 0 }; s.quedan += l.quedan; s.costo += l.quedan * l.costo; }
  const filasStock = Object.values(stock).sort((a, b) => P[a.id].nombre.localeCompare(P[b.id].nombre, 'es') || P[a.id].color.localeCompare(P[b.id].color, 'es') || tallas.indexOf(a.talla) - tallas.indexOf(b.talla));
  const ventas = [...r.ventas].sort(antes('vendida_en')), numero = {};
  for (const v of ventas) numero[v.grupo || v.id] ??= Object.keys(numero).length + 1; // las prendas de una misma venta llevan el mismo número
  const cambiadas = new Set(ventas.map(v => v.cambio_de));
  const venta = [...prenda(v => v.prenda_id), T('Talla', v => talla(v.talla), 8), T('Pago', v => v.pago), C('Precio', v => v.precio), K('Costo', v => Math.round(cuenta(v).cost)), K('IVA', v => Math.round(cuenta(v).iva)), K('Comisión', v => Math.round(cuenta(v).fee)), K('Ganancia', v => Math.round(cuenta(v).win)), T('Vendió', v => quien[v.vendida_por])];

  const hojas = {
    Ventas: () => [
      hoja('Ventas', entre(ventas.filter(v => !v.devuelta_en), 'vendida_en'), [N('N° venta', v => numero[v.grupo || v.id], 10), F('Fecha', v => v.vendida_en), ...venta, T('Cambio', v => v.cambio_de && 'Sí', 9)]),
      hoja('Devoluciones', entre(ventas.filter(v => v.devuelta_en), 'devuelta_en'), [F('Devuelta', v => v.devuelta_en), F('Vendida', v => v.vendida_en), T('Motivo', v => cambiadas.has(v.id) ? 'Cambio' : 'Devolución'), ...venta]),
    ],
    Gastos: () => [
      hoja('Gastos', entre(r.gastos, 'fecha').sort(antes('fecha')), [D('Fecha', g => g.fecha), T('Tipo', g => g.tipo, 18), T('Detalle', g => g.detalle, 30), C('Monto', g => g.monto), T('Anotó', g => quien[g.creado_por])]),
    ],
    Stock: () => [
      hoja('Stock', filasStock, [...prenda(s => s.id), T('Talla', s => talla(s.talla), 8), N('Quedan', s => s.quedan), N('Reservadas', s => reservadas[s.id + s.talla] || 0), C('Precio de venta', s => P[s.id].oferta || P[s.id].precio, 16), K('Costo total', s => s.costo)]),
      hoja('Reservas', [...r.reservas].sort(antes('creada_en')), [F('Fecha', x => x.creada_en), ...prenda(x => x.prenda_id), T('Talla', x => talla(x.talla), 8), T('Clienta', x => x.clienta, 22), T('Teléfono', x => x.telefono), C('Abonó', x => x.abono || null), D('Guardar hasta', x => x.vence)]),
      hoja('Compras', [...r.lotes].sort(antes('creado_en')), [F('Fecha', l => l.creado_en), ...prenda(l => l.prenda_id), T('Talla', l => talla(l.talla), 8), N('Llegaron', l => l.cantidad), N('Quedan', l => l.quedan), K('Costo c/u', l => l.costo), T('Documento', l => l.documento), T('Ingresó', l => quien[l.creado_por])]),
      hoja('Correcciones', [...r.correcciones].sort(antes('hecha_en')), [F('Fecha', c => c.hecha_en), ...prenda(c => L[c.lote_id].prenda_id), T('Talla', c => talla(L[c.lote_id].talla), 8), N('Quedaban', c => c.quedan_antes), N('Quedaron', c => c.quedan_despues), K('Costo antes', c => c.costo_antes), K('Costo después', c => c.costo_despues), T('Corrigió', c => quien[c.hecha_por])]),
    ],
  };
  return escribir(que.flatMap(q => hojas[q]())).toBlob();
}
