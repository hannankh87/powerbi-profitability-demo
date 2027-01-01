# Power BI build guide: StoreProfit Kit demo

The web demo and this Power BI build use the same rules, so the numbers should match to the cent. Data: `StoreProfit_Demo_Data_Northfield_Goods.xlsx` (fictional store, invented numbers).

## 1. Tables

| Table | One row per | Key columns |
|---|---|---|
| products | product | sku, category, price, cost_per_item_in_shopify |
| orders | order | order_id, order_date, sales_channel, shipping_charged, shipping_label_cost, payment_fees, packaging_cost |
| order_lines | item line in an order | order_id, line_no, sku, quantity, line_gross, line_discount, unit_cost_shopify, unit_cost_supplier |
| refunds | refunded line | order_id, line_no, quantity, refund_amount, restocked, return_label_cost |
| ad_spend | day, platform and channel | date, platform, attributed_channel, spend |
| supplier_costs | invoice price change | sku, valid_from, unit_cost |
| fixed_costs | month and cost item | month, item, amount |

## 2. Power Query steps (on order_lines)

1. Merge `orders` on order_id; keep order_date, sales_channel and the four order-level amounts.
2. Add `line_net = line_gross - line_discount`, then `order_net` = sum of line_net per order (Group By, then merge back).
3. Add `share = line_net / order_net` and four allocated columns: `alloc_shipping_charged`, `alloc_label_cost`, `alloc_fees`, `alloc_packaging` (each order amount × share).
4. Merge `refunds` on order_id + line_no; add `refund_amount`, `refunded_qty`, `return_label_cost` (0 when no refund) and `restocked_qty` (refunded_qty when restocked = "Yes", else 0).
5. Add `MonthKey = Date.StartOfMonth([order_date])`. In `ad_spend` add the same from `date`; in `fixed_costs` turn `month` into a date.

## 3. Model

- A `Date` table (one row per day, 2026) with `MonthKey`; a `Channel` table with the four sales channels.
- Relationships (single direction): Date → order_lines[order_date], Date → ad_spend[date]; Channel → order_lines[sales_channel], Channel → ad_spend[attributed_channel]; products → order_lines[sku]; a Month table (or Date[MonthKey]) → fixed_costs.
- No relationship between ad_spend and products. Ads reach products through the measure below.

## 4. Measures (DAX)

```DAX
Gross Sales = SUM ( order_lines[line_gross] )
Discounts = SUM ( order_lines[line_discount] )
Refunds = SUM ( order_lines[refund_amount] )
Net Sales = [Gross Sales] - [Discounts] - [Refunds]
Shipping Charged = SUM ( order_lines[alloc_shipping_charged] )
Revenue = [Net Sales] + [Shipping Charged]

Product Cost =
SUMX ( order_lines, ( order_lines[quantity] - order_lines[restocked_qty] ) * order_lines[unit_cost_supplier] )
Product Cost (Shopify field) =
SUMX ( order_lines, ( order_lines[quantity] - order_lines[restocked_qty] ) * order_lines[unit_cost_shopify] )
Cost Missing From Shopify = [Product Cost] - [Product Cost (Shopify field)]

Shipping Labels = SUM ( order_lines[alloc_label_cost] )
Return Postage = SUM ( order_lines[return_label_cost] )
Payment Fees = SUM ( order_lines[alloc_fees] )
Packaging = SUM ( order_lines[alloc_packaging] )

-- Ads are spent per day and channel. Each product gets a share of its month and channel's ads,
-- in proportion to its net sales there.
Ad Spend =
SUMX (
    CROSSJOIN ( VALUES ( 'Date'[MonthKey] ), VALUES ( Channel[Channel] ) ),
    VAR NetHere = [Net Sales]
    VAR NetCell = CALCULATE ( [Net Sales], REMOVEFILTERS ( products ) )
    VAR AdsCell = CALCULATE ( SUM ( ad_spend[spend] ) )
    RETURN DIVIDE ( NetHere, NetCell ) * AdsCell
)

Profit After Ads =
[Revenue] - [Product Cost] - [Shipping Labels] - [Return Postage]
    - [Payment Fees] - [Packaging] - [Ad Spend]
Profit Margin = DIVIDE ( [Profit After Ads], [Revenue] )

Fixed Costs =
IF ( NOT ISFILTERED ( products ) && NOT ISFILTERED ( Channel ), SUM ( fixed_costs[amount] ) )
Net Profit = IF ( NOT ISBLANK ( [Fixed Costs] ), [Profit After Ads] - [Fixed Costs] )

Gross Margin (Shopify view) = DIVIDE ( [Net Sales] - [Product Cost (Shopify field)], [Net Sales] )
Gross Margin (real cost) = DIVIDE ( [Net Sales] - [Product Cost], [Net Sales] )
Return Rate = DIVIDE ( SUM ( order_lines[refunded_qty] ), SUM ( order_lines[quantity] ) )
Revenue per $1 of Ads = DIVIDE ( [Revenue], [Ad Spend] )
```

## 5. Report pages (same as the web demo)

1. **Where the money goes:** cards (Revenue, Profit After Ads, Profit Margin, Ad Spend, Net Profit), a waterfall from Gross Sales to Profit After Ads, revenue by month with Profit Margin as a line.
2. **Products:** table by product with a bar for Profit After Ads, Revenue, Profit Margin, Return Rate; conditional colour red below zero.
3. **Channels and ads:** a card per channel, a 100% stacked bar of what each $100 pays for, Ad Spend by month with Revenue per $1 of Ads.
4. **Cost check:** products where supplier_costs has more than one row, the two Gross Margin measures by month, and Cost Missing From Shopify.

Slicers: month range, Channel, products[category].

## 6. Numbers to check your build against (all of 2026, no filters)

| Measure | Expected |
|---|---|
| Gross Sales | $479,890.00 |
| Discounts | $16,177.65 |
| Refunds | $30,729.05 |
| Revenue | $451,581.50 |
| Product Cost | $177,417.40 |
| Product Cost (Shopify field) | $170,751.70 |
| Shipping Labels | $47,571.55 |
| Return Postage | $3,606.74 |
| Payment Fees | $16,967.58 |
| Packaging | $6,666.77 |
| Ad Spend | $106,430.63 |
| Profit After Ads | $92,920.83 |
| Fixed Costs | $25,648.00 |
| Net Profit | $67,272.83 |
| Profit Margin | 20.6% |
| Gross Margin (Shopify view / real cost) | 60.6% / 59.0% |
| Stoneware Dinner Set: Revenue, Profit After Ads | $50,535.75, -$595.41 |
| Facebook & Instagram: Revenue, Ad Spend, Profit After Ads | $97,991.77, $47,264.78, -$8,327.24 |
