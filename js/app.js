// Albion Atlas Vietnam — Unified UI Controller for all 8 views
(() => {
  "use strict";
  const E = window.AlbionEngine;
  const M = window.AlbionMarket;
  const C = window.AlbionCatalog;

  const $ = (id) => document.getElementById(id);
  const fmt = (n, d = 0) => (Number.isFinite(n) ? new Intl.NumberFormat("vi-VN", { maximumFractionDigits: d }).format(E.cleanZero(n)) : "Thiếu giá");
  const silver = (n) => (Number.isFinite(n) ? fmt(Math.round(E.cleanZero(n))) + " bạc" : "Thiếu giá");
  const signedSilver = (n) => (Number.isFinite(n) ? (E.cleanZero(n) > 0 ? "+" : "") + fmt(Math.round(E.cleanZero(n))) + " bạc" : "Thiếu giá");

  const VN_FARM_NAMES = {
    T3_MEAT: "Thịt gà T3", T4_MEAT: "Thịt dê T4", T5_MEAT: "Thịt ngỗng T5", T6_MEAT: "Thịt cừu T6", T7_MEAT: "Thịt heo T7", T8_MEAT: "Thịt bò T8",
    T3_EGG: "Trứng gà T3", T5_EGG: "Trứng ngỗng T5", T4_MILK: "Sữa dê T4", T6_MILK: "Sữa cừu T6", T8_MILK: "Sữa bò T8",
    T1_CARROT: "Cà rốt T1", T2_BEAN: "Đậu T2", T3_WHEAT: "Lúa mì T3", T4_TURNIP: "Củ cải T4", T5_CABBAGE: "Bắp cải T5", T6_POTATO: "Khoai tây T6", T7_CORN: "Bắp T7", T8_PUMPKIN: "Bí ngô T8",
    T2_AGARIC: "Nấm Agaric T2", T3_COMFREY: "Thảo mộc Comfrey T3", T4_BURDOCK: "Thảo mộc Burdock T4", T5_TEASEL: "Thảo mộc Teasel T5", T6_FOXGLOVE: "Thảo mộc Foxglove T6", T7_MULLEIN: "Thảo mộc Mullein T7", T8_YARROW: "Thảo mộc Yarrow T8",
    T7_FARM_PIG_BABY: "Heo con T7", T7_FARM_PIG_GROWN: "Heo trưởng thành T7",
  };

  let farmDb = null;
  let activeView = "farm";
  let farmCat = "all";
  let farmFeedMode = "buy";
  let selectedLibraryItem = null;

  function state() {
    return {
      server: $("gServer").value,
      isPremium: $("gPremium").checked,
      isSellOrder: $("gSellOrder").checked,
      useBuyOrder: $("gBuyOrder").checked,
    };
  }

  function itemName(id) {
    if (!id) return "";
    if (VN_FARM_NAMES[id]) return VN_FARM_NAMES[id];
    if (C.EXTRA_ITEM_NAMES[id]) return C.EXTRA_ITEM_NAMES[id];
    const craft = C.CRAFT_ITEMS.find((x) => x.id === id);
    if (craft) return craft.name;
    if (farmDb?.names?.[id]) return farmDb.names[id];
    return id;
  }

  function freshnessBadge(freshness, source) {
    if (source === "manual") return '<span class="badge badge-amber">Đang dùng giá tay</span>';
    if (source === "npc") return '<span class="badge badge-blue">Giá NPC chuẩn</span>';
    if (source === "self_grown") return '<span class="badge badge-green">Tự trồng</span>';
    const prefix = source === "fallback_city" ? "TB thành khác · " : "";
    if (!freshness || freshness.level === "missing") return '<span class="badge badge-red">Thiếu giá</span>';
    const cls = freshness.level === "fresh" ? "badge-green" : freshness.level === "ok" ? "badge-muted" : freshness.level === "warn" ? "badge-amber" : "badge-red";
    return '<span class="badge ' + cls + '">' + prefix + freshness.text + "</span>";
  }

  function setStatus(msg) {
    $("apiStatus").textContent = msg;
  }

  function updateGlobalBar() {
    const s = state();
    const rate = E.getSellTaxRate(s.isPremium, s.isSellOrder) * 100;
    const taxDesc = (s.isPremium ? "4% Premium" : "8% thường") + (s.isSellOrder ? " + 2,5% lệnh bán" : " (bán ngay)");
    $("taxSummary").textContent = "Thuế bán: " + fmt(rate, 1) + "% (" + taxDesc + ")" + (s.useBuyOrder ? " · Lệnh mua +2,5%" : "");

    const manualCount = M.listManualKeys().length;
    $("manualCount").textContent = String(manualCount);
    $("btnResetManual").hidden = manualCount === 0;
  }

  function fillSelect(sel, options, selectedVal) {
    sel.innerHTML = "";
    for (const [val, label] of options) {
      const o = document.createElement("option");
      o.value = val;
      o.textContent = label;
      sel.appendChild(o);
    }
    if (selectedVal !== undefined && options.some((x) => String(x[0]) === String(selectedVal))) {
      sel.value = String(selectedVal);
    }
  }

  function renderPriceCard(container, { server, city, itemId, label, side = "sell", quote, onChanged }) {
    const card = document.createElement("div");
    card.className = "price-card" + (quote.isManual ? " is-manual" : "");

    const head = document.createElement("div");
    head.className = "price-card-head";
    head.innerHTML = "<span>" + label + "<br><small style='color:var(--muted);font-weight:400'>" + city + " · " + itemId + "</small></span>" + freshnessBadge(quote.freshness, quote.source);

    const row = document.createElement("div");
    row.className = "price-input-row";
    const inp = document.createElement("input");
    inp.type = "number";
    inp.min = "0";
    inp.step = "any";
    const manual = M.getManualPrice(server, city, itemId, side);
    inp.value = manual ? String(manual.price) : "";
    inp.placeholder = Number.isFinite(quote.price) ? fmt(quote.price, 1) : "Nhập giá bạc...";

    inp.addEventListener("input", () => {
      if (inp.value === "") M.clearManualPrice(server, city, itemId, side);
      else M.setManualPrice(server, city, itemId, Number(inp.value), side);
      updateGlobalBar();
      onChanged();
    });

    row.appendChild(inp);
    if (manual) {
      const resetBtn = document.createElement("button");
      resetBtn.type = "button";
      resetBtn.className = "btn btn-sm";
      resetBtn.textContent = "↺ Giá chợ";
      resetBtn.addEventListener("click", () => {
        M.clearManualPrice(server, city, itemId, side);
        updateGlobalBar();
        onChanged();
      });
      row.appendChild(resetBtn);
    }

    card.append(head, row);
    container.appendChild(card);
  }

  function renderBreakdown(container, rows) {
    container.innerHTML = rows
      .map(([k, v, cls]) => '<div class="b-row"><span>' + k + '</span><span class="val ' + (cls || "") + '">' + v + "</span></div>")
      .join("");
  }

  // =========================================================================
  // 1. SỔ RUỘNG (FARM)
  // =========================================================================
  function getFarmActivitiesByCat(cat) {
    if (!farmDb) return [];
    if (cat === "all") return farmDb.catalog;
    if (cat === "mount") return farmDb.catalog.filter((a) => a.type === "mount" || a.type === "adult");
    return farmDb.catalog.filter((a) => a.type === cat);
  }

  function populateFarmItems(keepId) {
    const list = getFarmActivitiesByCat(farmCat);
    const typeTag = { crop: "Cây", herb: "Thảo mộc", produce: "Sữa/Trứng", meat: "Xẻ thịt", mount: "Thú cưỡi", adult: "Gia súc" };
    const opts = list.map((a) => {
      const displayId = a.type === "meat" || a.type === "produce" || E.isCropOrHerb(a) ? a.out : a.seed;
      const bonus = a.towns?.length ? " [Bonus: " + a.towns[0] + "]" : "";
      return [a.id, "[" + (typeTag[a.type] || a.type) + "] " + itemName(displayId) + bonus];
    });
    fillSelect($("farmItem"), opts, keepId || "T7_FARM_PIG_BABY_MEAT");
  }

  function getSelectedFarmActivity() {
    if (!farmDb) return null;
    return farmDb.catalog.find((a) => a.id === $("farmItem").value) || farmDb.catalog[0];
  }

  async function refreshFarmPrices(force = false) {
    const a = getSelectedFarmActivity();
    if (!a) return;
    const s = state();
    const ids = [a.seed, a.out, a.fav].filter(Boolean);
    const feedCrop = farmDb.catalog.find((c) => E.isCropOrHerb(c) && c.out === a.fav);
    if (feedCrop?.seed) ids.push(feedCrop.seed);
    setStatus("Đang tải giá trực tiếp Sổ Ruộng (" + M.SERVERS[s.server].label + ")...");
    try {
      await M.fetchPrices(s.server, ids, M.ROYAL_CITIES, { force });
      setStatus("Đã cập nhật giá Sổ Ruộng · Nguồn: AODP (" + M.SERVERS[s.server].label + ")");
    } catch (err) {
      setStatus("Không tải được API giá (" + err.message + ") — bạn vẫn có thể nhập giá tay.");
    }
    renderFarm();
  }

  function renderFarm() {
    const a = getSelectedFarmActivity();
    if (!a) return;
    const s = state();
    const city = $("farmCity").value;
    const butcherCity = $("farmButcherCity").value;
    const isCrop = E.isCropOrHerb(a);
    $("farmFeedModeWrap").style.display = isCrop ? "none" : "flex";
    $("farmButcherWrap").style.display = a.type === "meat" ? "flex" : "none";

    const plots = Math.max(1, Number($("farmPlots").value) || 1);
    const useFocus = $("farmFocus").checked;
    const focusCost = Number($("farmFocusCost").value) || 1000;
    const focusVal = Number($("farmFocusVal").value) || 0;
    const stationFee = Number($("farmStationFee").value) || 0;

    const resolver = (c, id, side) => M.getQuote(s.server, c, id, side);
    const res = E.calcFarm(a, farmDb, {
      city,
      butcherCity: a.type === "meat" ? butcherCity : city,
      isPremium: s.isPremium,
      useFocus,
      plots,
      feedItemId: a.fav,
      feedMode: farmFeedMode,
      useBuyOrder: s.useBuyOrder,
      sellTaxRate: E.getSellTaxRate(s.isPremium, s.isSellOrder),
      focusCostWater: focusCost,
      focusCostNurture: focusCost,
      focusValuePerPt: focusVal,
      stationFeePerSlot: stationFee,
      priceResolver: resolver,
    });

    const hero = $("farmHero");
    hero.className = "hero " + (Number.isFinite(res.netPerPlot) ? (res.netPerPlot >= 0 ? "profit" : "loss") : "");
    const verdict = $("farmVerdict");
    if (!Number.isFinite(res.netPerPlot)) {
      verdict.className = "badge badge-amber";
      verdict.textContent = "THIẾU GIÁ ĐẦU RA";
    } else if (res.netPerPlot >= 0) {
      verdict.className = "badge badge-green";
      verdict.textContent = "LỜI" + (res.roiPct !== null ? " · +" + fmt(res.roiPct, 1) + "% vốn" : " · Tự hoàn vốn");
    } else {
      verdict.className = "badge badge-red";
      verdict.textContent = "LỖ";
    }

    $("farmMainProfit").textContent = signedSilver(res.netPerPlot) + " / lô / vụ";
    $("farmSubStats").innerHTML =
      "<span>≈ <b>" + signedSilver(res.netPerPlotDay) + "</b> / lô / 24h (" + res.hours + "h/vụ)</span>" +
      "<span>Với <b>" + plots + " lô</b>: <b>" + signedSilver(res.totalNetCycle) + "</b>/vụ (<b>" + signedSilver(res.totalNetDay) + "</b>/ngày)</span>" +
      (res.focusPerPlot > 0 ? "<span>Focus: <b>" + fmt(res.focusPerPlot * plots) + "</b> điểm</span>" : "");

    const seedLabel = res.seedPerPlot < 0
      ? "+ Bán hạt/con giống dư (hoàn " + fmt(res.returnRate * 100, 1) + "%)"
      : "− Tiền giống ròng (hoàn " + fmt(res.returnRate * 100, 1) + "%)";
    const feedLabel = res.ration > 0
      ? "− Thức ăn (" + (farmFeedMode === "self" ? "Tự trồng" : "Mua chợ") + " · " + res.ration + "/con)"
      : "− Thức ăn";

    const rows = [
      ["Thu về sau thuế " + fmt(res.taxRate * 100, 1) + "% (" + fmt(res.outputPerSlot, 2) + "/ô × " + res.slotsPerPlot + " ô)", silver(res.grossPerPlot)],
      [seedLabel, res.seedPerPlot < 0 ? "+" + silver(-res.seedPerPlot) : "−" + silver(res.seedPerPlot)],
    ];
    if (res.ration > 0) rows.push([feedLabel, "−" + silver(res.feedPerPlot)]);
    if (res.extraPerPlot > 0) rows.push(["− Chi phí Focus & Trạm", "−" + silver(res.extraPerPlot)]);
    rows.push(["= Lãi ròng / 1 lô / vụ", signedSilver(res.netPerPlot)]);
    renderBreakdown($("farmBreakdown"), rows);

    // Rank all 7 cities
    const ranked = M.ROYAL_CITIES.map((c) => {
      const r = E.calcFarm(a, farmDb, {
        city: c,
        butcherCity: a.type === "meat" ? c : c,
        isPremium: s.isPremium,
        useFocus,
        plots: 1,
        feedItemId: a.fav,
        feedMode: farmFeedMode,
        useBuyOrder: s.useBuyOrder,
        sellTaxRate: E.getSellTaxRate(s.isPremium, s.isSellOrder),
        focusCostWater: focusCost,
        focusCostNurture: focusCost,
        focusValuePerPt: focusVal,
        stationFeePerSlot: stationFee,
        priceResolver: resolver,
      });
      return { city: c, bonus: a.towns.includes(c), ...r };
    }).sort((x, y) => (Number.isFinite(y.netPerPlotDay) ? y.netPerPlotDay : -1e18) - (Number.isFinite(x.netPerPlotDay) ? x.netPerPlotDay : -1e18));

    const best = ranked[0];
    $("farmBestCityLine").innerHTML = best && Number.isFinite(best.netPerPlotDay)
      ? "★ Thành tốt nhất (theo giá chợ từng thành): <b>" + best.city + "</b> (" + signedSilver(best.netPerPlotDay) + "/lô/ngày)" + (res.feedSelfGrownNote ? " · " + res.feedSelfGrownNote : "")
      : "";

    $("farmCityRankBody").innerHTML = ranked
      .map((r) =>
        "<tr><td><b>" + r.city + "</b></td><td>" + (r.bonus ? '<span class="badge badge-green">+10%</span>' : "—") + "</td>" +
        '<td class="num">' + signedSilver(r.netPerPlot) + '</td><td class="num">' + signedSilver(r.netPerPlotDay) + '</td>' +
        '<td class="num">' + (r.roiPct !== null ? fmt(r.roiPct, 1) + "%" : "Tự hoàn vốn") + "</td></tr>"
      )
      .join("");

    // Price edit cards
    const pbox = $("farmPriceCards");
    pbox.innerHTML = "";
    renderPriceCard(pbox, { server: s.server, city: res.saleCity, itemId: a.out, label: "Đầu ra: " + itemName(a.out), quote: res.outQuote, onChanged: renderFarm });
    if (a.type !== "produce") {
      renderPriceCard(pbox, { server: s.server, city, itemId: a.seed, label: "Giống: " + itemName(a.seed) + (a.npc ? " (NPC: " + fmt(a.npc) + ")" : ""), quote: res.seedQuote, onChanged: renderFarm });
    }
    if (!isCrop && res.activeFeed && farmFeedMode === "buy") {
      renderPriceCard(pbox, { server: s.server, city, itemId: res.activeFeed, label: "Thức ăn: " + itemName(res.activeFeed) + (res.isFav ? " ★" : ""), quote: res.feedQuote, onChanged: renderFarm });
    }

    // Formula notes
    $("farmFormulaNotes").innerHTML = a.type === "meat"
      ? "Công thức Xẻ thịt chuẩn Albion: <code>RRR = 1 − 1/(1 + PB)</code> · PB = " + (res.hasOutputBonus ? "28% (Bonus +10%)" : "18%") + " → RRR = <b>" + fmt(E.calcRRR(res.hasOutputBonus ? 28 : 18) * 100, 2) + "%</b> → <b>" + fmt(res.outputPerSlot, 3) + "</b> thịt/con."
      : "Sản lượng trung bình: <b>" + fmt(res.outputPerSlot, 2) + "</b>/ô · Chu kỳ: <b>" + res.hours + " giờ</b> · Tỉ lệ hoàn giống: <b>" + fmt(res.returnRate * 100, 1) + "%</b>.";

    $("btnSendFarmToRoi").dataset.daily = String(Math.round(res.totalNetDay || 0));
  }

  // =========================================================================
  // 2. TINH LUYỆN (REFINING)
  // =========================================================================
  async function refreshRefinePrices(force = false) {
    const s = state();
    const ids = E.getRefineItemIds($("refType").value, Number($("refTier").value), Number($("refEnchant").value));
    const list = [ids.rawId, ids.prevId, ids.outId].filter(Boolean);
    setStatus("Đang tải giá Tinh luyện...");
    try {
      await M.fetchPrices(s.server, list, M.ROYAL_CITIES, { force });
      setStatus("Đã cập nhật giá Tinh luyện (" + M.SERVERS[s.server].label + ")");
    } catch (err) {
      setStatus("Lỗi tải giá Tinh luyện: " + err.message);
    }
    renderRefine();
  }

  function renderRefine() {
    const s = state();
    const typeKey = $("refType").value;
    const tier = Number($("refTier").value);
    const enchant = Number($("refEnchant").value);
    const city = $("refCity").value;
    const pb = Number($("refPreset").value);
    const fee = Number($("refFee").value) || 0;
    const qty = Math.max(1, Number($("refQty").value) || 1);

    const ids = E.getRefineItemIds(typeKey, tier, enchant);
    const rawQ = M.getQuote(s.server, city, ids.rawId, "sell");
    const prevQ = ids.prevId ? M.getQuote(s.server, city, ids.prevId, "sell") : { price: 0, source: "none", isManual: false };
    const outQ = M.getQuote(s.server, city, ids.outId, "sell");

    const res = E.calcRefine({
      typeKey, tier, enchant,
      productionBonusPct: pb,
      usageFeePer100: fee,
      rawPrice: Number.isFinite(rawQ.price) ? rawQ.price : 0,
      prevPrice: Number.isFinite(prevQ.price) ? prevQ.price : 0,
      sellPrice: Number.isFinite(outQ.price) ? outQ.price : 0,
      qty,
      isPremium: s.isPremium,
      isSellOrder: s.isSellOrder,
      useBuyOrder: s.useBuyOrder,
    });

    const missing = !Number.isFinite(rawQ.price) || !Number.isFinite(outQ.price) || (ids.prevId && !Number.isFinite(prevQ.price));
    $("refHero").className = "hero " + (missing ? "" : res.profitPerUnit >= 0 ? "profit" : "loss");
    $("refVerdict").className = "badge " + (missing ? "badge-amber" : res.profitPerUnit >= 0 ? "badge-green" : "badge-red");
    $("refVerdict").textContent = missing ? "THIẾU GIÁ — NHẬP TAY ĐỂ TÍNH" : res.profitPerUnit >= 0 ? "LỜI · +" + fmt(res.roiPct, 1) + "%" : "LỖ";
    $("refRrrBadge").textContent = "RRR " + fmt(res.rrrPct, 2) + "% · Thành Bonus: " + ids.bonusCity;
    $("refMainProfit").textContent = signedSilver(res.profitPerUnit) + " / món";
    $("refSubStats").innerHTML =
      "<span>Lô <b>" + qty + " món</b>: <b>" + signedSilver(res.totalProfit) + "</b></span>" +
      "<span>Giá hòa vốn: <b>" + silver(res.breakEven) + "</b></span>" +
      "<span>ItemValue: <b>" + res.itemValue + "</b></span>";

    renderBreakdown($("refBreakdown"), [
      ["Thu về sau thuế (" + fmt(res.taxRate * 100, 1) + "%)", silver(res.netRevenuePerUnit)],
      ["− Nguyên liệu sau RRR (" + res.rawQty + " thô" + (res.prevQty ? " + " + res.prevQty + " bậc dưới" : "") + ")", "−" + silver(res.effectiveMatCost)],
      ["− Phí dinh dưỡng trạm (" + fmt(res.itemValue * 0.1125, 2) + " nutr)", "−" + silver(res.stationFee)],
      ["= Lãi ròng / 1 thành phẩm", signedSilver(res.profitPerUnit)],
    ]);

    const pbox = $("refPriceCards");
    pbox.innerHTML = "";
    renderPriceCard(pbox, { server: s.server, city, itemId: ids.rawId, label: "Nguyên liệu thô (×" + res.rawQty + "): " + itemName(ids.rawId), quote: rawQ, onChanged: renderRefine });
    if (ids.prevId) {
      renderPriceCard(pbox, { server: s.server, city, itemId: ids.prevId, label: "Tinh luyện bậc dưới (×1): " + itemName(ids.prevId), quote: prevQ, onChanged: renderRefine });
    }
    renderPriceCard(pbox, { server: s.server, city, itemId: ids.outId, label: "Thành phẩm bán ra: " + itemName(ids.outId), quote: outQ, onChanged: renderRefine });
  }

  // =========================================================================
  // 3. CRAFT CÓ LÃI
  // =========================================================================
  function populateCraftItems() {
    const cat = $("craftCat").value;
    const list = cat === "all" ? C.CRAFT_ITEMS : C.CRAFT_ITEMS.filter((x) => x.cat === cat);
    fillSelect($("craftItem"), list.map((x) => [x.id, x.name + " [Bonus: " + x.bonusCity + "]"]));
  }

  function getSelectedCraft() {
    return C.CRAFT_ITEMS.find((x) => x.id === $("craftItem").value) || C.CRAFT_ITEMS[0];
  }

  async function refreshCraftPrices(force = false) {
    const item = getSelectedCraft();
    if (!item) return;
    const s = state();
    const ids = [item.id, ...item.materials.map((m) => m.id)];
    setStatus("Đang tải giá Craft (" + item.name + ")...");
    try {
      await M.fetchPrices(s.server, ids, M.ALL_TRADE_CITIES, { force });
      setStatus("Đã cập nhật giá Craft (" + M.SERVERS[s.server].label + ")");
    } catch (err) {
      setStatus("Lỗi tải giá Craft: " + err.message);
    }
    renderCraft();
  }

  function renderCraft() {
    const item = getSelectedCraft();
    if (!item) return;
    const s = state();
    const buyCity = $("craftBuyCity").value;
    const sellCity = $("craftSellCity").value;
    const pb = Number($("craftPB").value);
    const fee = Number($("craftFee").value) || 0;
    const qty = Math.max(1, Number($("craftQty").value) || 1);

    const matPrices = {};
    let missing = false;
    const matQuotes = {};
    for (const m of item.materials) {
      const q = M.getQuote(s.server, buyCity, m.id, "sell");
      matQuotes[m.id] = q;
      if (!Number.isFinite(q.price)) missing = true;
      matPrices[m.id] = Number.isFinite(q.price) ? q.price : 0;
    }
    const sellSide = sellCity === "Black Market" ? "buy" : "sell";
    const sellQ = M.getQuote(s.server, sellCity, item.id, sellSide);
    if (!Number.isFinite(sellQ.price)) missing = true;

    const res = E.calcCraft(item, {
      productionBonusPct: pb,
      usageFeePer100: fee,
      materialPrices: matPrices,
      sellPrice: Number.isFinite(sellQ.price) ? sellQ.price : 0,
      qty,
      isPremium: s.isPremium,
      isSellOrder: s.isSellOrder,
      useBuyOrder: s.useBuyOrder,
    });

    const hasArtifact = item.materials.some((m) => m.returnable === false);
    $("craftArtifactNote").hidden = !hasArtifact;
    $("craftHero").className = "hero " + (missing ? "" : res.profitPerUnit >= 0 ? "profit" : "loss");
    $("craftVerdict").className = "badge " + (missing ? "badge-amber" : res.profitPerUnit >= 0 ? "badge-green" : "badge-red");
    $("craftVerdict").textContent = missing ? "THIẾU GIÁ — NHẬP TAY ĐỂ TÍNH" : res.profitPerUnit >= 0 ? "LỜI · +" + fmt(res.roiPct, 1) + "%" : "LỖ";
    $("craftMainProfit").textContent = signedSilver(res.profitPerUnit) + " / món";
    $("craftSubStats").innerHTML =
      "<span>Lô <b>" + qty + " món</b>: <b>" + signedSilver(res.totalProfit) + "</b></span>" +
      "<span>RRR: <b>" + fmt(res.rrrPct, 2) + "%</b></span>" +
      "<span>Hòa vốn: <b>" + silver(res.breakEven) + "</b></span>" +
      "<span>Thành Bonus: <b>" + item.bonusCity + "</b></span>";

    const bRows = [
      ["Thu về sau thuế tại " + sellCity + " (" + fmt(res.taxRate * 100, 1) + "%)", silver(res.netRevenuePerUnit)],
      ["− Nguyên liệu hoàn RRR (" + fmt(res.rrrPct, 1) + "%)", "−" + silver(res.returnableMatCost / res.output)],
    ];
    if (res.nonReturnableMatCost > 0) {
      bRows.push(["− Artifact / Heart / Crest (KHÔNG hoàn RRR · 0%)", "−" + silver(res.nonReturnableMatCost / res.output)]);
    }
    bRows.push(["− Phí trạm (IV " + item.itemValue + ")", "−" + silver(res.stationFeePerCraft / res.output)]);
    bRows.push(["= Lãi ròng / 1 món", signedSilver(res.profitPerUnit)]);
    renderBreakdown($("craftBreakdown"), bRows);

    const pbox = $("craftPriceCards");
    pbox.innerHTML = "";
    renderPriceCard(pbox, { server: s.server, city: sellCity, itemId: item.id, side: sellSide, label: "Giá bán (" + (sellCity === "Black Market" ? "BM Buy Max" : "Sell Min") + "): " + item.name, quote: sellQ, onChanged: renderCraft });
    for (const m of item.materials) {
      const tag = m.returnable === false ? " [0% RRR]" : " [RRR]";
      renderPriceCard(pbox, { server: s.server, city: buyCity, itemId: m.id, label: "NL ×" + m.qty + tag + ": " + itemName(m.id), quote: matQuotes[m.id], onChanged: renderCraft });
    }
  }

  // =========================================================================
  // 4. SỔ THỢ (LABOURER)
  // =========================================================================
  async function refreshLabourerPrices(force = false) {
    const s = state();
    const typeKey = $("labType").value;
    const tier = Number($("labTier").value);
    const info = E.LABOURER_TYPES[typeKey];
    const ids = ["T" + tier + "_JOURNAL_" + info.journal + "_FULL", "T" + tier + "_JOURNAL_" + info.journal + "_EMPTY"];
    if (info.resource) ids.push("T" + tier + "_" + info.resource);
    setStatus("Đang tải giá Sổ thợ T" + tier + "...");
    try {
      await M.fetchPrices(s.server, ids, M.ROYAL_CITIES, { force });
      setStatus("Đã cập nhật giá Sổ thợ (" + M.SERVERS[s.server].label + ")");
    } catch (err) {
      setStatus("Lỗi tải giá Sổ thợ: " + err.message);
    }
    renderLabourer();
  }

  function renderLabourer() {
    const s = state();
    const typeKey = $("labType").value;
    const tier = Number($("labTier").value);
    const city = $("labCity").value;
    const happiness = Number($("labHappiness").value) || 0;
    const overrideRaw = $("labYieldOverride").value;
    const houses = Math.max(1, Number($("labHouses").value) || 1);
    const otherCost = Number($("labOther").value) || 0;

    const target = E.HAPPINESS_TARGET[tier] || 150;
    $("labHappyHint").textContent = "Mục tiêu 100%: " + target + " · Đạt tối đa 150%: " + (target * 2);

    const info = E.LABOURER_TYPES[typeKey];
    const fullId = "T" + tier + "_JOURNAL_" + info.journal + "_FULL";
    const emptyId = "T" + tier + "_JOURNAL_" + info.journal + "_EMPTY";
    const resId = info.resource ? "T" + tier + "_" + info.resource : null;

    const fullQ = M.getQuote(s.server, city, fullId, "sell");
    const emptyQ = M.getQuote(s.server, city, emptyId, "sell");
    const resQ = resId ? M.getQuote(s.server, city, resId, "sell") : { price: 0, source: "none", isManual: false };

    const res = E.calcLabourer({
      typeKey, tier, happiness,
      yieldOverridePct: overrideRaw !== "" ? Number(overrideRaw) : null,
      fullJournalPrice: Number.isFinite(fullQ.price) ? fullQ.price : 0,
      emptyJournalPrice: Number.isFinite(emptyQ.price) ? emptyQ.price : 0,
      resourceUnitPrice: Number.isFinite(resQ.price) ? resQ.price : 0,
      otherCost, houses, labourersPerHouse: 3,
      isPremium: s.isPremium, isSellOrder: s.isSellOrder, useBuyOrder: s.useBuyOrder,
    });

    const missing = !Number.isFinite(fullQ.price) || (resId && !Number.isFinite(resQ.price));
    $("labHero").className = "hero " + (missing ? "" : res.profitPerLabourer >= 0 ? "profit" : "loss");
    $("labVerdict").className = "badge " + (missing ? "badge-amber" : res.profitPerLabourer >= 0 ? "badge-green" : "badge-red");
    $("labVerdict").textContent = missing ? "THIẾU GIÁ SỔ / TÀI NGUYÊN" : (res.profitPerLabourer >= 0 ? "LỜI" : "LỖ") + " · Yield " + fmt(res.yieldPct, 1) + "%";
    $("labMainProfit").textContent = signedSilver(res.profitPerLabourer) + " / thợ / ngày";
    $("labSubStats").innerHTML =
      "<span>1 nhà (3 thợ): <b>" + signedSilver(res.profitPerHouse) + "</b>/ngày</span>" +
      "<span><b>" + houses + " nhà (" + res.totalLabourers + " thợ)</b>: <b>" + signedSilver(res.totalDailyProfit) + "</b>/ngày</span>" +
      "<span>Fame lấp sổ: <b>" + fmt(res.fameToFill) + "</b></span>";

    renderBreakdown($("labBreakdown"), [
      [info.kind === "silver" ? "Bạc trả trực tiếp (" + fmt(res.yieldPct, 1) + "%)" : "Tài nguyên trả về (~" + fmt(res.returnedUnits, 1) + " đv × giá chợ)", silver(info.kind === "silver" ? res.directSilver : res.lootGrossValue)],
      ["+ Sổ rỗng hoàn lại", silver(Number.isFinite(emptyQ.price) ? emptyQ.price : 0)],
      ["Thu ròng sau thuế", silver(res.revenuePerLabourer)],
      ["− Mua sổ đầy" + (otherCost ? " + chi phí khác" : ""), "−" + silver(res.costPerLabourer)],
      ["= Lãi ròng / 1 thợ / ngày", signedSilver(res.profitPerLabourer)],
    ]);

    const pbox = $("labPriceCards");
    pbox.innerHTML = "";
    renderPriceCard(pbox, { server: s.server, city, itemId: fullId, label: "Sổ đầy (Full Journal)", quote: fullQ, onChanged: renderLabourer });
    renderPriceCard(pbox, { server: s.server, city, itemId: emptyId, label: "Sổ rỗng (Empty Journal)", quote: emptyQ, onChanged: renderLabourer });
    if (resId) {
      renderPriceCard(pbox, { server: s.server, city, itemId: resId, label: "Tài nguyên trả về: " + itemName(resId), quote: resQ, onChanged: renderLabourer });
    }
    $("btnSendLabToRoi").dataset.daily = String(Math.round(res.totalDailyProfit || 0));
  }

  // =========================================================================
  // 5. BIẾN ĐỔI (TRANSMUTE)
  // =========================================================================
  function populateTransmuteTiers() {
    const isStone = $("trType").value === "ROCK";
    const opts = [];
    for (let t = 4; t <= 8; t++) {
      for (let e = 0; e <= (isStone ? 0 : 4); e++) {
        opts.push([t + "." + e, "T" + t + "." + e]);
      }
    }
    fillSelect($("trFrom"), opts, "4.0");
    fillSelect($("trTo"), opts, isStone ? "5.0" : "4.1");
  }

  function parseTE(val) {
    const [t, e] = String(val).split(".").map(Number);
    return { t, e };
  }

  async function refreshTransmutePrices(force = false) {
    const s = state();
    const a = parseTE($("trFrom").value);
    const b = parseTE($("trTo").value);
    const path = E.getTransmutePath($("trType").value, a.t, a.e, b.t, b.e);
    if (!path) { renderTransmute(); return; }
    setStatus("Đang tải giá Biến đổi...");
    try {
      await M.fetchPrices(s.server, [path.fromId, path.toId], M.ROYAL_CITIES, { force });
      setStatus("Đã cập nhật giá Biến đổi (" + M.SERVERS[s.server].label + ")");
    } catch (err) {
      setStatus("Lỗi tải giá Biến đổi: " + err.message);
    }
    renderTransmute();
  }

  function renderTransmute() {
    const s = state();
    const type = $("trType").value;
    const a = parseTE($("trFrom").value);
    const b = parseTE($("trTo").value);
    const city = $("trCity").value;
    const factor = Number($("trFactor").value) || 1.0;
    const station = Number($("trStation").value) || 0;
    const qty = Math.max(1, Number($("trQty").value) || 1);

    const path = E.getTransmutePath(type, a.t, a.e, b.t, b.e);
    if (!path) {
      $("trHero").className = "hero";
      $("trVerdict").className = "badge badge-amber";
      $("trVerdict").textContent = "CHỌN BẬC ĐÍCH CAO HƠN BẬC ĐẦU";
      $("trMainProfit").textContent = "—";
      $("trSubStats").innerHTML = "";
      $("trBreakdown").innerHTML = "";
      $("trPriceCards").innerHTML = "";
      return;
    }

    const fromQ = M.getQuote(s.server, city, path.fromId, "sell");
    const toQ = M.getQuote(s.server, city, path.toId, "sell");

    const res = E.calcTransmute({
      resourceType: type, fromTier: a.t, fromEnchant: a.e, toTier: b.t, toEnchant: b.e,
      buyPrice: Number.isFinite(fromQ.price) ? fromQ.price : 0,
      sellPrice: Number.isFinite(toQ.price) ? toQ.price : 0,
      costFactor: factor, stationFeePerStep: station, qty,
      isPremium: s.isPremium, isSellOrder: s.isSellOrder, useBuyOrder: s.useBuyOrder,
    });

    const missing = !Number.isFinite(fromQ.price) || !Number.isFinite(toQ.price);
    $("trHero").className = "hero " + (missing ? "" : res.profitPerUnit >= 0 ? "profit" : "loss");
    $("trVerdict").className = "badge " + (missing ? "badge-amber" : res.profitPerUnit >= 0 ? "badge-green" : "badge-red");
    $("trVerdict").textContent = missing ? "THIẾU GIÁ — NHẬP TAY ĐỂ TÍNH" : res.profitPerUnit >= 0 ? "LỜI · +" + fmt(res.roiPct, 1) + "%" : "LỖ";
    $("trPathBadge").textContent = "Lộ trình rẻ nhất: " + res.steps.join(" → ");
    $("trMainProfit").textContent = signedSilver(res.profitPerUnit) + " / món";
    $("trSubStats").innerHTML =
      "<span>Lô <b>" + qty + " món</b>: <b>" + signedSilver(res.totalProfit) + "</b></span>" +
      "<span>Phí biến đổi gốc: <b>" + silver(res.base) + "</b></span>" +
      "<span>Giá hòa vốn: <b>" + silver(res.breakEven) + "</b></span>";

    renderBreakdown($("trBreakdown"), [
      ["Thu về sau thuế (" + fmt(res.taxRate * 100, 1) + "%)", silver(res.netRevenuePerUnit)],
      ["− Giá mua nguyên liệu đầu vào", "−" + silver((Number.isFinite(fromQ.price) ? fromQ.price : 0) * (s.useBuyOrder ? 1.025 : 1))],
      ["− Phí bạc Transmute (" + res.stepCount + " bước × hệ số " + factor + ")", "−" + silver(res.transmuteFee)],
      ["= Lãi ròng / 1 món", signedSilver(res.profitPerUnit)],
    ]);

    const pbox = $("trPriceCards");
    pbox.innerHTML = "";
    renderPriceCard(pbox, { server: s.server, city, itemId: path.fromId, label: "Đầu vào (" + res.steps[0] + ")", quote: fromQ, onChanged: renderTransmute });
    renderPriceCard(pbox, { server: s.server, city, itemId: path.toId, label: "Đầu ra (" + res.steps[res.steps.length - 1] + ")", quote: toQ, onChanged: renderTransmute });
  }

  // =========================================================================
  // 6. ROI ĐẢO
  // =========================================================================
  function renderROI() {
    const res = E.calcIslandROI({
      islandUpgradeCost: Number($("roiIslandCost").value) || 0,
      plotsSetupCost: Number($("roiSetupCost").value) || 0,
      workingCapital: Number($("roiWorking").value) || 0,
      dailyNetSilver: Number($("roiDaily").value) || 0,
    });

    const ok = res.status === "ok" || res.status === "zero_investment";
    $("roiHero").className = "hero " + (ok ? "profit" : "loss");
    $("roiVerdict").className = "badge " + (ok ? "badge-green" : "badge-red");
    $("roiVerdict").textContent = res.status === "no_payback" ? "KHÔNG HOÀN VỐN (LÃI ≤ 0)" : res.annualRoiPct !== null ? "ROI NĂM: +" + fmt(res.annualRoiPct, 1) + "%" : "SẴN SÀNG";
    $("roiMainPayback").textContent = res.paybackDays !== null ? "Hoàn vốn sau " + fmt(res.paybackDays) + " ngày" : "Không hoàn vốn (đang lỗ / hòa)";
    $("roiSubStats").innerHTML =
      "<span>Tổng vốn: <b>" + silver(res.totalInvestment) + "</b></span>" +
      "<span>Lãi 30 ngày: <b>" + signedSilver(res.monthlyProfit) + "</b></span>" +
      "<span>Lãi 1 năm: <b>" + signedSilver(res.yearlyProfit) + "</b></span>";

    renderBreakdown($("roiBreakdown"), [
      ["Tổng vốn đầu tư đảo & thiết bị", silver(res.totalInvestment)],
      ["Lãi ròng hàng ngày", signedSilver(res.dailyNetSilver)],
      ["Lãi ròng hàng tháng (30 ngày)", signedSilver(res.monthlyProfit)],
      ["Thời gian hoàn vốn dự kiến", res.paybackDays !== null ? fmt(res.paybackDays) + " ngày (~" + fmt(res.paybackDays / 30, 1) + " tháng)" : "Không hoàn vốn"],
    ]);
  }

  // =========================================================================
  // 7. TUYẾN BUÔN (TRADE ROUTES)
  // =========================================================================
  async function scanTradeRoutes(force = false) {
    const s = state();
    const presetKey = $("rtPreset").value;
    const preset = C.TRADE_PRESETS[presetKey];
    if (!preset) return;
    const includeRed = $("rtZone").value === "all";
    const maxAgeHours = Number($("rtMaxAge").value) || 6;
    const cities = includeRed ? M.ALL_TRADE_CITIES : M.ROYAL_CITIES.filter((c) => c !== "Caerleon");

    setStatus("Đang quét giá " + preset.items.length + " mặt hàng trên " + cities.length + " thành...");
    $("rtBody").innerHTML = '<tr><td colspan="8" style="text-align:center; padding:18px; color:var(--muted);">Đang tải dữ liệu orderbook thực tế...</td></tr>';

    try {
      await M.fetchPrices(s.server, preset.items.map((i) => i.id), cities, { force });
    } catch (err) {
      setStatus("Lỗi quét tuyến buôn: " + err.message);
    }

    const { routes, filteredStaleCount } = E.calcTradeRoutes(
      preset.items,
      cities,
      (city, id, side, now) => M.getQuote(s.server, city, id, side, now),
      { isPremium: s.isPremium, isSellOrder: s.isSellOrder, useBuyOrder: s.useBuyOrder, maxAgeHours, includeRedZone: includeRed, minProfit: 1 }
    );

    setStatus("Hoàn tất quét tuyến buôn · Tìm thấy " + routes.length + " tuyến có lời (đã lọc " + filteredStaleCount + " báo giá quá hạn > " + maxAgeHours + "h).");
    $("rtSummary").innerHTML =
      "Tìm thấy <b>" + routes.length + "</b> tuyến có lời · Đã tự động ẩn <b>" + filteredStaleCount + "</b> cặp giá cũ quá " + (maxAgeHours >= 9999 ? "không giới hạn" : maxAgeHours + " giờ") + " để tránh bẫy giá ảo.";

    if (!routes.length) {
      $("rtBody").innerHTML = '<tr><td colspan="8" style="text-align:center; padding:18px; color:var(--muted);">Không có tuyến nào có lời với bộ lọc độ tươi hiện tại. Thử nới bộ lọc sang ≤ 24 giờ hoặc đổi nhóm hàng.</td></tr>';
      return;
    }

    $("rtBody").innerHTML = routes.slice(0, 40).map((r) => {
      const zoneBadge = r.isRedZone ? '<span class="badge badge-red">Red Zone</span>' : '<span class="badge badge-green">Royal An toàn</span>';
      return (
        "<tr>" +
        "<td><b>" + r.itemName + "</b><br><small style='color:var(--muted)'>" + r.itemId + "</small></td>" +
        "<td>" + r.fromCity + " → <b>" + r.toCity + "</b></td>" +
        "<td>" + zoneBadge + "</td>" +
        '<td class="num">' + fmt(r.buyPrice) + "</td>" +
        '<td class="num">' + fmt(r.sellPrice) + "</td>" +
        '<td class="num" style="color:var(--green);font-weight:700">' + signedSilver(r.profit) + "</td>" +
        '<td class="num">' + (r.roiPct !== null ? "+" + fmt(r.roiPct, 1) + "%" : "—") + "</td>" +
        "<td>" + freshnessBadge(r.buyFreshness, "live") + " " + freshnessBadge(r.sellFreshness, "live") + "</td>" +
        "</tr>"
      );
    }).join("");
  }

  // =========================================================================
  // 8. THƯ VIỆN GIÁ (ITEMS LIBRARY)
  // =========================================================================
  function buildAllSearchableItems() {
    const map = new Map();
    if (farmDb?.names) {
      for (const [id, en] of Object.entries(farmDb.names)) {
        map.set(id, { id, name: VN_FARM_NAMES[id] ? VN_FARM_NAMES[id] + " · " + en : en });
      }
    }
    for (const [id, vn] of Object.entries(C.EXTRA_ITEM_NAMES)) {
      map.set(id, { id, name: vn });
    }
    for (const it of C.CRAFT_ITEMS) {
      map.set(it.id, { id: it.id, name: it.name });
    }
    return [...map.values()];
  }

  function renderItemSearch() {
    const q = ($("itemSearch").value || "").trim().toLowerCase();
    const all = buildAllSearchableItems();
    const matches = (q ? all.filter((x) => x.id.toLowerCase().includes(q) || x.name.toLowerCase().includes(q)) : all).slice(0, 24);
    const box = $("itemSearchResults");
    box.innerHTML = "";
    for (const item of matches) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pill" + (selectedLibraryItem?.id === item.id ? " active" : "");
      btn.textContent = item.name;
      btn.addEventListener("click", () => {
        selectedLibraryItem = item;
        renderItemSearch();
        loadSelectedLibraryItem(false);
      });
      box.appendChild(btn);
    }
  }

  async function loadSelectedLibraryItem(force = false) {
    if (!selectedLibraryItem) return;
    const s = state();
    $("itemPricePanel").hidden = false;
    $("itemPanelTitle").textContent = selectedLibraryItem.name + " (" + selectedLibraryItem.id + ")";
    setStatus("Đang tải giá 7 thành cho " + selectedLibraryItem.id + "...");
    try {
      await M.fetchPrices(s.server, [selectedLibraryItem.id], M.ALL_TRADE_CITIES, { force });
      setStatus("Đã tải giá 7 thành cho " + selectedLibraryItem.id);
    } catch (err) {
      setStatus("Lỗi tải giá vật phẩm: " + err.message);
    }

    // Deep link buttons if applicable
    const actions = $("itemPanelActions");
    actions.innerHTML = "";
    const farmMatch = farmDb?.catalog?.find((a) => a.out === selectedLibraryItem.id || a.seed === selectedLibraryItem.id);
    if (farmMatch) {
      const b = document.createElement("button");
      b.className = "btn btn-sm btn-primary";
      b.textContent = "Mở trong Sổ Ruộng →";
      b.onclick = () => { switchView("farm"); farmCat = "all"; populateFarmItems(farmMatch.id); refreshFarmPrices(false); };
      actions.appendChild(b);
    }
    const craftMatch = C.CRAFT_ITEMS.find((x) => x.id === selectedLibraryItem.id);
    if (craftMatch) {
      const b = document.createElement("button");
      b.className = "btn btn-sm btn-primary";
      b.textContent = "Mở trong Craft →";
      b.onclick = () => { switchView("craft"); $("craftCat").value = "all"; populateCraftItems(); $("craftItem").value = craftMatch.id; refreshCraftPrices(false); };
      actions.appendChild(b);
    }

    $("itemPriceBody").innerHTML = M.ALL_TRADE_CITIES.map((c) => {
      const sq = M.getQuote(s.server, c, selectedLibraryItem.id, "sell");
      const bq = M.getQuote(s.server, c, selectedLibraryItem.id, "buy");
      return (
        "<tr><td><b>" + c + "</b></td>" +
        '<td class="num">' + (Number.isFinite(sq.price) ? silver(sq.price) : "—") + "</td>" +
        "<td>" + freshnessBadge(sq.freshness, sq.source) + "</td>" +
        '<td class="num">' + (Number.isFinite(bq.price) ? silver(bq.price) : "—") + "</td>" +
        "<td>" + freshnessBadge(bq.freshness, bq.source) + "</td></tr>"
      );
    }).join("");
  }

  // =========================================================================
  // NAVIGATION & BOOTSTRAP
  // =========================================================================
  function switchView(viewId) {
    activeView = viewId;
    for (const btn of $("mainNav").querySelectorAll(".nav-tab")) {
      btn.classList.toggle("active", btn.dataset.view === viewId);
    }
    for (const sec of document.querySelectorAll(".view")) {
      sec.classList.toggle("active", sec.id === "view-" + viewId);
    }
    if (viewId === "farm") refreshFarmPrices(false);
    else if (viewId === "refine") refreshRefinePrices(false);
    else if (viewId === "craft") refreshCraftPrices(false);
    else if (viewId === "labourer") refreshLabourerPrices(false);
    else if (viewId === "transmute") refreshTransmutePrices(false);
    else if (viewId === "roi") renderROI();
    else if (viewId === "items") renderItemSearch();
  }

  function renderActiveView() {
    updateGlobalBar();
    if (activeView === "farm") renderFarm();
    else if (activeView === "refine") renderRefine();
    else if (activeView === "craft") renderCraft();
    else if (activeView === "labourer") renderLabourer();
    else if (activeView === "transmute") renderTransmute();
    else if (activeView === "roi") renderROI();
    else if (activeView === "items" && selectedLibraryItem) loadSelectedLibraryItem(false);
  }

  async function init() {
    // Load farm catalog JSON
    try {
      const resp = await fetch("./data/farm-catalog.json");
      farmDb = await resp.json();
    } catch (err) {
      setStatus("Lỗi tải danh mục Sổ Ruộng: " + err.message);
      return;
    }

    // Populate shared city selectors
    const cityOpts = M.ROYAL_CITIES.map((c) => [c, c]);
    const tradeCityOpts = M.ALL_TRADE_CITIES.map((c) => [c, c]);
    fillSelect($("farmCity"), cityOpts, "Thetford");
    fillSelect($("farmButcherCity"), cityOpts, "Thetford");
    fillSelect($("refCity"), cityOpts, "Thetford");
    fillSelect($("craftBuyCity"), cityOpts, "Martlock");
    fillSelect($("craftSellCity"), tradeCityOpts, "Black Market");
    fillSelect($("labCity"), cityOpts, "Martlock");
    fillSelect($("trCity"), cityOpts, "Thetford");

    // Populate module-specific dropdowns
    populateFarmItems("T7_FARM_PIG_BABY_MEAT");
    fillSelect($("refType"), Object.entries(E.REFINE_TYPES).map(([k, v]) => [k, v.label]), "ORE");
    fillSelect($("refPreset"), E.REFINE_PRESETS.map((p) => [p.pb, p.label]), 58);

    const craftCats = ["all", ...new Set(C.CRAFT_ITEMS.map((x) => x.cat))];
    fillSelect($("craftCat"), craftCats.map((c) => [c, c === "all" ? "Tất cả (" + C.CRAFT_ITEMS.length + ")" : c]), "all");
    populateCraftItems();

    fillSelect($("labType"), Object.entries(E.LABOURER_TYPES).map(([k, v]) => [k, v.label]), "WARRIOR");
    populateTransmuteTiers();
    fillSelect($("rtPreset"), Object.entries(C.TRADE_PRESETS).map(([k, v]) => [k, v.label]), "refined");

    // Wire events
    $("mainNav").addEventListener("click", (e) => {
      const btn = e.target.closest(".nav-tab");
      if (btn) switchView(btn.dataset.view);
    });

    $("gServer").addEventListener("change", () => { M.clearCache(); switchView(activeView); });
    for (const id of ["gPremium", "gSellOrder", "gBuyOrder"]) {
      $(id).addEventListener("change", renderActiveView);
    }
    $("btnRefreshAll").addEventListener("click", () => {
      if (activeView === "farm") refreshFarmPrices(true);
      else if (activeView === "refine") refreshRefinePrices(true);
      else if (activeView === "craft") refreshCraftPrices(true);
      else if (activeView === "labourer") refreshLabourerPrices(true);
      else if (activeView === "transmute") refreshTransmutePrices(true);
      else if (activeView === "routes") scanTradeRoutes(true);
      else if (activeView === "items") loadSelectedLibraryItem(true);
    });
    $("btnResetManual").addEventListener("click", () => {
      M.clearAllManualPrices();
      renderActiveView();
    });

    // Farm events
    $("farmCatPills").addEventListener("click", (e) => {
      const pill = e.target.closest(".pill");
      if (!pill) return;
      farmCat = pill.dataset.cat;
      for (const p of $("farmCatPills").querySelectorAll(".pill")) p.classList.toggle("active", p === pill);
      populateFarmItems();
      const a = getSelectedFarmActivity();
      if (a?.towns?.[0]) { $("farmCity").value = a.towns[0]; $("farmButcherCity").value = a.towns[0]; }
      refreshFarmPrices(false);
    });
    $("farmItem").addEventListener("change", () => {
      const a = getSelectedFarmActivity();
      if (a?.towns?.[0]) { $("farmCity").value = a.towns[0]; $("farmButcherCity").value = a.towns[0]; }
      refreshFarmPrices(false);
    });
    $("btnFarmBonusCity").addEventListener("click", () => {
      const a = getSelectedFarmActivity();
      if (a?.towns?.[0]) { $("farmCity").value = a.towns[0]; $("farmButcherCity").value = a.towns[0]; renderFarm(); }
    });
    $("farmFeedSeg").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      farmFeedMode = b.dataset.mode;
      for (const x of $("farmFeedSeg").querySelectorAll("button")) x.classList.toggle("active", x === b);
      renderFarm();
    });
    for (const id of ["farmCity", "farmButcherCity", "farmPlots", "farmFocus", "farmFocusCost", "farmFocusVal", "farmStationFee"]) {
      $(id).addEventListener("input", renderFarm);
      $(id).addEventListener("change", renderFarm);
    }
    $("btnSendFarmToRoi").addEventListener("click", () => {
      $("roiDaily").value = $("btnSendFarmToRoi").dataset.daily || "0";
      switchView("roi");
    });

    // Refine events
    for (const id of ["refType", "refTier", "refEnchant"]) {
      $(id).addEventListener("change", () => {
        const ids = E.getRefineItemIds($("refType").value, Number($("refTier").value), Number($("refEnchant").value));
        $("refCity").value = ids.bonusCity;
        refreshRefinePrices(false);
      });
    }
    for (const id of ["refCity", "refPreset", "refFee", "refQty"]) {
      $(id).addEventListener("input", renderRefine);
      $(id).addEventListener("change", renderRefine);
    }

    // Craft events
    $("craftCat").addEventListener("change", () => { populateCraftItems(); refreshCraftPrices(false); });
    $("craftItem").addEventListener("change", () => {
      const item = getSelectedCraft();
      if (item?.bonusCity) $("craftBuyCity").value = item.bonusCity;
      refreshCraftPrices(false);
    });
    for (const id of ["craftBuyCity", "craftSellCity", "craftPB", "craftFee", "craftQty"]) {
      $(id).addEventListener("input", renderCraft);
      $(id).addEventListener("change", renderCraft);
    }

    // Labourer events
    for (const id of ["labType", "labTier"]) {
      $(id).addEventListener("change", () => {
        const t = Number($("labTier").value);
        $("labHappiness").value = String((E.HAPPINESS_TARGET[t] || 150) * 2);
        refreshLabourerPrices(false);
      });
    }
    for (const id of ["labCity", "labHappiness", "labYieldOverride", "labHouses", "labOther"]) {
      $(id).addEventListener("input", renderLabourer);
      $(id).addEventListener("change", renderLabourer);
    }
    $("btnSendLabToRoi").addEventListener("click", () => {
      $("roiDaily").value = $("btnSendLabToRoi").dataset.daily || "0";
      switchView("roi");
    });

    // Transmute events
    $("trType").addEventListener("change", () => { populateTransmuteTiers(); refreshTransmutePrices(false); });
    for (const id of ["trFrom", "trTo"]) $(id).addEventListener("change", () => refreshTransmutePrices(false));
    for (const id of ["trCity", "trFactor", "trStation", "trQty"]) {
      $(id).addEventListener("input", renderTransmute);
      $(id).addEventListener("change", renderTransmute);
    }

    // ROI events
    $("roiLevel").addEventListener("change", () => {
      const lv = Number($("roiLevel").value);
      if (lv > 0) $("roiIslandCost").value = String(E.getCumulativeIslandCost(lv));
      renderROI();
    });
    for (const id of ["roiIslandCost", "roiSetupCost", "roiWorking", "roiDaily"]) {
      $(id).addEventListener("input", renderROI);
    }

    // Trade routes events
    $("btnScanRoutes").addEventListener("click", () => scanTradeRoutes(false));

    // Items library events
    $("itemSearch").addEventListener("input", renderItemSearch);
    $("btnLoadSelectedItem").addEventListener("click", () => loadSelectedLibraryItem(true));

    updateGlobalBar();
    renderItemSearch();
    await refreshFarmPrices(false);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
