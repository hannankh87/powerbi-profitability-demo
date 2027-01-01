"""Fictional Shopify store data for the StoreProfit Kit demo.

Northfield Goods is an invented home-and-kitchen store. Every product, order,
price and cost here is made up (seeded random numbers). No client or real store data.
Run: python3 -I scripts/generate_data.py <output_dir>
"""
import csv, json, math, random, sys, datetime as dt
from pathlib import Path

OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("data")
OUT.mkdir(parents=True, exist_ok=True)
rng = random.Random(20270101)

# sku, name, category, price, unit cost Jan, weight_kg, base popularity, return rate
PRODUCTS = [
    ('NG-K01', 'Stoneware Dinner Set (16 pc)', 'Kitchen', 129.0, 51.2, 7.5, 1.3, 0.16),
    ('NG-K02', 'Walnut Serving Board', 'Kitchen', 58.0, 21.9, 1.6, 1.1, 0.03),
    ('NG-K03', 'Enamel Dutch Oven 5L', 'Kitchen', 119.0, 57.5, 6.0, 0.7, 0.04),
    ('NG-K04', 'Linen Tea Towels (set of 3)', 'Kitchen', 26.0, 7.8, 0.3, 1.6, 0.02),
    ('NG-K05', 'Glass Storage Jars (set of 4)', 'Kitchen', 42.0, 15.0, 2.4, 1.0, 0.06),
    ('NG-K06', 'Ceramic Pour-Over Set', 'Kitchen', 48.0, 18.1, 1.2, 0.8, 0.03),
    ('NG-B01', 'Waffle Bath Towel Set', 'Bath', 64.0, 23.8, 1.8, 1.2, 0.04),
    ('NG-B02', 'Bamboo Bath Mat', 'Bath', 34.0, 11.9, 1.1, 0.9, 0.03),
    ('NG-B03', 'Stone Soap Dish', 'Bath', 18.0, 5.1, 0.4, 1.1, 0.02),
    ('NG-B04', 'Cotton Bathrobe', 'Bath', 79.0, 33.8, 1.3, 0.7, 0.09),
    ('NG-C01', 'Soy Candle - Cedar', 'Candles', 32.0, 8.5, 0.5, 1.7, 0.02),
    ('NG-C02', 'Soy Candle - Fig', 'Candles', 32.0, 8.5, 0.5, 1.5, 0.02),
    ('NG-C03', 'Reed Diffuser', 'Candles', 38.0, 11.2, 0.6, 1.0, 0.03),
    ('NG-C04', 'Candle Trio Gift Box', 'Candles', 74.0, 27.5, 1.5, 0.8, 0.03),
    ('NG-T01', 'Linen Throw Blanket', 'Textiles', 98.0, 38.8, 1.4, 1.2, 0.05),
    ('NG-T02', 'Wool Cushion Cover', 'Textiles', 39.0, 13.1, 0.4, 1.1, 0.04),
    ('NG-T03', 'Linen Table Runner', 'Textiles', 36.0, 11.2, 0.4, 0.8, 0.03),
    ('NG-T04', 'Chunky Knit Pouf', 'Textiles', 145.0, 78.8, 4.8, 0.45, 0.19),
    ('NG-K07', 'Linen Napkins (set of 4)', 'Kitchen', 34.0, 10.0, 0.4, 0.9, 0.02),
    ('NG-G02', 'Hostess Gift Bundle', 'Gifts', 68.0, 26.2, 1.9, 0.7, 0.03),
    ('NG-G03', 'Mini Candle Sampler', 'Gifts', 22.0, 6.9, 0.3, 1.2, 0.02),
    ('NG-G04', 'Recipe Journal', 'Gifts', 24.0, 6.2, 0.5, 0.6, 0.01),
]
# Supplier price rises that were never updated in Shopify's "Cost per item" field
COST_DRIFT = {  # sku: (from month, new cost)
    "NG-T01": (8, 48.0),   # linen throw: supplier +24% from August
    "NG-K01": (6, 60.0),   # dinner set: +15% from June
    "NG-C01": (9, 10.4),    # candles: wax price rise from September
    "NG-C02": (9, 10.4),
}
CHANNELS = [  # name, share Jan, share Dec drift
    ("Online Store", 0.58, 0.50),
    ("Facebook & Instagram", 0.18, 0.28),
    ("Shop app", 0.14, 0.14),
    ("Market stalls (POS)", 0.10, 0.08),
]
YEAR = 2026
SEASON = [0.78, 0.74, 0.86, 0.88, 0.95, 0.90, 0.88, 0.95, 1.00, 1.08, 1.45, 1.70]

def unit_cost(sku, month, base):
    d = COST_DRIFT.get(sku)
    return d[1] if d and month >= d[0] else base

def ship_cost(weight, channel):
    if channel == "Market stalls (POS)" or weight == 0:
        return 0.0
    return round(5.20 + 1.85 * weight + rng.uniform(-0.6, 0.6), 2)

products = [dict(sku=p[0], product=p[1], category=p[2], price=p[3], unit_cost_jan=p[4],
                 weight_kg=p[5], popularity=p[6], return_rate=p[7]) for p in PRODUCTS]
pops = [p["popularity"] for p in products]

orders, lines, refunds = [], [], []
oid = 10001
start = dt.date(YEAR, 1, 1)
for d in range(365):
    day = start + dt.timedelta(days=d)
    m = day.month
    t = d / 364
    growth = 1 + 0.35 * t  # revenue grows through the year
    weekday = 1.12 if day.weekday() in (5, 6) else 0.96
    n = max(0, int(rng.gauss(12 * SEASON[m-1] * growth * weekday, 2.5)))
    ch_w = [c[1] + (c[2]-c[1]) * t for c in CHANNELS]
    for _ in range(n):
        ch = rng.choices([c[0] for c in CHANNELS], ch_w)[0]
        k = 1 if rng.random() < 0.62 else rng.choice([2, 2, 3])
        picks = rng.choices(products, pops, k=k)
        disc_rate = 0.0
        code = ""
        r = rng.random()
        promo = (m == 11 and 20 <= day.day <= 30)
        if promo and r < 0.75:
            disc_rate, code = 0.25, "BLACKFRIDAY25"
        elif ch == "Facebook & Instagram" and r < 0.45:
            disc_rate, code = 0.15, "WELCOME15"
        elif r < 0.12:
            disc_rate, code = 0.10, "NEWSLETTER10"
        gross = 0.0
        weight = 0.0
        olines = []
        for p in picks:
            q = 1 if rng.random() < 0.85 else 2
            gross += p["price"] * q
            weight += p["weight_kg"] * q
            olines.append((p, q))
        discount = round(gross * disc_rate, 2)
        subtotal = gross - discount
        ship_charged = 0.0 if (subtotal >= 75 or ch == "Market stalls (POS)") else 6.95
        sc = ship_cost(weight, ch)
        if ch == "Market stalls (POS)":
            gw = "POS card reader"
        else:
            gw = rng.choices(["Shopify Payments", "PayPal", "Shop Pay Installments"], [0.72, 0.20, 0.08])[0]
        total = subtotal + ship_charged
        if gw == "PayPal":
            fee = total * 0.0349 + 0.49
        elif gw == "POS card reader":
            fee = total * 0.027
        elif gw == "Shop Pay Installments":
            fee = total * 0.059 + 0.30
        else:
            fee = total * 0.029 + 0.30
        name = f"#{oid}"
        orders.append(dict(order_id=name, order_date=day.isoformat(), sales_channel=ch,
                           payment_gateway=gw, discount_code=code, gross_sales=round(gross, 2),
                           discounts=discount, shipping_charged=ship_charged,
                           shipping_label_cost=sc, payment_fees=round(fee, 2),
                           packaging_cost=0.0 if ch == "Market stalls (POS)" else 1.40,
                           total_paid=round(total, 2)))
        for i, (p, q) in enumerate(olines, 1):
            ln_gross = p["price"] * q
            ln_disc = round(ln_gross * disc_rate, 2)
            lines.append(dict(order_id=name, line_no=i, order_date=day.isoformat(), sku=p["sku"],
                              quantity=q, unit_price=p["price"], line_gross=ln_gross,
                              line_discount=ln_disc,
                              unit_cost_shopify=p["unit_cost_jan"],
                              unit_cost_supplier=unit_cost(p["sku"], m, p["unit_cost_jan"])))
            rr = p["return_rate"] * (1.6 if ch == "Facebook & Instagram" else 1.0)
            if rng.random() < rr and d < 358:
                rd = day + dt.timedelta(days=rng.randint(5, 21))
                if rd.year == YEAR:
                    restock = p["sku"] not in ("NG-K01",)  # dinner sets arrive broken, not resaleable
                    refunds.append(dict(order_id=name, line_no=i, sku=p["sku"], refund_date=rd.isoformat(),
                                        quantity=q, refund_amount=round(ln_gross - ln_disc, 2),
                                        reason=("Arrived damaged" if not restock else rng.choice(
                                            ["Changed mind", "Not as expected", "Wrong size", "Arrived damaged"])),
                                        restocked="No" if not restock else "Yes",
                                        return_label_cost=round(6.5 + 1.2 * p["weight_kg"], 2)))
        oid += 1

# Daily ad spend by platform (Meta grows faster than sales)
ads = []
for d in range(365):
    day = start + dt.timedelta(days=d)
    m = day.month; t = d / 364
    s = SEASON[m-1]
    meta = max(0, rng.gauss(108 * s * (1 + 1.6 * t), 12))
    goog = max(0, rng.gauss(70 * s * (1 + 0.30 * t), 7))
    ads.append(dict(date=day.isoformat(), platform="Meta Ads", attributed_channel="Facebook & Instagram", spend=round(meta * 0.62, 2)))
    ads.append(dict(date=day.isoformat(), platform="Meta Ads", attributed_channel="Online Store", spend=round(meta * 0.38, 2)))
    ads.append(dict(date=day.isoformat(), platform="Google Ads", attributed_channel="Online Store", spend=round(goog, 2)))

fixed = [dict(month=f"{YEAR}-{m:02d}", item=i, amount=a) for m in range(1, 13)
         for i, a in [("Shopify plan", 105.0), ("Apps and email tool", 214.0),
                      ("Part-time packer", 1450.0 if m < 11 else 2100.0), ("Market stall fees", 260.0)]]

cost_hist = []
for p in products:
    cost_hist.append(dict(sku=p["sku"], valid_from=f"{YEAR}-01-01", unit_cost=p["unit_cost_jan"], source="Supplier invoice"))
    if p["sku"] in COST_DRIFT:
        mm, c = COST_DRIFT[p["sku"]]
        cost_hist.append(dict(sku=p["sku"], valid_from=f"{YEAR}-{mm:02d}-01", unit_cost=c, source="Supplier invoice"))

def write(name, rows):
    with open(OUT / name, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader(); w.writerows(rows)

prod_rows = [dict(sku=p["sku"], product=p["product"], category=p["category"], price=p["price"],
                  cost_per_item_in_shopify=p["unit_cost_jan"], weight_kg=p["weight_kg"]) for p in products]
write("products.csv", prod_rows)
write("orders.csv", orders)
write("order_lines.csv", lines)
write("refunds.csv", refunds)
write("ad_spend.csv", ads)
write("supplier_costs.csv", cost_hist)
write("fixed_costs.csv", fixed)
print(len(orders), "orders", len(lines), "lines", len(refunds), "refunds")
