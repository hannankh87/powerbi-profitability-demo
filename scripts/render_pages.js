// Render each demo page (default filters: all of 2026) to SVG files; PNGs made with cairosvg.
// Usage: node scripts/render_pages.js <demo_dir>
const path = require("path"), fs = require("fs");
const dir = process.argv[2];
const S = require(path.join(dir, "web/calcs.js")), Ch = require(path.join(dir, "web/charts.js"));
const data = JSON.parse(fs.readFileSync(path.join(dir, "data/demo_data.json")));
const M = S.model(data);
const shots = [["overview", {from:1,to:12,ch:"All",cat:"All"}, "1-profit-overview"],
  ["products", {from:1,to:12,ch:"All",cat:"All"}, "2-products"],
  ["channels", {from:1,to:12,ch:"All",cat:"All"}, "3-channels-and-ads"],
  ["costcheck", {from:1,to:12,ch:"All",cat:"All"}, "4-cost-check"],
  ["overview", {from:10,to:12,ch:"Facebook & Instagram",cat:"All"}, "5-filtered-facebook-q4"]];
for (const [p, f, name] of shots) fs.writeFileSync(path.join(dir, "screenshots", name + ".svg"), Ch.renderPage(S, p, M, f));
console.log("ok");
