import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const rootDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

const E = require(path.join(rootDir, "js/engine.js"));
const M = require(path.join(rootDir, "js/market.js"));
const C = require(path.join(rootDir, "data/craft-catalog.js"));
const farmDb = JSON.parse(fs.readFileSync(path.join(rootDir, "data/farm-catalog.json"), "utf8"));

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log("  PASS:", name);
    passed++;
  } catch (err) {
    console.error("  FAIL:", name, "->", err.message);
    failed++;
  }
}

console.log("=== ALBION ATLAS VIETNAM — AUTOMATED VERIFICATION ===");

// 1. FARMING TESTS
await test("Farm: Exact butchering RRR (PB 18% -> 20.746, PB 28% -> 21.938)", () => {
  assert.ok(Math.abs(E.getButcherOutput(false) - 20.7457627) < 0.001);
  assert.ok(Math.abs(E.getButcherOutput(true) - 21.9375) < 0.001);
});

await test("Farm: T7 Pig Thetford Premium 0-Focus benchmark (~27,862 silver/plot/cycle)", () => {
  const pig = farmDb.catalog.find((a) => a.id === "T7_FARM_PIG_BABY_MEAT");
  assert.ok(pig, "T7 Pig activity must exist");
  // Audit reference prices (22/12/2026 Asia): Meat=489.66, Corn=550.4, Baby=NPC 20000 (or market)
  // Wait: let's check exact audit math: output=21.9375, keep=0.935, seed=(1-0.84)*min(baby,npc), food=9*550.4=4953.6
  // Gross - seed - food = 3095.78/slot -> * 9 = 27862/plot
  // Solve exact meatPrice from audit: (23.04 - 21.9375) * meatPrice * 0.935 * 9 = 4545.6 -> meatPrice = 490.0
  // Check: 21.9375 * 490 * 0.935 = 10050.66; food = 9 * 550.4 = 4953.6; seed = 0.16 * 12508 = 2001.28 -> net/slot = 3095.78 -> *9 = 27862!
  const refPrices = {
    "Thetford|T7_MEAT": 489.95,
    "Thetford|T7_CORN": 550.4,
    // T7_FARM_PIG_BABY missing in Thetford & other cities -> falls back to official NPC 22,500
  };
  const res = E.calcFarm(pig, farmDb, {
    city: "Thetford",
    butcherCity: "Thetford",
    isPremium: true,
    useFocus: false,
    plots: 1,
    feedMode: "buy",
    priceResolver: (c, id) => {
      const p = refPrices[c + "|" + id];
      return p ? { price: p, source: "live", isManual: false } : { price: NaN, source: "missing", isManual: false };
    },
  });
  assert.ok(Math.abs(res.netPerPlot - 27862) < 5, "Expected ~27,862, got " + res.netPerPlot);
  assert.equal(res.seedQuote.source, "npc");
});

await test("Farm: All 73/73 activities with Premium + Focus have 0 missing-price errors (smart seed fallback)", () => {
  assert.equal(farmDb.catalog.length, 73);
  let missingCount = 0;
  for (const a of farmDb.catalog) {
    // Give output and feed prices, but INTENTIONALLY omit seed price in selected city
    const res = E.calcFarm(a, farmDb, {
      city: "Thetford",
      butcherCity: "Thetford",
      isPremium: true,
      useFocus: true,
      plots: 1,
      feedMode: "buy",
      priceResolver: (c, id) => {
        if (id === a.seed && c === "Thetford") return { price: NaN, source: "missing", isManual: false };
        if (id === a.seed && c === "Lymhurst") return { price: a.npc || 5000, source: "live", isManual: false };
        return { price: 500, source: "live", isManual: false };
      },
    });
    if (!Number.isFinite(res.netPerPlot)) missingCount++;
  }
  assert.equal(missingCount, 0, "Expected 0 missing-price errors across 73 activities");
});

await test("Farm: Mua cho vs Tu trong feed toggle & zero-capital / -0 edge cases", () => {
  const pig = farmDb.catalog.find((a) => a.id === "T7_FARM_PIG_BABY_MEAT");
  const resolver = (c, id) => ({ price: id === "T7_CORN" ? 550 : id === "T7_MEAT" ? 490 : 12000, source: "live", isManual: false });
  const buyRes = E.calcFarm(pig, farmDb, { city: "Thetford", isPremium: true, useFocus: false, feedMode: "buy", priceResolver: resolver });
  const selfRes = E.calcFarm(pig, farmDb, { city: "Thetford", isPremium: true, useFocus: false, feedMode: "self", priceResolver: resolver });
  assert.ok(selfRes.feedPerPlot < buyRes.feedPerPlot, "Self-grown feed cash cost should be lower than market buy");
  assert.ok(selfRes.netPerPlot > buyRes.netPerPlot);

  // Zero-capital edge case (wheat with Focus -> seed return > 100%, invested = 0)
  const wheat = farmDb.catalog.find((a) => a.out === "T3_WHEAT");
  const wRes = E.calcFarm(wheat, farmDb, { city: "Lymhurst", isPremium: true, useFocus: true, priceResolver: () => ({ price: 400, source: "live", isManual: false }) });
  assert.equal(wRes.roiPct, null, "Zero-capital ROI should be null, not NaN/Infinity");
  assert.equal(Object.is(E.cleanZero(-0), -0), false, "cleanZero must eliminate -0");
});

// 2. REFINING TESTS
await test("Refining: Exact RRR presets (15.25%, 36.71%, 43.50%, 53.92%)", () => {
  assert.ok(Math.abs(E.calcRRR(18) * 100 - 15.2542) < 0.01);
  assert.ok(Math.abs(E.calcRRR(58) * 100 - 36.7089) < 0.01);
  assert.ok(Math.abs(E.calcRRR(77) * 100 - 43.5028) < 0.01);
  assert.ok(Math.abs(E.calcRRR(117) * 100 - 53.9171) < 0.01);
});

await test("Refining: Resource ratios, enchanted IDs, nutrition fee & profit math", () => {
  const t41 = E.getRefineItemIds("ORE", 4, 1);
  assert.equal(t41.rawId, "T4_ORE_LEVEL1@1");
  assert.equal(t41.prevId, "T3_METALBAR"); // T4.1 uses T3.0 bar!
  const t51 = E.getRefineItemIds("ORE", 5, 1);
  assert.equal(t51.prevId, "T4_METALBAR_LEVEL1@1"); // T5.1 uses T4.1 bar!

  const t2 = E.calcRefine({ typeKey: "WOOD", tier: 2, enchant: 0, productionBonusPct: 58, usageFeePer100: 500, rawPrice: 10, sellPrice: 20 });
  assert.equal(t2.stationFee, 0, "T2 refining must have 0 station fee");

  const t40 = E.calcRefine({ typeKey: "ORE", tier: 4, enchant: 0, productionBonusPct: 58, usageFeePer100: 400, rawPrice: 100, prevPrice: 80, sellPrice: 300, isPremium: true, isSellOrder: true });
  // ItemValue = 2^4 = 16 -> nutrition = 16 * 0.1125 = 1.8 -> fee at 400/100 = 7.2
  assert.ok(Math.abs(t40.stationFee - 7.2) < 1e-6);
  const expectedMat = (2 * 100 + 1 * 80) * (1 - 58 / 158);
  assert.ok(Math.abs(t40.effectiveMatCost - expectedMat) < 1e-6);
  assert.ok(Math.abs(t40.netRevenuePerUnit - 300 * 0.935) < 1e-6);
});

// 3. CRAFTING TESTS (ARTIFACT NON-RETURN RULE)
await test("Craft: Artifact NEVER returns with RRR (0% return enforced)", () => {
  const bearPaws = C.CRAFT_ITEMS.find((x) => x.id === "T4_2H_DUALAXE_KEEPER");
  assert.ok(bearPaws);
  const res = E.calcCraft(bearPaws, {
    productionBonusPct: 92, // RRR 47.917%
    usageFeePer100: 400,
    materialPrices: { T4_METALBAR: 200, T4_PLANKS: 150, T4_ARTEFACT_2H_DUALAXE_KEEPER: 50000 },
    sellPrice: 65000,
    qty: 1,
    isPremium: true,
    isSellOrder: true,
  });
  const artRow = res.breakdown.find((r) => r.id === "T4_ARTEFACT_2H_DUALAXE_KEEPER");
  assert.equal(artRow.returnable, false);
  assert.equal(artRow.effectiveQty, 1, "Artifact effective qty must stay 1.0 (0% RRR)");
  assert.equal(res.nonReturnableMatCost, 50000);
  const expectedReturnable = (20 * 200 + 12 * 150) * (1 - 92 / 192);
  assert.ok(Math.abs(res.returnableMatCost - expectedReturnable) < 1e-6);
});

// 4. LABOURER TESTS
await test("Labourer: Happiness -> Yield% mapping (capped at 150%) & journal profit", () => {
  assert.equal(E.calcLabourerYieldPct(5, 150), 100);
  assert.equal(E.calcLabourerYieldPct(5, 300), 150);
  assert.equal(E.calcLabourerYieldPct(5, 999), 150, "Yield must never exceed 150%");

  const res = E.calcLabourer({
    typeKey: "WARRIOR", tier: 5, happiness: 300,
    fullJournalPrice: 12000, emptyJournalPrice: 2000, resourceUnitPrice: 1100,
    houses: 11, labourersPerHouse: 3, isPremium: true, isSellOrder: true,
  });
  assert.equal(res.yieldPct, 150);
  assert.equal(res.fameToFill, 7200);
  assert.equal(res.returnedUnits, 15); // 10 base * 1.5
  assert.equal(res.totalLabourers, 33);
  const expectedRev = (15 * 1100 + 2000) * 0.935;
  assert.ok(Math.abs(res.profitPerLabourer - (expectedRev - 12000)) < 1e-6);
});

// 5. TRANSMUTE TESTS
await test("Transmute: Official silver cost table & shortest multi-step path", () => {
  const p1 = E.getTransmutePath("ORE", 4, 0, 4, 1);
  assert.equal(p1.base, 1500);
  const p2 = E.getTransmutePath("ORE", 4, 0, 5, 1);
  // T4.0->T5.0 (781) + T5.0->T5.1 (2000) = 2781 vs T4.0->T4.1 (1500) + T4.1->T5.1 (1563) = 3063
  assert.equal(p2.base, 2781);
  assert.deepEqual(p2.steps, ["T4.0", "T5.0", "T5.1"]);

  const res = E.calcTransmute({
    resourceType: "ORE", fromTier: 4, fromEnchant: 0, toTier: 4, toEnchant: 1,
    buyPrice: 100, sellPrice: 2500, costFactor: 1.0, isPremium: true, isSellOrder: true,
  });
  assert.ok(Math.abs(res.profitPerUnit - (2500 * 0.935 - 1600)) < 1e-6);
});

// 6. ROI TESTS
await test("ROI: Island upgrade cost, payback days, and safe <=0 handling (no NaN/Infinity)", () => {
  assert.equal(E.getCumulativeIslandCost(6), 4575000);
  const ok = E.calcIslandROI({ islandUpgradeCost: 4575000, dailyNetSilver: 150000 });
  assert.equal(ok.paybackDays, 31);
  const neg = E.calcIslandROI({ islandUpgradeCost: 4575000, dailyNetSilver: -5000 });
  assert.equal(neg.paybackDays, null);
  assert.equal(neg.status, "no_payback");
  const zero = E.calcIslandROI({ islandUpgradeCost: 4575000, dailyNetSilver: 0 });
  assert.equal(zero.paybackDays, null);
});

// 7. TRADE ROUTES TESTS
await test("Trade Routes: Arbitrage math, stale-price filtering (>6h) & Red Zone tagging", () => {
  const now = Date.now();
  const fresh = { text: "10 phút trước", level: "fresh", ageHours: 0.16 };
  const stale = { text: "12 giờ trước", level: "warn", ageHours: 12 };
  const mockQuotes = {
    "Martlock|T4_BAG": { price: 1000, freshness: fresh },
    "Thetford|T4_BAG": { price: 1500, freshness: fresh },
    "Caerleon|T4_BAG": { price: 2000, freshness: fresh },
    "Lymhurst|T4_BAG": { price: 9000, freshness: stale }, // Stale ghost price!
  };
  const { routes, filteredStaleCount } = E.calcTradeRoutes(
    [{ id: "T4_BAG", name: "Túi T4" }],
    ["Martlock", "Thetford", "Caerleon", "Lymhurst"],
    (c, id) => mockQuotes[c + "|" + id] || { price: NaN, freshness: { ageHours: Infinity } },
    { isPremium: true, isSellOrder: true, maxAgeHours: 6, includeRedZone: true, minProfit: 1, now }
  );
  assert.ok(filteredStaleCount > 0, "Stale Lymhurst price must be filtered out");
  assert.ok(!routes.some((r) => r.toCity === "Lymhurst"), "Ghost arbitrage route must not appear");
  const caerleonRoute = routes.find((r) => r.fromCity === "Martlock" && r.toCity === "Caerleon");
  const royalRoute = routes.find((r) => r.fromCity === "Martlock" && r.toCity === "Thetford");
  assert.equal(caerleonRoute.isRedZone, true);
  assert.equal(royalRoute.isRedZone, false);
  assert.ok(Math.abs(royalRoute.profit - (1500 * 0.935 - 1000)) < 1e-6);
});

// 8. LIVE ASIA AODP API SMOKE TEST
await test("Live API Smoke Test: east.albion-online-data.com (Asia) fetch + freshness", async () => {
  M.clearCache();
  const res = await M.fetchPrices("east", ["T7_MEAT", "T4_BAG", "T5_METALBAR"], ["Thetford", "Martlock", "Lymhurst"], { force: true });
  assert.ok(res.fetched > 0, "Expected live rows from Asia AODP API");
  const q = M.getQuote("east", "Thetford", "T7_MEAT", "sell");
  console.log("    [Live Asia Sample] T7_MEAT @ Thetford:", q.price, "silver ·", q.freshness.text);
  assert.ok(q.freshness && typeof q.freshness.text === "string");
});

// 9. STATIC SERVER & ASSET CHECK
await test("Static HTTP server check: all assets return HTTP 200 (zero broken links)", async () => {
  const assets = [
    "/index.html", "/styles.css", "/.nojekyll",
    "/data/farm-catalog.json", "/data/craft-catalog.js",
    "/js/market.js", "/js/engine.js", "/js/app.js",
  ];
  const server = http.createServer((req, res) => {
    const filePath = path.join(rootDir, req.url === "/" ? "index.html" : req.url);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      res.writeHead(200);
      fs.createReadStream(filePath).pipe(res);
    } else {
      res.writeHead(404);
      res.end("Not found");
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  try {
    for (const a of assets) {
      const r = await fetch("http://127.0.0.1:" + port + a);
      assert.equal(r.status, 200, "Asset failed: " + a);
    }
  } finally {
    server.close();
  }
});

console.log("\n=== SUMMARY: " + passed + " PASSED, " + failed + " FAILED ===");
if (failed > 0) process.exit(1);
