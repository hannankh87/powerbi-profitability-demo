// StoreProfit Kit demo: profit calculations. Same logic in the browser and in Node.
(function (root) {
  function idx(fields) { const o = {}; fields.forEach((f, i) => o[f] = i); return o; }
  function sumRows(rows, I) {
    const t = {units:0,orders:0,gross:0,disc:0,refund:0,ship_in:0,cogs:0,cogs_shop:0,ship_out:0,ret_label:0,fees:0,pack:0,units_ret:0};
    for (const r of rows) for (const k in t) t[k] += r[I[k]];
    return t;
  }
  function finish(t, ad, fixed) {
    t.ads = ad || 0; t.fixed = fixed || 0;
    t.net = t.gross - t.disc - t.refund;              // net product sales
    t.revenue = t.net + t.ship_in;                    // what the customer paid you, after refunds
    t.gp_shop = t.net - t.cogs_shop;                  // gross profit as Shopify shows it
    t.gp = t.net - t.cogs;                            // gross profit at supplier cost
    t.var_costs = t.cogs + t.ship_out + t.ret_label + t.fees + t.pack;
    t.contrib_pre_ads = t.revenue - t.var_costs;
    t.contrib = t.contrib_pre_ads - t.ads;            // contribution profit after ads
    t.profit = t.contrib - t.fixed;                   // net profit after fixed costs
    t.margin = t.revenue ? t.contrib / t.revenue : 0;
    t.margin_shop = t.net ? t.gp_shop / t.net : 0;
    t.ret_rate = t.units ? t.units_ret / t.units : 0;
    t.mer = t.ads ? t.revenue / t.ads : 0;
    return t;
  }
  function model(data) {
    const I = idx(data.fields);
    const prod = {}; data.products.forEach(p => prod[p.sku] = p);
    const adMap = {}; data.ads.forEach(([m, ch, v]) => adMap[m + "|" + ch] = v);
    const fixMap = {}; data.fixed.forEach(([m, v]) => fixMap[m] = v);
    const channels = [...new Set(data.rows.map(r => r[1]))];
    const cats = [...new Set(data.products.map(p => p.cat))];
    function filt(f) {
      return data.rows.filter(r => r[0] >= f.from && r[0] <= f.to &&
        (f.ch === "All" || r[1] === f.ch) && (f.cat === "All" || prod[r[2]].cat === f.cat));
    }
    // Ad spend for a month x channel is shared across products by their net sales share in that cell.
    function adsFor(rows, f) {
      const cell = {}; // m|ch -> net of all products (category filter ignored for the denominator)
      for (const r of data.rows) {
        if (r[0] < f.from || r[0] > f.to) continue;
        const k = r[0] + "|" + r[1];
        cell[k] = (cell[k] || 0) + r[I.gross] - r[I.disc] - r[I.refund];
      }
      let a = 0;
      for (const r of rows) {
        const k = r[0] + "|" + r[1];
        const n = r[I.gross] - r[I.disc] - r[I.refund];
        if (cell[k] > 0) a += (adMap[k] || 0) * n / cell[k];
      }
      return a;
    }
    function fixedFor(f) {
      if (f.ch !== "All" || f.cat !== "All") return 0; // fixed costs only at store level
      let s = 0; for (let m = f.from; m <= f.to; m++) s += fixMap[m] || 0; return s;
    }
    function totals(f) { const rows = filt(f); return finish(sumRows(rows, I), adsFor(rows, f), fixedFor(f)); }
    function monthly(f) {
      const out = [];
      for (let m = f.from; m <= f.to; m++) out.push(Object.assign({m}, totals(Object.assign({}, f, {from:m, to:m}))));
      return out;
    }
    function byKey(f, keyFn, labelFn) {
      const rows = filt(f), g = {};
      for (const r of rows) (g[keyFn(r)] = g[keyFn(r)] || []).push(r);
      return Object.keys(g).map(k => Object.assign({key:k, label:labelFn(k)}, finish(sumRows(g[k], I), adsFor(g[k], f), 0)));
    }
    const products = f => byKey(f, r => r[2], k => prod[k].name).map(p => Object.assign(p, {cat: prod[p.key].cat})).sort((a,b) => b.contrib - a.contrib);
    const byChannel = f => byKey(f, r => r[1], k => k).sort((a,b) => b.revenue - a.revenue);
    function costDrift() {
      const by = {}; data.supplier_costs.forEach(c => (by[c.sku] = by[c.sku] || []).push(c));
      return Object.keys(by).filter(s => by[s].length > 1).map(s => {
        const c = by[s].sort((a,b) => a.valid_from < b.valid_from ? -1 : 1);
        const last = c[c.length-1];
        return {sku:s, name:prod[s].name, shopify:prod[s].cost_shopify, supplier:+last.unit_cost,
                since:last.valid_from, change:(+last.unit_cost / prod[s].cost_shopify - 1)};
      }).sort((a,b) => b.change - a.change);
    }
    function insights(f) {
      const ps = products(f), t = totals(f), ch = byChannel(f), out = [];
      const losers = ps.filter(p => p.contrib < 0 && p.revenue > 0);
      if (losers.length) {
        const w = losers.sort((a,b) => a.contrib - b.contrib)[0];
        out.push({title:`${w.label} loses money`, text:`It brings in ${fmt$(w.revenue)} but ends at ${fmt$(w.contrib)} after product cost, shipping, returns and ads. ${pct(w.ret_rate)} of units come back.`});
      }
      const gap = t.margin_shop - (t.net ? t.gp / t.net : 0);
      const cd = costDrift();
      if (gap > 0.003 && cd.length) out.push({title:"Some product costs in Shopify are out of date", text:`${cd[0].name} now costs $${cd[0].supplier.toFixed(2)} from the supplier, but Shopify still uses $${cd[0].shopify.toFixed(2)}. ${cd.length} products are affected, hiding ${fmt$(t.cogs - t.cogs_shop)} of cost.`});
      const worstCh = ch.filter(c => c.revenue > 0).sort((a,b) => a.margin - b.margin)[0];
      if (worstCh && ch.length > 1) out.push({title:`${worstCh.label} has the thinnest margin`, text:(worstCh.margin < 0 ? `It loses ${pct(-worstCh.margin)} of its revenue once ads are paid` : `It keeps ${pct(worstCh.margin)} of revenue after ads`) + `, against ${pct(t.margin)} kept by the whole store. Ad spend there: ${fmt$(worstCh.ads)}.`});
      return out.slice(0, 3);
    }
    return {totals, monthly, products, byChannel, costDrift, insights, channels, cats};
  }
  function fmt$(v) { const s = Math.abs(v) >= 1e6 ? (Math.abs(v)/1e6).toFixed(2) + "M" : Math.abs(v) >= 1e4 ? (Math.abs(v)/1e3).toFixed(1) + "K" : Math.round(Math.abs(v)).toLocaleString("en-US"); return (v < 0 ? "-$" : "$") + s; }
  function pct(v) { return (v * 100).toFixed(1) + "%"; }
  const api = {model, fmt$, pct};
  if (typeof module !== "undefined") module.exports = api; else root.StoreProfit = api;
})(this);
