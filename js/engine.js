// Albion Atlas Vietnam — Pure Calculation Engine (Browser + Node.js)
// Verified against Albion Online game data (items.xml, craftingmodifiers.xml, wiki RRR/Nutrition/Transmute)
(function (root) {
  const ROYAL_CITIES = ["Bridgewatch", "Fort Sterling", "Lymhurst", "Martlock", "Thetford", "Caerleon", "Brecilien"];

  function cleanZero(n) {
    if (!Number.isFinite(n)) return n;
    return Math.abs(n) < 1e-9 ? 0 : n;
  }

  function clamp(min, max, val) {
    return Math.max(min, Math.min(max, val));
  }

  /**
   * Exact Albion Online Resource Return Rate (RRR) from Production Bonus (PB in percent, e.g. 18, 58, 117)
   * RRR = 1 - 1 / (1 + PB/100) = PB / (100 + PB)
   */
  function calcRRR(productionBonusPct) {
    const pb = Number(productionBonusPct);
    if (!Number.isFinite(pb) || pb <= 0) return 0;
    return 1 - 1 / (1 + pb / 100);
  }

  /**
   * Official Albion Online station nutrition fee:
   * Fee = ItemValue * 0.1125 * (usageFeePer100Nutrition / 100)
   */
  function calcStationFee(itemValue, usageFeePer100) {
    const iv = Number(itemValue) || 0;
    const fee = Number(usageFeePer100) || 0;
    if (iv <= 0 || fee <= 0) return 0;
    return iv * 0.1125 * (fee / 100);
  }

  /**
   * Sell tax rate (decimal):
   * Premium: 4% tax (+ 2.5% sell-order setup fee = 6.5%)
   * Non-Premium: 8% tax (+ 2.5% sell-order setup fee = 10.5%)
   */
  function getSellTaxRate(isPremium, isSellOrder = true) {
    const tax = isPremium ? 0.04 : 0.08;
    const setup = isSellOrder ? 0.025 : 0;
    return tax + setup;
  }

  // =========================================================================
  // 1. SỔ RUỘNG (FARMING)
  // =========================================================================
  function isCropOrHerb(activity) {
    return activity.type === "crop" || activity.type === "herb";
  }

  function getFarmCycleHours(activity, isPremium) {
    if (isCropOrHerb(activity) || activity.type === "produce") return activity.hours;
    return isPremium ? activity.hours * 0.5 : activity.hours;
  }

  /**
   * Exact butchering meat output per animal:
   * PB = 18% base (+10% in bonus city = 28%)
   * RRR = 1 - 1/(1 + PB) -> 15.2542% (non-bonus) / 21.875% (bonus)
   * Output = 18 * (1 + RRR) -> 20.7458 (non-bonus) / 21.9375 (bonus)
   */
  function getButcherOutput(hasCityBonus) {
    const pb = hasCityBonus ? 28 : 18;
    const rrr = calcRRR(pb);
    return 18 * (1 + rrr);
  }

  /**
   * Resolve seed/baby price with smart fallback chain:
   * 1. Selected city price (manual or live)
   * 2. Median across other Royal cities (fallback_city)
   * 3. Official NPC vendor price (npc)
   */
  function resolveSeedPrice(activity, city, priceResolver) {
    const primary = priceResolver(city, activity.seed, "sell");
    if (primary && Number.isFinite(primary.price) && primary.price > 0) {
      return primary;
    }
    const vals = [];
    for (const c of ROYAL_CITIES) {
      if (c === city) continue;
      const q = priceResolver(c, activity.seed, "sell");
      if (q && Number.isFinite(q.price) && q.price > 0) vals.push(q.price);
    }
    if (vals.length > 0) {
      vals.sort((a, b) => a - b);
      const mid = Math.floor(vals.length / 2);
      const med = vals.length % 2 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
      return { price: med, source: "fallback_city", isManual: false, cityCount: vals.length };
    }
    if (Number.isFinite(activity.npc) && activity.npc > 0) {
      return { price: activity.npc, source: "npc", isManual: false };
    }
    return { price: NaN, source: "missing", isManual: false };
  }

  /**
   * Resolve product/feed price with optional cross-city fallback
   */
  function resolveMarketPrice(itemId, city, priceResolver, allowCrossCity = true) {
    const primary = priceResolver(city, itemId, "sell");
    if (primary && Number.isFinite(primary.price) && primary.price > 0) {
      return primary;
    }
    if (allowCrossCity) {
      const vals = [];
      for (const c of ROYAL_CITIES) {
        if (c === city) continue;
        const q = priceResolver(c, itemId, "sell");
        if (q && Number.isFinite(q.price) && q.price > 0) vals.push(q.price);
      }
      if (vals.length > 0) {
        vals.sort((a, b) => a - b);
        const mid = Math.floor(vals.length / 2);
        const med = vals.length % 2 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
        return { price: med, source: "fallback_city", isManual: false, cityCount: vals.length };
      }
    }
    return { price: NaN, source: "missing", isManual: false };
  }

  function calcFarm(activity, catalogData, opts) {
    const {
      city = "Thetford",
      butcherCity = null,
      isPremium = true,
      useFocus = false,
      plots = 1,
      feedItemId = null,
      feedMode = "buy", // "buy" | "self"
      useBuyOrder = false,
      sellTaxRate = null,
      focusCostWater = 1000,
      focusCostNurture = 1000,
      focusValuePerPt = 0,
      stationFeePerSlot = 0,
      priceResolver,
    } = opts;

    const crop = isCropOrHerb(activity);
    const produce = activity.type === "produce";
    const meat = activity.type === "meat";
    const saleCity = meat && butcherCity ? butcherCity : city;

    const taxRate = sellTaxRate !== null ? sellTaxRate : getSellTaxRate(isPremium, true);
    const keep = 1 - taxRate;
    const buyMult = useBuyOrder ? 1.025 : 1;
    const hours = getFarmCycleHours(activity, isPremium);

    // Focus & seed/offspring return rate
    const sessions = produce ? 0 : activity.cycles;
    const focusPerSlot = useFocus ? sessions * (crop ? focusCostWater : focusCostNurture) : 0;
    const returnRate = produce ? 0 : activity.base + (useFocus ? activity.bonus * sessions : 0);

    // Seed / baby cost per slot (with smart fallback so 0/73 activities fail with missing price)
    const seedQuote = produce ? { price: 0, source: "none", isManual: false } : resolveSeedPrice(activity, city, priceResolver);
    let seedNetPerSlot = 0;
    let seedBuyPriceUsed = seedQuote.price;
    if (!produce) {
      if (Math.abs(returnRate - 1) < 1e-9) {
        seedNetPerSlot = 0;
      } else if (returnRate < 1) {
        const marketBuy = Number.isFinite(seedQuote.price) ? seedQuote.price * buyMult : Infinity;
        const npcBuy = Number.isFinite(activity.npc) && activity.npc > 0 ? activity.npc : Infinity;
        seedBuyPriceUsed = Math.min(marketBuy, npcBuy);
        seedNetPerSlot = Number.isFinite(seedBuyPriceUsed) ? (1 - returnRate) * seedBuyPriceUsed : NaN;
      } else {
        // Surplus offspring/seed sold on market
        seedNetPerSlot = Number.isFinite(seedQuote.price) ? -(returnRate - 1) * seedQuote.price * keep : NaN;
      }
    }

    // Feed calculation (animals only)
    const activeFeed = crop ? null : (feedItemId || activity.fav || Object.keys(catalogData.food[activity.diet] || {})[0]);
    const isFav = !crop && activeFeed === activity.fav;
    const foodNutr = !crop && activeFeed ? (catalogData.food[activity.diet]?.[activeFeed] || 48) : 0;
    const ration = crop ? 0 : Math.ceil((activity.hours * 3600 / activity.sec) / (foodNutr * (isFav ? 2 : 1)) - 0.001);

    let feedQuote = { price: 0, source: "none", isManual: false };
    let feedCostPerSlot = 0;
    let feedSelfGrownNote = null;

    if (!crop && ration > 0) {
      if (feedMode === "self") {
        // Find matching crop in catalog to compute self-grown unit cost (seed replacement cost per crop unit)
        const feedCrop = catalogData.catalog.find((c) => isCropOrHerb(c) && c.out === activeFeed);
        if (feedCrop) {
          const cropYield = 4.5 * (isPremium ? 2 : 1) * (feedCrop.towns.includes(city) ? 1.1 : 1);
          const cropSeedQ = resolveSeedPrice(feedCrop, city, priceResolver);
          const cropBack = feedCrop.base + (useFocus ? feedCrop.bonus * feedCrop.cycles : 0);
          let cropSeedCost = 0;
          if (cropBack < 1) {
            const cBuy = Math.min(Number.isFinite(cropSeedQ.price) ? cropSeedQ.price : Infinity, feedCrop.npc || Infinity);
            cropSeedCost = Number.isFinite(cBuy) ? (1 - cropBack) * cBuy : 0;
          }
          const unitSelfCost = cropYield > 0 ? cropSeedCost / cropYield : 0;
          feedCostPerSlot = ration * unitSelfCost;
          feedQuote = { price: unitSelfCost, source: "self_grown", isManual: false };
          feedSelfGrownNote = "Tự trồng " + ration + " đv/con (~" + Math.round(unitSelfCost) + " bạc/đv tiền giống)";
        } else {
          // Meat-eating animals (wolves/bears) cannot grow meat on farm plots -> fallback to market buy
          feedQuote = resolveMarketPrice(activeFeed, city, priceResolver, true);
          feedCostPerSlot = Number.isFinite(feedQuote.price) ? ration * feedQuote.price * buyMult : NaN;
          feedSelfGrownNote = "Thú ăn thịt (không trồng được trên ruộng, tính theo giá chợ)";
        }
      } else {
        feedQuote = resolveMarketPrice(activeFeed, city, priceResolver, true);
        feedCostPerSlot = Number.isFinite(feedQuote.price) ? ration * feedQuote.price * buyMult : NaN;
      }
    }

    // Output per slot
    const hasOutputBonus = activity.towns.includes(saleCity);
    let outputPerSlot = 1;
    if (crop) {
      outputPerSlot = 4.5 * (isPremium ? 2 : 1) * (hasOutputBonus ? 1.1 : 1);
    } else if (produce) {
      outputPerSlot = 9 * (hasOutputBonus ? 1.1 : 1);
    } else if (meat) {
      outputPerSlot = getButcherOutput(hasOutputBonus);
    }

    const outQuote = resolveMarketPrice(activity.out, saleCity, priceResolver, true);
    const grossPerSlot = Number.isFinite(outQuote.price) ? outputPerSlot * outQuote.price * keep : NaN;
    const extraPerSlot = focusPerSlot * focusValuePerPt + stationFeePerSlot;
    const netPerSlot = grossPerSlot - seedNetPerSlot - feedCostPerSlot - extraPerSlot;

    const slotsPerPlot = activity.slots || 9;
    const grossPerPlot = cleanZero(grossPerSlot * slotsPerPlot);
    const seedPerPlot = cleanZero(seedNetPerSlot * slotsPerPlot);
    const feedPerPlot = cleanZero(feedCostPerSlot * slotsPerPlot);
    const extraPerPlot = cleanZero(extraPerSlot * slotsPerPlot);
    const netPerPlot = cleanZero(netPerSlot * slotsPerPlot);
    const netPerPlotDay = cleanZero(netPerPlot * 24 / hours);
    const totalNetCycle = cleanZero(netPerPlot * plots);
    const totalNetDay = cleanZero(netPerPlotDay * plots);

    const investedPerPlot = Math.max(0, seedPerPlot) + feedPerPlot + extraPerPlot;
    const roiPct = Number.isFinite(netPerPlot) && investedPerPlot > 1e-6 ? cleanZero((netPerPlot / investedPerPlot) * 100) : null;

    return {
      activityId: activity.id,
      city,
      saleCity,
      hasOutputBonus,
      hours,
      slotsPerPlot,
      outputPerSlot,
      returnRate,
      ration,
      activeFeed,
      isFav,
      focusPerSlot,
      focusPerPlot: focusPerSlot * slotsPerPlot,
      taxRate,
      seedQuote,
      feedQuote,
      outQuote,
      feedMode,
      feedSelfGrownNote,
      grossPerSlot: cleanZero(grossPerSlot),
      seedNetPerSlot: cleanZero(seedNetPerSlot),
      feedCostPerSlot: cleanZero(feedCostPerSlot),
      netPerSlot: cleanZero(netPerSlot),
      grossPerPlot,
      seedPerPlot,
      feedPerPlot,
      extraPerPlot,
      netPerPlot,
      netPerPlotDay,
      totalNetCycle,
      totalNetDay,
      investedPerPlot: cleanZero(investedPerPlot),
      roiPct,
    };
  }

  // =========================================================================
  // 2. TINH LUYỆN (REFINING)
  // =========================================================================
  const REFINE_TYPES = {
    WOOD: { raw: "WOOD", refined: "PLANKS", label: "Gỗ → Ván gỗ (Planks)", bonusCity: "Fort Sterling" },
    ORE: { raw: "ORE", refined: "METALBAR", label: "Quặng → Thanh kim loại (Metal Bar)", bonusCity: "Thetford" },
    HIDE: { raw: "HIDE", refined: "LEATHER", label: "Da thô → Da thuộc (Leather)", bonusCity: "Martlock" },
    FIBER: { raw: "FIBER", refined: "CLOTH", label: "Bông → Vải (Cloth)", bonusCity: "Lymhurst" },
    ROCK: { raw: "ROCK", refined: "STONEBLOCK", label: "Đá thô → Đá khối (Stone Block)", bonusCity: "Bridgewatch" },
  };

  const REFINE_RAW_QTY = { 2: 1, 3: 2, 4: 2, 5: 3, 6: 4, 7: 5, 8: 5 };
  const REFINE_PREV_QTY = { 2: 0, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 };

  const REFINE_PRESETS = [
    { id: "royal_bonus", label: "Thành Royal có Bonus (+40% → RRR 36,7%)", pb: 58 },
    { id: "royal_bonus_focus", label: "Thành Royal Bonus + Focus (RRR 53,9%)", pb: 117 },
    { id: "royal_normal", label: "Thành Royal thường (RRR 15,2%)", pb: 18 },
    { id: "royal_normal_focus", label: "Thành Royal thường + Focus (RRR 43,5%)", pb: 77 },
    { id: "island_bonus", label: "Đảo tại thành Bonus (RRR 28,6%)", pb: 40 },
    { id: "island_bonus_focus", label: "Đảo thành Bonus + Focus (RRR 49,7%)", pb: 99 },
    { id: "island_normal", label: "Đảo thường không Focus (RRR 0%)", pb: 0 },
  ];

  function getRefineItemIds(typeKey, tier, enchant = 0) {
    const t = REFINE_TYPES[typeKey];
    const e = typeKey === "ROCK" || tier < 4 ? 0 : enchant;
    const suffix = e > 0 ? "_LEVEL" + e + "@" + e : "";
    const rawId = "T" + tier + "_" + t.raw + suffix;
    const outId = "T" + tier + "_" + t.refined + suffix;
    let prevId = null;
    if (tier >= 3) {
      // Enchanted T4.x needs T3.0 refined; T5.x+ needs T(tier-1).x refined
      const prevSuffix = tier >= 5 && e > 0 ? "_LEVEL" + e + "@" + e : "";
      prevId = "T" + (tier - 1) + "_" + t.refined + prevSuffix;
    }
    return { rawId, prevId, outId, bonusCity: t.bonusCity, enchant: e };
  }

  function calcRefine(opts) {
    const {
      typeKey = "ORE",
      tier = 5,
      enchant = 0,
      productionBonusPct = 58,
      usageFeePer100 = 400,
      rawPrice = 0,
      prevPrice = 0,
      sellPrice = 0,
      qty = 100,
      isPremium = true,
      isSellOrder = true,
      useBuyOrder = false,
      focusPerUnit = 0,
    } = opts;

    const ids = getRefineItemIds(typeKey, tier, enchant);
    const rrr = calcRRR(productionBonusPct);
    const rawQty = REFINE_RAW_QTY[tier] || 2;
    const prevQty = REFINE_PREV_QTY[tier] || 0;
    const itemValue = tier <= 2 ? 0 : Math.pow(2, tier + ids.enchant);
    const stationFee = calcStationFee(itemValue, usageFeePer100);
    const buyMult = useBuyOrder ? 1.025 : 1;

    const grossMatCost = (rawQty * rawPrice + prevQty * prevPrice) * buyMult;
    const effectiveMatCost = grossMatCost * (1 - rrr);
    const totalCostPerUnit = effectiveMatCost + stationFee;

    const taxRate = getSellTaxRate(isPremium, isSellOrder);
    const netRevenuePerUnit = sellPrice * (1 - taxRate);
    const profitPerUnit = netRevenuePerUnit - totalCostPerUnit;
    const roiPct = totalCostPerUnit > 0 ? (profitPerUnit / totalCostPerUnit) * 100 : null;
    const breakEven = taxRate < 1 ? totalCostPerUnit / (1 - taxRate) : null;
    const profitPerFocus = focusPerUnit > 0 ? profitPerUnit / focusPerUnit : null;

    return {
      ...ids,
      tier,
      rawQty,
      prevQty,
      rrr,
      rrrPct: rrr * 100,
      itemValue,
      stationFee: cleanZero(stationFee),
      effectiveMatCost: cleanZero(effectiveMatCost),
      totalCostPerUnit: cleanZero(totalCostPerUnit),
      taxRate,
      netRevenuePerUnit: cleanZero(netRevenuePerUnit),
      profitPerUnit: cleanZero(profitPerUnit),
      totalProfit: cleanZero(profitPerUnit * qty),
      totalCost: cleanZero(totalCostPerUnit * qty),
      roiPct: roiPct !== null ? cleanZero(roiPct) : null,
      breakEven: breakEven !== null ? cleanZero(breakEven) : null,
      profitPerFocus: profitPerFocus !== null ? cleanZero(profitPerFocus) : null,
    };
  }

  // =========================================================================
  // 3. CRAFT CÓ LÃI (CRAFTING PROFIT — ARTIFACT NON-RETURN ENFORCED)
  // =========================================================================
  function calcCraft(recipe, opts) {
    const {
      productionBonusPct = 33, // Royal bonus city (+15% + 18% = 33% -> 24.81% RRR)
      usageFeePer100 = 400,
      materialPrices = {}, // { itemId: price }
      sellPrice = 0,
      qty = 10,
      isPremium = true,
      isSellOrder = true,
      useBuyOrder = false,
      journalProfitPerCraft = 0,
    } = opts;

    const rrr = calcRRR(productionBonusPct);
    const buyMult = useBuyOrder ? 1.025 : 1;
    const output = recipe.output || 1;

    let returnableMatCost = 0;
    let nonReturnableMatCost = 0;
    const breakdown = [];

    for (const mat of recipe.materials) {
      const unitPrice = Number(materialPrices[mat.id]) || 0;
      const isReturnable = mat.returnable !== false;
      // CRITICAL ALBION RULE: Artifacts / Hearts / Crests NEVER return with RRR!
      const effectiveQty = isReturnable ? mat.qty * (1 - rrr) : mat.qty;
      const cost = effectiveQty * unitPrice * buyMult;
      if (isReturnable) returnableMatCost += cost;
      else nonReturnableMatCost += cost;
      breakdown.push({
        id: mat.id,
        qty: mat.qty,
        returnable: isReturnable,
        effectiveQty: cleanZero(effectiveQty),
        unitPrice,
        cost: cleanZero(cost),
      });
    }

    const stationFeePerCraft = calcStationFee(recipe.itemValue, usageFeePer100);
    const totalCostPerCraft = returnableMatCost + nonReturnableMatCost + stationFeePerCraft;
    const totalCostPerUnit = totalCostPerCraft / output;

    const taxRate = getSellTaxRate(isPremium, isSellOrder);
    const netRevenuePerUnit = sellPrice * (1 - taxRate);
    const profitPerUnit = netRevenuePerUnit - totalCostPerUnit + (journalProfitPerCraft / output);
    const roiPct = totalCostPerUnit > 0 ? (profitPerUnit / totalCostPerUnit) * 100 : null;
    const breakEven = taxRate < 1 ? totalCostPerUnit / (1 - taxRate) : null;

    return {
      itemId: recipe.id,
      output,
      rrr,
      rrrPct: rrr * 100,
      breakdown,
      returnableMatCost: cleanZero(returnableMatCost),
      nonReturnableMatCost: cleanZero(nonReturnableMatCost),
      stationFeePerCraft: cleanZero(stationFeePerCraft),
      totalCostPerUnit: cleanZero(totalCostPerUnit),
      taxRate,
      netRevenuePerUnit: cleanZero(netRevenuePerUnit),
      profitPerUnit: cleanZero(profitPerUnit),
      totalProfit: cleanZero(profitPerUnit * qty),
      roiPct: roiPct !== null ? cleanZero(roiPct) : null,
      breakEven: breakEven !== null ? cleanZero(breakEven) : null,
    };
  }

  // =========================================================================
  // 4. SỔ THỢ (LABOURER CALCULATOR)
  // =========================================================================
  const LABOURER_TYPES = {
    WOOD: { label: "Thợ Đốn Gỗ (Lumberjack)", journal: "WOOD", resource: "WOOD", kind: "gather" },
    ORE: { label: "Thợ Đào Quặng (Prospector)", journal: "ORE", resource: "ORE", kind: "gather" },
    HIDE: { label: "Thợ Săn Da (Gamekeeper)", journal: "HIDE", resource: "HIDE", kind: "gather" },
    FIBER: { label: "Thợ Hái Bông (Cropper)", journal: "FIBER", resource: "FIBER", kind: "gather" },
    STONE: { label: "Thợ Đập Đá (Stonecutter)", journal: "STONE", resource: "ROCK", kind: "gather" },
    WARRIOR: { label: "Thợ Rèn (Blacksmith)", journal: "WARRIOR", resource: "METALBAR", kind: "craft" },
    HUNTER: { label: "Thợ Cung / Da (Fletcher)", journal: "HUNTER", resource: "LEATHER", kind: "craft" },
    MAGE: { label: "Thợ Phép / Vải (Imbuer)", journal: "MAGE", resource: "CLOTH", kind: "craft" },
    TOOLMAKER: { label: "Thợ Dụng Cụ (Tinker)", journal: "TOOLMAKER", resource: "PLANKS", kind: "craft" },
    MERCENARY: { label: "Lính Đánh Thuê (Mercenary — Bạc trực tiếp)", journal: "MERCENARY", resource: null, kind: "silver" },
  };

  const JOURNAL_FAME = { 2: 900, 3: 1800, 4: 3600, 5: 7200, 6: 14400, 7: 28800, 8: 57600 };
  const HAPPINESS_TARGET = { 2: 20, 3: 45, 4: 90, 5: 150, 6: 225, 7: 330, 8: 450 };
  const GATHER_BASE_UNITS = { 2: 40, 3: 24, 4: 18, 5: 12, 6: 8, 7: 6, 8: 4 };
  const CRAFT_BASE_UNITS = { 2: 32, 3: 20, 4: 14, 5: 10, 6: 7, 7: 5, 8: 3.5 };
  const MERC_BASE_SILVER = { 2: 600, 3: 1200, 4: 2400, 5: 4800, 6: 9600, 7: 19200, 8: 38400 };

  function calcLabourerYieldPct(tier, happiness) {
    const target = HAPPINESS_TARGET[tier] || 150;
    const h = Math.max(0, Number(happiness) || 0);
    if (h <= target) {
      return clamp(50, 100, (h / target) * 100);
    }
    // Scales linearly from 100% up to official cap of 150%
    return clamp(100, 150, 100 + 50 * ((h - target) / target));
  }

  function calcLabourer(opts) {
    const {
      typeKey = "WARRIOR",
      tier = 5,
      happiness = 300,
      yieldOverridePct = null,
      fullJournalPrice = 0,
      emptyJournalPrice = 0,
      resourceUnitPrice = 0,
      manualLootValue = null,
      otherCost = 0,
      houses = 1,
      labourersPerHouse = 3,
      isPremium = true,
      isSellOrder = true,
      useBuyOrder = false,
    } = opts;

    const info = LABOURER_TYPES[typeKey] || LABOURER_TYPES.WARRIOR;
    const yieldPct = yieldOverridePct !== null && Number.isFinite(Number(yieldOverridePct))
      ? clamp(50, 150, Number(yieldOverridePct))
      : calcLabourerYieldPct(tier, happiness);

    const yieldMult = yieldPct / 100;
    const fameToFill = JOURNAL_FAME[tier] || 7200;
    const taxRate = getSellTaxRate(isPremium, isSellOrder);
    const buyMult = useBuyOrder ? 1.025 : 1;

    let returnedUnits = 0;
    let directSilver = 0;
    let lootGrossValue = 0;

    if (info.kind === "silver") {
      directSilver = (MERC_BASE_SILVER[tier] || 4800) * yieldMult;
    } else {
      const baseUnits = info.kind === "gather" ? (GATHER_BASE_UNITS[tier] || 12) : (CRAFT_BASE_UNITS[tier] || 10);
      returnedUnits = baseUnits * yieldMult;
      lootGrossValue = manualLootValue !== null && Number.isFinite(Number(manualLootValue))
        ? Number(manualLootValue)
        : returnedUnits * resourceUnitPrice;
    }

    const costPerLabourer = fullJournalPrice * buyMult + otherCost;
    const revenuePerLabourer = (lootGrossValue + emptyJournalPrice) * (1 - taxRate) + directSilver;
    const profitPerLabourer = revenuePerLabourer - costPerLabourer;
    const totalLabourers = Math.max(1, houses * labourersPerHouse);
    const profitPerHouse = profitPerLabourer * labourersPerHouse;
    const totalDailyProfit = profitPerLabourer * totalLabourers;
    const roiPct = costPerLabourer > 0 ? (profitPerLabourer / costPerLabourer) * 100 : null;

    return {
      typeKey,
      tier,
      fullJournalId: "T" + tier + "_JOURNAL_" + info.journal + "_FULL",
      emptyJournalId: "T" + tier + "_JOURNAL_" + info.journal + "_EMPTY",
      resourceId: info.resource ? "T" + tier + "_" + info.resource : null,
      fameToFill,
      yieldPct: cleanZero(yieldPct),
      returnedUnits: cleanZero(returnedUnits),
      directSilver: cleanZero(directSilver),
      lootGrossValue: cleanZero(lootGrossValue),
      costPerLabourer: cleanZero(costPerLabourer),
      revenuePerLabourer: cleanZero(revenuePerLabourer),
      profitPerLabourer: cleanZero(profitPerLabourer),
      profitPerHouse: cleanZero(profitPerHouse),
      totalLabourers,
      totalDailyProfit: cleanZero(totalDailyProfit),
      roiPct: roiPct !== null ? cleanZero(roiPct) : null,
    };
  }

  // =========================================================================
  // 5. BIẾN ĐỔI (TRANSMUTE CALCULATOR)
  // =========================================================================
  // Official Albion Online Transmutation base silver cost per step
  const TRANSMUTE_TIER_COST = {
    5: [781, 1563, 3125, 6250, 25000],
    6: [1250, 2500, 5000, 16500, 66000],
    7: [2500, 5000, 15750, 51975, 207900],
    8: [5000, 15000, 47250, 155925, 779625],
  };
  const TRANSMUTE_ENCHANT_COST = {
    4: [1500, 3000, 6000, 24000],
    5: [2000, 4000, 8000, 32000],
    6: [3000, 6000, 19800, 79200],
    7: [4800, 15120, 49896, 199584],
    8: [14400, 45360, 149688, 748440],
  };
  const TRANSMUTE_STONE_COST = { 5: 1180, 6: 2640, 7: 5640, 8: 14080 };

  function getTransmutePath(resourceType, fromTier, fromEnchant, toTier, toEnchant) {
    const isStone = resourceType === "ROCK";
    const e1 = isStone ? 0 : fromEnchant;
    const e2 = isStone ? 0 : toEnchant;
    if (toTier < fromTier || e2 < e1 || (toTier === fromTier && e2 === e1)) return null;

    const dp = new Map();
    dp.set(fromTier + "." + e1, { base: 0, steps: ["T" + fromTier + "." + e1] });

    for (let t = fromTier; t <= toTier; t++) {
      for (let e = e1; e <= e2; e++) {
        if (t === fromTier && e === e1) continue;
        const candidates = [];
        if (t > fromTier) {
          const prev = dp.get((t - 1) + "." + e);
          if (prev) {
            const fee = isStone ? TRANSMUTE_STONE_COST[t] : TRANSMUTE_TIER_COST[t][e];
            candidates.push({ base: prev.base + fee, steps: [...prev.steps, "T" + t + "." + e] });
          }
        }
        if (e > e1 && !isStone) {
          const prev = dp.get(t + "." + (e - 1));
          if (prev) {
            const fee = TRANSMUTE_ENCHANT_COST[t][e - 1];
            candidates.push({ base: prev.base + fee, steps: [...prev.steps, "T" + t + "." + e] });
          }
        }
        candidates.sort((a, b) => a.base - b.base);
        if (candidates[0]) dp.set(t + "." + e, candidates[0]);
      }
    }
    const best = dp.get(toTier + "." + e2);
    if (!best) return null;
    const fromId = "T" + fromTier + "_" + resourceType + (e1 > 0 ? "_LEVEL" + e1 + "@" + e1 : "");
    const toId = "T" + toTier + "_" + resourceType + (e2 > 0 ? "_LEVEL" + e2 + "@" + e2 : "");
    return { ...best, fromId, toId, stepCount: best.steps.length - 1 };
  }

  function calcTransmute(opts) {
    const {
      resourceType = "ORE",
      fromTier = 4,
      fromEnchant = 0,
      toTier = 4,
      toEnchant = 1,
      buyPrice = 0,
      sellPrice = 0,
      costFactor = 1.0,
      stationFeePerStep = 0,
      haulCost = 0,
      qty = 100,
      isPremium = true,
      isSellOrder = true,
      useBuyOrder = false,
    } = opts;

    const path = getTransmutePath(resourceType, fromTier, fromEnchant, toTier, toEnchant);
    if (!path) return null;

    const buyMult = useBuyOrder ? 1.025 : 1;
    const transmuteFee = path.base * costFactor + path.stepCount * stationFeePerStep;
    const totalCostPerUnit = buyPrice * buyMult + transmuteFee + haulCost;
    const taxRate = getSellTaxRate(isPremium, isSellOrder);
    const netRevenuePerUnit = sellPrice * (1 - taxRate);
    const profitPerUnit = netRevenuePerUnit - totalCostPerUnit;
    const roiPct = totalCostPerUnit > 0 ? (profitPerUnit / totalCostPerUnit) * 100 : null;
    const breakEven = taxRate < 1 ? totalCostPerUnit / (1 - taxRate) : null;

    return {
      ...path,
      transmuteFee: cleanZero(transmuteFee),
      totalCostPerUnit: cleanZero(totalCostPerUnit),
      taxRate,
      netRevenuePerUnit: cleanZero(netRevenuePerUnit),
      profitPerUnit: cleanZero(profitPerUnit),
      totalProfit: cleanZero(profitPerUnit * qty),
      roiPct: roiPct !== null ? cleanZero(roiPct) : null,
      breakEven: breakEven !== null ? cleanZero(breakEven) : null,
    };
  }

  // =========================================================================
  // 6. ROI ĐẢO (ISLAND PAYBACK & ROI)
  // =========================================================================
  const ISLAND_LEVEL_COSTS = {
    1: 18750,
    2: 56250,
    3: 187500,
    4: 562500,
    5: 1250000,
    6: 2500000,
  };

  function getCumulativeIslandCost(targetLevel) {
    let sum = 0;
    for (let l = 1; l <= clamp(1, 6, targetLevel); l++) sum += ISLAND_LEVEL_COSTS[l];
    return sum;
  }

  function calcIslandROI(opts) {
    const {
      islandUpgradeCost = 4575000,
      plotsSetupCost = 0,
      houseFurnitureCost = 0,
      workingCapital = 0,
      dailyNetSilver = 0,
    } = opts;

    const totalInvestment = Math.max(0, (Number(islandUpgradeCost) || 0) + (Number(plotsSetupCost) || 0) + (Number(houseFurnitureCost) || 0) + (Number(workingCapital) || 0));
    const daily = Number(dailyNetSilver) || 0;
    const monthlyProfit = cleanZero(daily * 30);
    const yearlyProfit = cleanZero(daily * 365);

    let paybackDays = null;
    let status = "ok";
    if (totalInvestment <= 0) {
      paybackDays = 0;
      status = "zero_investment";
    } else if (daily <= 0) {
      paybackDays = null;
      status = "no_payback";
    } else {
      paybackDays = Math.ceil(totalInvestment / daily);
    }

    const annualRoiPct = totalInvestment > 0 ? cleanZero((yearlyProfit / totalInvestment) * 100) : null;

    return {
      totalInvestment: cleanZero(totalInvestment),
      dailyNetSilver: cleanZero(daily),
      monthlyProfit,
      yearlyProfit,
      paybackDays,
      annualRoiPct,
      status,
    };
  }

  // =========================================================================
  // 7. TUYẾN BUÔN (TRADE ROUTES / ARBITRAGE)
  // =========================================================================
  function calcTradeRoutes(items, cities, getQuoteFn, opts = {}) {
    const {
      isPremium = true,
      isSellOrder = true,
      useBuyOrder = false,
      maxAgeHours = 6,
      includeRedZone = true,
      minProfit = 0,
      now = Date.now(),
    } = opts;

    const taxRate = getSellTaxRate(isPremium, isSellOrder);
    const buyMult = useBuyOrder ? 1.025 : 1;
    const routes = [];
    let filteredStaleCount = 0;

    for (const item of items) {
      const cityQuotes = [];
      for (const c of cities) {
        if (!includeRedZone && (c === "Caerleon" || c === "Black Market")) continue;
        // Buy from sell_price_min (or buy_price_max if useBuyOrder), sell to sell_price_min (or buy_price_max if instant)
        const buySide = useBuyOrder ? "buy" : "sell";
        const sellSide = isSellOrder ? "sell" : "buy";
        const bq = getQuoteFn(c, item.id, buySide, now);
        const sq = getQuoteFn(c, item.id, sellSide, now);
        cityQuotes.push({ city: c, buy: bq, sell: sq });
      }

      for (const from of cityQuotes) {
        if (!from.buy || !Number.isFinite(from.buy.price) || from.buy.price <= 0) continue;
        if (from.city === "Black Market") continue; // Cannot buy from Black Market
        const buyAgeH = from.buy.freshness?.ageHours ?? Infinity;
        if (buyAgeH > maxAgeHours) { filteredStaleCount++; continue; }

        for (const to of cityQuotes) {
          if (from.city === to.city) continue;
          if (!to.sell || !Number.isFinite(to.sell.price) || to.sell.price <= 0) continue;
          const sellAgeH = to.sell.freshness?.ageHours ?? Infinity;
          if (sellAgeH > maxAgeHours) { filteredStaleCount++; continue; }

          const buyCost = from.buy.price * buyMult;
          const sellNet = to.sell.price * (1 - taxRate);
          const profit = sellNet - buyCost;
          if (profit < minProfit) continue;

          const roiPct = buyCost > 0 ? (profit / buyCost) * 100 : null;
          const isRedZone = from.city === "Caerleon" || to.city === "Caerleon" || to.city === "Black Market";

          routes.push({
            itemId: item.id,
            itemName: item.name || item.id,
            fromCity: from.city,
            toCity: to.city,
            buyPrice: from.buy.price,
            sellPrice: to.sell.price,
            buyCost: cleanZero(buyCost),
            sellNet: cleanZero(sellNet),
            profit: cleanZero(profit),
            roiPct: roiPct !== null ? cleanZero(roiPct) : null,
            buyFreshness: from.buy.freshness,
            sellFreshness: to.sell.freshness,
            isRedZone,
            routeLabel: isRedZone ? "Red Zone (Caerleon — Nguy hiểm)" : "Royal (An toàn)",
          });
        }
      }
    }

    routes.sort((a, b) => b.profit - a.profit);
    return { routes, filteredStaleCount };
  }

  root.AlbionEngine = {
    ROYAL_CITIES,
    cleanZero,
    calcRRR,
    calcStationFee,
    getSellTaxRate,
    isCropOrHerb,
    getFarmCycleHours,
    getButcherOutput,
    resolveSeedPrice,
    resolveMarketPrice,
    calcFarm,
    REFINE_TYPES,
    REFINE_RAW_QTY,
    REFINE_PREV_QTY,
    REFINE_PRESETS,
    getRefineItemIds,
    calcRefine,
    calcCraft,
    LABOURER_TYPES,
    JOURNAL_FAME,
    HAPPINESS_TARGET,
    calcLabourerYieldPct,
    calcLabourer,
    TRANSMUTE_TIER_COST,
    TRANSMUTE_ENCHANT_COST,
    TRANSMUTE_STONE_COST,
    getTransmutePath,
    calcTransmute,
    ISLAND_LEVEL_COSTS,
    getCumulativeIslandCost,
    calcIslandROI,
    calcTradeRoutes,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = root.AlbionEngine;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
