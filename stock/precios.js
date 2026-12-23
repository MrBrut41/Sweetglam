// Cálculo de precios, IVA y ganancia. Todo en pesos.
export const parts = x => {
  const iva = x.formal ? x.price - x.price / 1.19 : 0;
  const cost = x.formal && x.doc === 'factura' ? x.cost / 1.19 : x.cost; // con factura se recupera el IVA de la compra
  const fee = x.price * x.fee / 100;
  return { iva, cost, fee, win: x.price - iva - cost - fee };
};

// Lo que se cobra hoy: el precio de oferta, si tiene.
export const vale = p => p.oferta || p.price;

export function suggest(c, cost, cat, doc, pct) {
  if (!cost) return 0;
  const p = (pct ?? c.pct[cat]) / 100;
  let x = c.formal && doc === 'factura' ? cost / 1.19 : cost;
  x = c.mode === 'recargo' ? x * (1 + p) : x / (1 - Math.min(p, .95));
  if (c.formal) x *= 1.19;
  x = Math.round(x);
  if (c.round === '990') return Math.ceil((x + 10) / 1000) * 1000 - 10;
  return c.round === 'cerrado' ? Math.ceil(x / 1000) * 1000 : x;
}

// % real de una venta: sobre el costo (recargo) o sobre la venta (margen).
export const real = (c, win, cost, net) => { const b = c.mode === 'recargo' ? cost : net; return b > 0 ? Math.round(win / b * 100) : 0; };
