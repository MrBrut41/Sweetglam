// Todo lo que habla con Supabase. El resto de la app solo usa lo que se exporta aquí.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js?v=20261223013440';

export const configurada = Boolean(SUPABASE_URL && SUPABASE_KEY);
const sb = configurada ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { detectSessionInUrl: false } }) : null;

const SIN_RED = 'Sin conexión. No se confirmó el cambio: revisa internet y vuelve a tocar el botón.';

function revisar({ data, error }) {
  if (!error) return data;
  // P0001 y 42501 traen mensajes escritos por nosotros en la base de datos.
  if (error.code === 'P0001' || error.code === '42501') throw new Error(error.message.replace(' en talla Única', ''));
  if (/fetch|network|load failed|abort/i.test(error.message || '')) throw new Error(SIN_RED);
  console.error(error);
  throw new Error('No se pudo guardar. Revisa los datos e intenta de nuevo.');
}

export const alCambiarSesion = fn => sb.auth.onAuthStateChange((evento, sesion) => fn(evento, sesion));
export const salir = () => sb.auth.signOut({ scope: 'local' });

export async function entrar(email, password) {
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (!error) return;
  if (error.status === 400) throw new Error('El correo o la clave no coinciden.');
  if (error.status === 429) throw new Error('Muchos intentos seguidos. Espera unos minutos.');
  throw new Error('No se pudo entrar. Revisa internet e intenta de nuevo.');
}

// Supabase entrega como máximo 1.000 filas por consulta, así que se piden por páginas.
async function todo(tabla, orden, filtro = q => q) {
  const filas = [];
  for (let desde = 0; ; desde += 1000) {
    const q = filtro(sb.from(tabla).select('*')).order(orden, { ascending: false }).order('id').range(desde, desde + 999);
    const pagina = revisar(await q);
    filas.push(...pagina);
    if (pagina.length < 1000) return filas;
  }
}

export const urlFoto = ruta => sb.storage.from('fotos').getPublicUrl(ruta).data.publicUrl;

export async function cargar(userId) {
  const [yo, aj, cats, cols, prendas, lotes, ventas, reservas, gastos] = await Promise.all([
    sb.from('miembros').select('*').eq('user_id', userId).maybeSingle().then(revisar),
    sb.from('ajustes').select('*').maybeSingle().then(revisar),
    sb.from('categorias').select('*').order('orden').then(revisar),
    sb.from('colores').select('*').order('creado_en').then(revisar),
    todo('prendas', 'creada_en'), todo('lotes', 'creado_en'),
    todo('ventas', 'vendida_en', q => q.is('devuelta_en', null)), todo('reservas', 'creada_en'), todo('gastos', 'creado_en'),
  ]);
  if (!yo) return null; // la cuenta existe, pero nadie le dio acceso
  return {
    yo: { nombre: yo.nombre, total: yo.rol === 'total' },
    cfg: { mode: aj.modo, round: aj.redondeo, fee: Number(aj.comision), formal: aj.formal, pct: Object.fromEntries(cats.map(c => [c.nombre, c.pct])) },
    colores: Object.fromEntries(cols.map(c => [c.nombre, c.tono])),
    items: prendas.map(p => ({ id: p.id, name: p.nombre, cat: p.categoria, color: p.color, price: p.precio, oferta: p.oferta, fotos: p.fotos, web: p.publicada })),
    lots: lotes.map(l => ({ id: l.id, pid: l.prenda_id, size: l.talla, left: l.quedan, cost: l.costo, doc: l.documento, at: Date.parse(l.creado_en) })),
    sales: ventas.map(v => ({ id: v.id, pid: v.prenda_id, size: v.talla, price: v.precio, cost: v.costo, doc: v.documento, pay: v.pago, fee: Number(v.comision), formal: v.formal, grupo: v.grupo || v.id, cambio: v.cambio_de, at: Date.parse(v.vendida_en) })),
    res: reservas.map(r => ({ id: r.id, pid: r.prenda_id, size: r.talla, who: r.clienta, fono: r.telefono, abono: r.abono, vence: r.vence, at: Date.parse(r.creada_en) })),
    // La fecha del gasto es un día, sin hora: se toma a las 00:00 de este celular.
    gastos: gastos.map(g => ({ id: g.id, tipo: g.tipo, detalle: g.detalle, monto: g.monto, fecha: g.fecha, at: new Date(g.fecha + 'T00:00').getTime() })),
  };
}

export const rpc = async (nombre, args) => revisar(await sb.rpc(nombre, args));

// Las prendas que se crearon en esos ingresos.
export const prendasDe = async ingresos => [...new Set(revisar(await sb.from('lotes').select('prenda_id').in('ingreso', ingresos)).map(l => l.prenda_id))];

export async function subirFoto(blob) {
  const ruta = crypto.randomUUID() + '.jpg';
  const { error } = await sb.storage.from('fotos').upload(ruta, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (error) { console.error(error); throw new Error('No se pudo subir la foto. Revisa internet e intenta de nuevo.'); }
  return ruta;
}
export const borrarFotos = async rutas => { if (rutas.length) await sb.storage.from('fotos').remove(rutas).catch(() => {}); };

export async function respaldo() {
  const r = { fecha: new Date().toISOString() };
  for (const [t, o] of [['prendas', 'creada_en'], ['lotes', 'creado_en'], ['ventas', 'vendida_en'], ['reservas', 'creada_en'], ['correcciones', 'hecha_en'], ['gastos', 'creado_en'], ['ajustes', 'id']]) r[t] = await todo(t, o);
  r.categorias = revisar(await sb.from('categorias').select('*'));
  r.miembros = revisar(await sb.from('miembros').select('*'));
  r.colores = revisar(await sb.from('colores').select('*'));
  return r;
}
