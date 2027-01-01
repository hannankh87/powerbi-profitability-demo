"""Aggregate the fictional Northfield Goods exports into the demo's data file.
Rules (same as the Power BI measures in the guide):
- Order-level amounts (shipping charged, label cost, payment fees, packaging) are split
  across the order's lines by each line's share of net line value.
- Refunds count in the month of the original order.
- Refunded units that were restocked give their cost back; units not restocked do not.
- True COGS uses supplier invoice costs by month; "Shopify COGS" uses the Cost per item field.
Run: python3 -I scripts/build_demo_json.py <data_dir> <out_json>
"""
import csv, json, sys
from collections import defaultdict
from pathlib import Path
D = Path(sys.argv[1]); OUT = Path(sys.argv[2])
rd = lambda n: list(csv.DictReader(open(D / n)))
products = {p["sku"]: p for p in rd("products.csv")}
orders = {o["order_id"]: o for o in rd("orders.csv")}
lines = rd("order_lines.csv")
refunds = defaultdict(list)
for r in rd("refunds.csv"):
    refunds[(r["order_id"], r["line_no"])].append(r)
by_order = defaultdict(list)
for l in lines:
    by_order[l["order_id"]].append(l)
F = ["units","orders","gross","disc","refund","ship_in","cogs","cogs_shop","ship_out","ret_label","fees","pack","units_ret"]
agg = defaultdict(lambda: defaultdict(float))
cost_lookup = {}
for oid, ls in by_order.items():
    o = orders[oid]; m = int(o["order_date"][5:7]); ch = o["sales_channel"]
    nets = [float(l["line_gross"]) - float(l["line_discount"]) for l in ls]
    tot = sum(nets) or 1
    for l, net in zip(ls, nets):
        sh = net / tot
        k = (m, ch, l["sku"]); a = agg[k]
        q = int(l["quantity"]); uc = float(l["unit_cost_supplier"]); us = float(l["unit_cost_shopify"])
        a["units"] += q; a["orders"] += sh
        a["gross"] += float(l["line_gross"]); a["disc"] += float(l["line_discount"])
        a["ship_in"] += float(o["shipping_charged"]) * sh
        a["ship_out"] += float(o["shipping_label_cost"]) * sh
        a["fees"] += float(o["payment_fees"]) * sh
        a["pack"] += float(o["packaging_cost"]) * sh
        a["cogs"] += q * uc; a["cogs_shop"] += q * us
        for r in refunds.get((oid, l["line_no"]), []):
            rq = int(r["quantity"])
            a["refund"] += float(r["refund_amount"]); a["units_ret"] += rq
            a["ret_label"] += float(r["return_label_cost"])
            if r["restocked"] == "Yes":
                a["cogs"] -= rq * uc; a["cogs_shop"] -= rq * us
            else:
                pass
ads = defaultdict(float)
for r in rd("ad_spend.csv"):
    ads[(int(r["date"][5:7]), r["attributed_channel"])] += float(r["spend"])
fixed = defaultdict(float)
for r in rd("fixed_costs.csv"):
    fixed[int(r["month"][5:7])] += float(r["amount"])
rows = [[k[0], k[1], k[2]] + [round(agg[k][f], 2) for f in F] for k in sorted(agg)]
out = dict(store="Northfield Goods (fictional store, invented data)", year=2026, fields=["m","ch","sku"]+F,
           rows=rows,
           products=[dict(sku=s, name=p["product"], cat=p["category"], price=float(p["price"]), cost_shopify=float(p["cost_per_item_in_shopify"])) for s,p in products.items()],
           supplier_costs=rd("supplier_costs.csv"),
           ads=[[m, ch, round(v, 2)] for (m, ch), v in sorted(ads.items())],
           fixed=[[m, round(v, 2)] for m, v in sorted(fixed.items())])
OUT.write_text(json.dumps(out, separators=(",", ":")))
print(OUT, OUT.stat().st_size, "bytes", len(rows), "rows")
