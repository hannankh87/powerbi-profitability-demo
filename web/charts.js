// StoreProfit Kit demo: report pages drawn as SVG (1280 x 720), like Power BI report pages.
(function (root) {
  const C = {bg:"#F5F1EA", card:"#FDFBF7", ink:"#25231F", muted:"#5E5A52", line:"#E4DDD0",
    green:"#2D5F4F", amber:"#B07A3C", red:"#A63D2F", slate:"#8FB0A3", tan:"#D5C3A5", wash:"#F0EADF"};
  const FONT = "Inter, 'Segoe UI', Arial, sans-serif";
  const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const esc = s => String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  let S; // StoreProfit api (fmt$, pct)
  const t = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${o.size||13}" font-weight="${o.w||400}" fill="${o.fill||C.ink}" text-anchor="${o.a||"start"}"${o.extra||""}>${esc(s)}</text>`;
  const rect = (x, y, w, h, fill, o = {}) => `<rect x="${x}" y="${y}" width="${Math.max(0,w)}" height="${Math.max(0,h)}" fill="${fill}" rx="${o.rx||0}"${o.stroke?` stroke="${o.stroke}"`:""}>${o.title?`<title>${esc(o.title)}</title>`:""}</rect>`;
  const card = (x, y, w, h) => rect(x, y, w, h, C.card, {rx:10, stroke:C.line});
  function wrap(text, max) { const words = text.split(" "), out = []; let l = ""; for (const w of words) { if ((l + " " + w).trim().length > max) { out.push(l.trim()); l = w; } else l += " " + w; } if (l.trim()) out.push(l.trim()); return out; }
  function niceMax(v) { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }
  const k$ = v => S.fmt$(v);
  function header(title, sub, f) {
    const range = f.from === f.to ? MON[f.from-1] : `${MON[f.from-1]} to ${MON[f.to-1]}`;
    const scope = [range + " 2026", f.ch === "All" ? "all channels" : f.ch, f.cat === "All" ? "all categories" : f.cat].join(" · ");
    return t(24, 38, title, {size:22, w:700}) + t(24, 58, sub, {size:12, fill:C.muted}) +
      t(1256, 38, "Northfield Goods", {size:13, w:700, a:"end"}) + t(1256, 58, "Fictional store, invented data · " + scope, {size:11, fill:C.muted, a:"end"});
  }
  function kpi(x, y, w, label, value, note, tone) {
    return card(x, y, w, 96) + t(x+16, y+26, label, {size:12, fill:C.muted, w:700}) +
      t(x+16, y+60, value, {size:26, w:700, fill: tone === "bad" ? C.red : C.ink}) + t(x+16, y+82, note, {size:11, fill:C.muted});
  }
  // ---------- Page 1: profit overview ----------
  function overview(M, f) {
    const T = M.totals(f), mo = M.monthly(f), ins = M.insights(f);
    let s = header("Where the money goes", "From what customers paid to what the store keeps", f);
    const storeLevel = f.ch === "All" && f.cat === "All";
    const g = 12, w = (1232 - 4 * g) / 5; let x = 24; const y = 76;
    s += kpi(x, y, w, "REVENUE", k$(T.revenue), "After discounts and refunds, plus shipping"); x += w + g;
    s += kpi(x, y, w, "PROFIT AFTER ADS", k$(T.contrib), "After product, shipping, fees, returns, ads", T.contrib < 0 ? "bad" : ""); x += w + g;
    s += kpi(x, y, w, "PROFIT MARGIN", S.pct(T.margin), "Profit after ads, as a share of revenue", T.margin < 0 ? "bad" : ""); x += w + g;
    s += kpi(x, y, w, "AD SPEND", k$(T.ads), T.ads ? `$${T.mer.toFixed(2)} of revenue per $1 of ads` : "No ad spend in this selection"); x += w + g;
    s += kpi(x, y, w, storeLevel ? "NET PROFIT" : "NET PROFIT", storeLevel ? k$(T.profit) : "Store only", storeLevel ? `After ${k$(T.fixed)} of fixed costs` : "Fixed costs are store-wide only", storeLevel && T.profit < 0 ? "bad" : "");
    // waterfall
    const wx = 24, wy = 186, ww = 780, wh = 296; s += card(wx, wy, ww, wh) + t(wx+16, wy+26, "From revenue to profit", {size:14, w:700});
    const steps = [["Product sales", T.gross, "total"], ["Discounts", -T.disc], ["Refunds", -T.refund], ["Shipping charged", T.ship_in], ["Product cost", -T.cogs], ["Shipping labels", -T.ship_out], ["Returns postage", -T.ret_label], ["Payment fees", -T.fees], ["Packaging", -T.pack], ["Ads", -T.ads], ["Profit after ads", T.contrib, "total"]];
    let r0 = 0, lowest = 0, highest = 0;
    steps.forEach(([, v, kind]) => { r0 = kind === "total" ? v : r0 + v; lowest = Math.min(lowest, r0); highest = Math.max(highest, r0); });
    const maxV = Math.max(highest, 1) * 1.08, minV = lowest < 0 ? lowest * 1.15 : 0;
    const px = wx + 20, pw = ww - 40, py = wy + 48, ph = wh - 100;
    const bw = pw / steps.length; let run = 0;
    const Y = v => py + ph - ((v - minV) / (maxV - minV)) * ph;
    s += `<line x1="${px}" x2="${px+pw}" y1="${Y(0)}" y2="${Y(0)}" stroke="${C.line}"/>`;
    steps.forEach(([lab, v, kind], i) => {
      let top, bot, fill;
      if (kind === "total") { top = Math.max(v, 0); bot = Math.min(v, 0); fill = v < 0 ? C.red : C.green; run = v; }
      else { const a = run, b = run + v; top = Math.max(a, b); bot = Math.min(a, b); fill = v < 0 ? C.tan : C.slate; run = b; }
      const bx = px + i * bw + 6;
      s += rect(bx, Y(top), bw - 12, Math.max(1, Y(bot) - Y(top)), fill, {rx:2, title:`${lab}: ${k$(v)}`});
      const lbl = (v < 0 ? "-" : "") + k$(Math.abs(v));
      if (kind === "total" && v < 0) s += t(bx + (bw-12)/2, Y(bot) + 14, lbl, {size:10.5, a:"middle", fill:C.red, w:700});
      else s += t(bx + (bw-12)/2, Y(top) - 6, lbl, {size:10.5, a:"middle", fill: kind === "total" ? C.ink : C.muted, w: kind === "total" ? 700 : 400});
      wrap(lab, 11).forEach((ln, j) => s += t(bx + (bw-12)/2, py + ph + 24 + j*13, ln, {size:10.5, a:"middle", fill:C.muted}));
    });
    // insights
    const ix = 816, iy = 186, iw = 440, ih = 296; s += card(ix, iy, iw, ih) + rect(ix, iy, 6, ih, C.amber, {rx:3});
    s += t(ix+22, iy+28, "Three things to look at", {size:14, w:700});
    let yy = iy + 56;
    (ins.length ? ins : [{title:"Nothing stands out", text:"No product or channel loses money in this selection."}]).forEach((n, i) => {
      s += t(ix+22, yy, `${i+1}. ${n.title}`, {size:12.5, w:700});
      wrap(n.text, 62).forEach((ln, j) => s += t(ix+38, yy + 18 + j*16, ln, {size:12, fill:C.muted}));
      yy += 30 + wrap(n.text, 62).length * 16;
    });
    // monthly
    const mx = 24, my = 494, mw = 1232, mh = 206; s += card(mx, my, mw, mh);
    s += t(mx+16, my+24, "Revenue by month, and how much of it the store keeps", {size:14, w:700});
    s += rect(mx+mw-330, my+14, 12, 12, C.slate) + t(mx+mw-312, my+24, "Revenue", {size:11, fill:C.muted});
    s += `<line x1="${mx+mw-240}" x2="${mx+mw-220}" y1="${my+20}" y2="${my+20}" stroke="${C.amber}" stroke-width="3"/>` + t(mx+mw-214, my+24, "Profit margin after ads (right axis)", {size:11, fill:C.muted});
    const cx = mx + 60, cw = mw - 120, cy = my + 40, ch = mh - 72;
    const rMax = niceMax(Math.max(...mo.map(m => m.revenue), 1));
    const rawMin = Math.min(0, ...mo.map(m => m.margin)), rawMax = Math.max(0.3, ...mo.map(m => m.margin));
    const mStep = [0.05, 0.1, 0.2, 0.25, 0.5].find(st => Math.ceil(rawMax / st) - Math.floor(rawMin / st) <= 4) || 0.5;
    const mMin = Math.floor(rawMin / mStep) * mStep, mMax = mMin + 4 * mStep;
    const bW = cw / mo.length;
    for (let gI = 0; gI <= 4; gI++) { const yv = cy + ch - gI * ch / 4; s += `<line x1="${cx}" x2="${cx+cw}" y1="${yv}" y2="${yv}" stroke="${C.line}"/>` + t(cx-8, yv+4, k$(rMax * gI / 4), {size:10, a:"end", fill:C.muted}); s += t(cx+cw+8, yv+4, Math.round((mMin + mStep*gI) * 100) + "%", {size:10, fill:C.muted}); }
    let pts = [];
    mo.forEach((m, i) => {
      const h = m.revenue / rMax * ch, bx = cx + i * bW + bW * 0.2;
      s += rect(bx, cy + ch - h, bW * 0.6, h, C.slate, {rx:2, title:`${MON[m.m-1]}: revenue ${k$(m.revenue)}, margin ${S.pct(m.margin)}`});
      s += t(bx + bW*0.3, cy + ch + 16, MON[m.m-1], {size:10.5, a:"middle", fill:C.muted});
      pts.push([bx + bW*0.3, cy + ch - (m.margin - mMin) / (mMax - mMin) * ch]);
    });
    s += `<polyline points="${pts.map(p => p.join(",")).join(" ")}" fill="none" stroke="${C.amber}" stroke-width="3"/>`;
    pts.forEach((p, i) => s += `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${C.amber}"><title>${MON[mo[i].m-1]}: ${S.pct(mo[i].margin)}</title></circle>`);
    return s;
  }
  // ---------- Page 2: products ----------
  function products(M, f) {
    const P = M.products(f);
    let s = header("Profit by product", "After product cost, shipping, payment fees, returns and a fair share of ads", f);
    const x = 24, y = 76, w = 1232, h = 624; s += card(x, y, w, h);
    const cols = {name:x+16, bar:x+300, barW:470, rev:x+880, mar:x+990, ret:x+1100, flag:x+1216};
    const hy = y + 26;
    s += t(cols.name, hy, "Product", {size:11, w:700, fill:C.muted}) + t(cols.bar, hy, "Profit after ads", {size:11, w:700, fill:C.muted}) +
      t(cols.rev, hy, "Revenue", {size:11, w:700, fill:C.muted, a:"end"}) + t(cols.mar, hy, "Margin", {size:11, w:700, fill:C.muted, a:"end"}) +
      t(cols.ret, hy, "Returned", {size:11, w:700, fill:C.muted, a:"end"}) + t(cols.flag, hy, "Look at", {size:11, w:700, fill:C.muted, a:"end"});
    const n = P.length || 1, rowH = Math.min(26, (h - 50) / n);
    const maxAbs = Math.max(1, ...P.map(p => Math.abs(p.contrib)));
    const neg = P.some(p => p.contrib < 0); const minV = Math.min(0, ...P.map(p => p.contrib));
    const span = Math.max(...P.map(p => p.contrib), 0) - minV || 1;
    const zeroX = cols.bar + (-minV / span) * cols.barW;
    P.forEach((p, i) => {
      const ry = y + 44 + i * rowH, mid = ry + rowH / 2 + 4;
      if (i % 2) s += rect(x+8, ry, w-16, rowH, C.wash, {rx:4});
      const bad = p.contrib < 0, warn = !bad && (p.ret_rate > 0.08 || p.margin < 0.08);
      s += t(cols.name, mid, p.label, {size:12, w: bad ? 700 : 400, fill: bad ? C.red : C.ink});
      const bx0 = zeroX, bx1 = cols.bar + ((p.contrib - minV) / span) * cols.barW;
      s += rect(Math.min(bx0, bx1), ry + 5, Math.abs(bx1 - bx0), rowH - 10, bad ? C.red : C.green, {rx:2, title:`${p.label}: ${k$(p.contrib)} profit after ads`});
      s += t(bad ? Math.min(bx0,bx1) - 6 : Math.max(bx0,bx1) + 6, mid, k$(p.contrib), {size:11, fill: bad ? C.red : C.muted, a: bad ? "end" : "start"});
      s += t(cols.rev, mid, k$(p.revenue), {size:12, a:"end"}) + t(cols.mar, mid, S.pct(p.margin), {size:12, a:"end", fill: bad ? C.red : C.ink}) +
        t(cols.ret, mid, S.pct(p.ret_rate), {size:12, a:"end", fill: p.ret_rate > 0.08 ? C.red : C.ink});
      if (bad) s += t(cols.flag, mid, "Losing money", {size:11, w:700, a:"end", fill:C.red});
      else if (warn) s += t(cols.flag, mid, p.ret_rate > 0.08 ? "High returns" : "Thin margin", {size:11, w:700, a:"end", fill:C.amber});
    });
    if (neg) s += `<line x1="${zeroX}" x2="${zeroX}" y1="${y+34}" y2="${y+44+n*rowH}" stroke="${C.muted}" stroke-dasharray="3 3"/>`;
    return s;
  }
  // ---------- Page 3: channels and ads ----------
  function channels(M, f) {
    const CH = M.byChannel(Object.assign({}, f, {ch:"All"})), mo = M.monthly(f);
    let s = header("Channels and ads", "Which sales channels keep money once ads, fees and shipping are paid", f);
    const w = 299, g = 12; let x = 24; const y = 76;
    CH.forEach(c => {
      const sel = f.ch === "All" || f.ch === c.label;
      s += card(x, y, w, 150) + (sel ? "" : rect(x, y, w, 150, "#FDFBF7", {rx:10}));
      s += t(x+16, y+26, c.label, {size:13, w:700, fill: sel ? C.ink : C.muted});
      s += t(x+16, y+64, k$(c.contrib), {size:26, w:700, fill: c.contrib < 0 ? C.red : (sel ? C.ink : C.muted)});
      s += t(x+16, y+84, "profit after ads", {size:11, fill:C.muted});
      s += t(x+16, y+110, `Revenue ${k$(c.revenue)}`, {size:12, fill:C.muted}) + t(x+w-16, y+110, `Ads ${k$(c.ads)}`, {size:12, fill:C.muted, a:"end"});
      s += t(x+16, y+132, `Margin ${S.pct(c.margin)}`, {size:12, w:700, fill: c.margin < 0 ? C.red : C.green});
      x += w + g;
    });
    // cost split per channel (100% bars)
    const bx = 24, by = 238, bw = 610, bh = 462; s += card(bx, by, bw, bh) + t(bx+16, by+26, "What each $100 of revenue pays for", {size:14, w:700});
    const parts = [["Product cost", c => c.cogs, C.tan], ["Shipping and returns", c => c.ship_out + c.ret_label, "#C9B48F"], ["Fees and packaging", c => c.fees + c.pack, C.slate], ["Ads", c => c.ads, C.amber], ["Kept as profit", c => c.contrib, C.green]];
    let lx = bx + 16; parts.forEach(p => { s += rect(lx, by+42, 11, 11, p[2]) + t(lx + 16, by+52, p[0], {size:10.5, fill:C.muted}); lx += 34 + p[0].length * 6.6; });
    const rowH = 82; CH.forEach((c, i) => {
      const ry = by + 80 + i * rowH; s += t(bx+16, ry, c.label, {size:12, w:700});
      let cx = bx + 16; const full = bw - 32;
      const tot = parts.slice(0,4).reduce((a, p) => a + p[1](c), 0) + Math.max(0, c.contrib);
      const scale = full / Math.max(tot, c.revenue, 1);
      parts.forEach(p => { const v = p[1](c); if (v <= 0) return; const ww = v * scale; s += rect(cx, ry + 10, ww, 26, p[2], {title:`${c.label}, ${p[0]}: $${(v / c.revenue * 100).toFixed(1)} of each $100`}); if (ww > 34) s += t(cx + ww/2, ry + 28, "$" + Math.round(v / c.revenue * 100), {size:11, a:"middle", fill: p[2] === C.green || p[2] === C.amber ? "#FFFFFF" : C.ink, w:700}); cx += ww; });
      if (c.contrib < 0) s += t(bx+16, ry + 56, `Costs are higher than revenue: every $100 of sales loses $${Math.round(-c.contrib / c.revenue * 100)}.`, {size:11.5, fill:C.red, w:700});
    });
    // monthly ads vs revenue
    const mx = 646, my = 238, mw = 610, mh = 462; s += card(mx, my, mw, mh) + t(mx+16, my+26, "Ad spend by month and revenue per $1 of ads", {size:14, w:700});
    s += rect(mx+16, my+42, 11, 11, C.amber) + t(mx+32, my+52, "Ad spend", {size:10.5, fill:C.muted});
    s += `<line x1="${mx+110}" x2="${mx+130}" y1="${my+48}" y2="${my+48}" stroke="${C.green}" stroke-width="3"/>` + t(mx+136, my+52, "Revenue per $1 of ads (right axis)", {size:10.5, fill:C.muted});
    const cx = mx + 60, cw = mw - 120, cy = my + 76, chh = mh - 120;
    const aMax = niceMax(Math.max(...mo.map(m => m.ads), 1)), rMax = Math.ceil((Math.max(...mo.map(m => m.mer), 1) + 0.5) / 4) * 4;
    for (let gI = 0; gI <= 4; gI++) { const yv = cy + chh - gI*chh/4; s += `<line x1="${cx}" x2="${cx+cw}" y1="${yv}" y2="${yv}" stroke="${C.line}"/>` + t(cx-8, yv+4, k$(aMax*gI/4), {size:10, a:"end", fill:C.muted}) + t(cx+cw+8, yv+4, "$" + (rMax*gI/4).toFixed(1), {size:10, fill:C.muted}); }
    const bW = cw / mo.length; const pts = [];
    mo.forEach((m, i) => { const h = m.ads / aMax * chh, x0 = cx + i*bW + bW*0.2; s += rect(x0, cy+chh-h, bW*0.6, h, C.amber, {rx:2, title:`${MON[m.m-1]}: ads ${k$(m.ads)}, $${m.mer.toFixed(2)} revenue per $1`}); s += t(x0+bW*0.3, cy+chh+16, MON[m.m-1], {size:10.5, a:"middle", fill:C.muted}); if (m.ads > 0) pts.push([x0+bW*0.3, cy+chh-m.mer/rMax*chh]); });
    if (pts.length) s += `<polyline points="${pts.map(p=>p.join(",")).join(" ")}" fill="none" stroke="${C.green}" stroke-width="3"/>` + pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${C.green}"/>`).join("");
    if (!pts.length) s += t(mx + mw/2, my + mh/2, "No ad spend for this channel", {size:13, a:"middle", fill:C.muted});
    return s;
  }
  // ---------- Page 4: cost check ----------
  function costcheck(M, f) {
    const D = M.costDrift(), mo = M.monthly(Object.assign({}, f, {ch: f.ch, cat: f.cat})), T = M.totals(f);
    let s = header("Cost check", "Shopify's Cost per item field against the supplier's latest invoices", f);
    const x = 24, y = 76, w = 600, h = 300; s += card(x, y, w, h) + t(x+16, y+26, "Products whose cost went up but Shopify was not updated", {size:14, w:700});
    const cols = [x+16, x+300, x+400, x+490, x+584];
    ["Product", "In Shopify", "Supplier now", "Since", "Change"].forEach((hd, i) => s += t(cols[i], y+56, hd, {size:11, w:700, fill:C.muted, a: i ? "end" : "start"}));
    D.forEach((d, i) => { const ry = y + 84 + i * 34; if (i % 2 === 0) s += rect(x+8, ry-20, w-16, 30, C.wash, {rx:4});
      s += t(cols[0], ry, d.name, {size:12.5}) + t(cols[1], ry, "$" + d.shopify.toFixed(2), {size:12.5, a:"end"}) + t(cols[2], ry, "$" + d.supplier.toFixed(2), {size:12.5, a:"end", w:700}) +
        t(cols[3], ry, MON[+d.since.slice(5,7)-1] + " " + d.since.slice(0,4), {size:12.5, a:"end"}) + t(cols[4], ry, "+" + S.pct(d.change), {size:12.5, a:"end", fill:C.red, w:700}); });
    s += t(x+16, y+h-20, "Source: supplier_costs.csv (one row per invoice price change).", {size:11, fill:C.muted});
    // impact card
    const ix = 636, iw = 620; s += card(ix, y, iw, h) + rect(ix, y, 6, h, C.amber, {rx:3});
    s += t(ix+24, y+32, "What it changes", {size:14, w:700});
    s += t(ix+24, y+84, k$(T.cogs - T.cogs_shop), {size:34, w:700, fill:C.red}) + t(ix+24, y+108, "of product cost missing from Shopify's own margin figures in this selection", {size:12, fill:C.muted});
    s += t(ix+24, y+156, S.pct(T.margin_shop), {size:26, w:700}) + t(ix+150, y+156, "gross margin Shopify shows", {size:12, fill:C.muted});
    s += t(ix+24, y+196, S.pct(T.net ? T.gp / T.net : 0), {size:26, w:700, fill:C.green}) + t(ix+150, y+196, "gross margin at real supplier cost", {size:12, fill:C.muted});
    wrap("Gross margin also leaves out shipping, fees, returns and ads. After all of them the store keeps " + S.pct(T.margin) + " of revenue.", 82).forEach((ln, j) => s += t(ix+24, y+236 + j*16, ln, {size:12, fill:C.muted}));
    // monthly margin lines
    const mx = 24, my = 388, mw = 1232, mh = 312; s += card(mx, my, mw, mh) + t(mx+16, my+26, "Gross margin by month: Shopify's figure against the real one", {size:14, w:700});
    s += `<line x1="${mx+16}" x2="${mx+36}" y1="${my+46}" y2="${my+46}" stroke="${C.slate}" stroke-width="3"/>` + t(mx+42, my+50, "Shopify Cost per item", {size:10.5, fill:C.muted});
    s += `<line x1="${mx+190}" x2="${mx+210}" y1="${my+46}" y2="${my+46}" stroke="${C.red}" stroke-width="3"/>` + t(mx+216, my+50, "Supplier invoice cost", {size:10.5, fill:C.muted});
    const cx = mx + 60, cw = mw - 100, cy = my + 70, chh = mh - 110;
    const vals = mo.flatMap(m => [m.margin_shop, m.net ? m.gp / m.net : 0]);
    const lo = Math.floor(Math.min(...vals) * 20) / 20, hi = Math.ceil(Math.max(...vals) * 20) / 20 + (Math.ceil(Math.max(...vals) * 20) / 20 - Math.floor(Math.min(...vals) * 20) / 20 < 0.1 ? 0.05 : 0);
    const Yv = v => cy + chh - (v - lo) / (hi - lo) * chh, step = cw / Math.max(1, mo.length - 1);
    for (let v = lo; v <= hi + 1e-9; v += 0.05) { const yv = Yv(v); s += `<line x1="${cx}" x2="${cx+cw}" y1="${yv}" y2="${yv}" stroke="${C.line}"/>` + t(cx-8, yv+4, Math.round(v * 100) + "%", {size:10, a:"end", fill:C.muted}); }
    const line = (fn, col) => { const p = mo.map((m, i) => [cx + i*step, Yv(fn(m))]); return `<polyline points="${p.map(q=>q.join(",")).join(" ")}" fill="none" stroke="${col}" stroke-width="3"/>` + p.map((q, i) => `<circle cx="${q[0]}" cy="${q[1]}" r="3.5" fill="${col}"><title>${MON[mo[i].m-1]}: ${S.pct(fn(mo[i]))}</title></circle>`).join(""); };
    s += line(m => m.margin_shop, C.slate) + line(m => m.net ? m.gp / m.net : 0, C.red);
    mo.forEach((m, i) => s += t(cx + i*step, cy + chh + 18, MON[m.m-1], {size:10.5, a:"middle", fill:C.muted}));
    return s;
  }
  const PAGES = {overview, products, channels, costcheck};
  function renderPage(api, page, M, f) {
    S = api;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720" role="img" aria-label="${esc(page)} page"><rect width="1280" height="720" fill="${C.bg}"/>${PAGES[page](M, f)}</svg>`;
  }
  const api = {renderPage, pages:Object.keys(PAGES)};
  if (typeof module !== "undefined") module.exports = api; else root.StoreProfitCharts = api;
})(this);
