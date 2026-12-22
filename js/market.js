// Live Albion Online Data Project (AODP) Orderbook Client
// Supports Asia (east), Americas (west), Europe (europe) with freshness timestamps & manual overrides
(function (root) {
  const SERVERS = {
    east: { id: "east", label: "Asia (Singapore)", host: "https://east.albion-online-data.com" },
    west: { id: "west", label: "Americas (Washington)", host: "https://west.albion-online-data.com" },
    europe: { id: "europe", label: "Europe (Amsterdam)", host: "https://europe.albion-online-data.com" },
  };

  const ROYAL_CITIES = ["Bridgewatch", "Fort Sterling", "Lymhurst", "Martlock", "Thetford", "Caerleon", "Brecilien"];
  const ALL_TRADE_CITIES = ["Bridgewatch", "Fort Sterling", "Lymhurst", "Martlock", "Thetford", "Caerleon", "Brecilien", "Black Market"];

  const CACHE_TTL_MS = 5 * 60 * 1000; // 5-minute in-memory cache; 1-click refresh bypasses it
  const MANUAL_STORAGE_KEY = "albion-atlas-manual-prices-v2";

  const cache = new Map(); // key: server|city|itemId -> { sellMin, sellMinDate, buyMax, buyMaxDate, fetchedAt }
  let manualPrices = {};

  function loadManualStorage() {
    try {
      if (typeof localStorage !== "undefined") {
        const raw = localStorage.getItem(MANUAL_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) manualPrices = parsed;
        }
      }
    } catch {}
  }
  loadManualStorage();

  function saveManualStorage() {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(MANUAL_STORAGE_KEY, JSON.stringify(manualPrices));
      }
    } catch {}
  }

  function parseUtcDate(str) {
    if (!str || typeof str !== "string" || str.startsWith("0001-01-01")) return null;
    const iso = /Z$|[+-]\d\d:\d\d$/.test(str) ? str : str + "Z";
    const ms = Date.parse(iso);
    return Number.isFinite(ms) && ms > 946684800000 ? ms : null;
  }

  function formatFreshness(dateInput, now = Date.now()) {
    const ms = typeof dateInput === "number" ? dateInput : parseUtcDate(dateInput);
    if (!ms) return { text: "Không có giá", level: "missing", ageMs: Infinity, ageHours: Infinity };
    const ageMs = Math.max(0, now - ms);
    const mins = Math.floor(ageMs / 60000);
    const hours = ageMs / 3600000;
    let text;
    if (mins < 1) text = "Vừa xong";
    else if (mins < 60) text = mins + " phút trước";
    else if (hours < 24) text = Math.floor(hours) + " giờ trước";
    else text = Math.floor(hours / 24) + " ngày trước";

    let level = "fresh";
    if (hours >= 24) level = "stale";
    else if (hours >= 6) level = "warn";
    else if (hours >= 1) level = "ok";

    return { text, level, ageMs, ageHours: hours, timestamp: ms };
  }

  function cacheKey(server, city, itemId) {
    return server + "|" + city + "|" + itemId;
  }

  function manualKey(server, city, itemId, side = "sell") {
    return server + "|" + city + "|" + itemId + "|" + side;
  }

  function setManualPrice(server, city, itemId, price, side = "sell") {
    const k = manualKey(server, city, itemId, side);
    if (price === null || price === "" || !Number.isFinite(Number(price)) || Number(price) < 0) {
      delete manualPrices[k];
    } else {
      manualPrices[k] = { price: Number(price), updatedAt: Date.now() };
    }
    saveManualStorage();
  }

  function getManualPrice(server, city, itemId, side = "sell") {
    const entry = manualPrices[manualKey(server, city, itemId, side)];
    return entry && Number.isFinite(entry.price) ? entry : null;
  }

  function clearManualPrice(server, city, itemId, side = "sell") {
    delete manualPrices[manualKey(server, city, itemId, side)];
    saveManualStorage();
  }

  function clearAllManualPrices() {
    manualPrices = {};
    saveManualStorage();
  }

  function listManualKeys() {
    return Object.keys(manualPrices);
  }

  function chunkIds(ids, maxItems = 35, maxChars = 1400) {
    const unique = [...new Set(ids.filter(Boolean))];
    const chunks = [];
    let current = [];
    let len = 0;
    for (const id of unique) {
      const add = encodeURIComponent(id).length + 1;
      if (current.length >= maxItems || (current.length > 0 && len + add > maxChars)) {
        chunks.push(current);
        current = [];
        len = 0;
      }
      current.push(id);
      len += add;
    }
    if (current.length) chunks.push(current);
    return chunks;
  }

  async function fetchPrices(server, itemIds, cities = ROYAL_CITIES, opts = {}) {
    const srv = SERVERS[server] || SERVERS.east;
    const force = Boolean(opts.force);
    const now = Date.now();
    const uniqueIds = [...new Set(itemIds.filter(Boolean))];
    const needIds = force
      ? uniqueIds
      : uniqueIds.filter((id) =>
          cities.some((c) => {
            const hit = cache.get(cacheKey(srv.id, c, id));
            return !hit || now - hit.fetchedAt > CACHE_TTL_MS;
          })
        );

    if (!needIds.length) return { fetched: 0, fromCache: true };

    const chunks = chunkIds(needIds);
    const locParam = encodeURIComponent(cities.join(","));
    let fetchedRows = 0;

    for (const chunk of chunks) {
      const idsParam = chunk.map(encodeURIComponent).join(",");
      const url = srv.host + "/api/v2/stats/prices/" + idsParam + ".json?locations=" + locParam + "&qualities=1";
      let attempts = 0;
      let rows = null;
      while (attempts < 2) {
        attempts++;
        const resp = await fetch(url, { cache: "no-store", signal: opts.signal });
        if (resp.status === 429 && attempts < 2) {
          const retrySec = Math.min(5, Math.max(1, Number(resp.headers.get("Retry-After") || 2)));
          await new Promise((r) => setTimeout(r, retrySec * 1000));
          continue;
        }
        if (!resp.ok) throw new Error("AODP HTTP " + resp.status);
        rows = await resp.json();
        break;
      }
      if (!Array.isArray(rows)) continue;
      const stamp = Date.now();
      // Initialize requested pairs so missing items are cached as 0 rather than refetched constantly
      for (const id of chunk) {
        for (const c of cities) {
          const k = cacheKey(srv.id, c, id);
          if (!cache.has(k) || force) {
            cache.set(k, { sellMin: 0, sellMinDate: null, buyMax: 0, buyMaxDate: null, fetchedAt: stamp });
          }
        }
      }
      for (const r of rows) {
        if (Number(r.quality) !== 1) continue;
        const k = cacheKey(srv.id, r.city, r.item_id);
        cache.set(k, {
          sellMin: Number(r.sell_price_min) || 0,
          sellMinDate: parseUtcDate(r.sell_price_min_date),
          buyMax: Number(r.buy_price_max) || 0,
          buyMaxDate: parseUtcDate(r.buy_price_max_date),
          fetchedAt: stamp,
        });
        fetchedRows++;
      }
    }
    return { fetched: fetchedRows, fromCache: false };
  }

  function injectQuote(server, city, itemId, quote) {
    cache.set(cacheKey(server, city, itemId), {
      sellMin: Number(quote.sellMin) || 0,
      sellMinDate: quote.sellMinDate ? parseUtcDate(quote.sellMinDate) || quote.sellMinDate : Date.now(),
      buyMax: Number(quote.buyMax) || 0,
      buyMaxDate: quote.buyMaxDate ? parseUtcDate(quote.buyMaxDate) || quote.buyMaxDate : Date.now(),
      fetchedAt: Date.now(),
    });
  }

  function clearCache() {
    cache.clear();
  }

  /**
   * Resolve a price for (server, city, itemId, side='sell'|'buy')
   * side='sell' -> sell_price_min (lowest ask / sell order reference)
   * side='buy'  -> buy_price_max (highest bid / buy order reference)
   */
  function getQuote(server, city, itemId, side = "sell", now = Date.now()) {
    const manual = getManualPrice(server, city, itemId, side);
    if (manual) {
      return {
        price: manual.price,
        source: "manual",
        isManual: true,
        freshness: { text: "Đang dùng giá tay", level: "manual", ageMs: 0, ageHours: 0 },
      };
    }
    const row = cache.get(cacheKey(server, city, itemId));
    if (!row) {
      return { price: NaN, source: "missing", isManual: false, freshness: formatFreshness(null, now) };
    }
    const p = side === "buy" ? row.buyMax : row.sellMin;
    const d = side === "buy" ? row.buyMaxDate : row.sellMinDate;
    if (p > 0) {
      return { price: p, source: "live", isManual: false, freshness: formatFreshness(d, now) };
    }
    // Fallback to other side of orderbook only if requested explicitly
    return { price: NaN, source: "missing", isManual: false, freshness: formatFreshness(null, now) };
  }

  function getCrossCityMedian(server, itemId, excludeCity, side = "sell", now = Date.now()) {
    const vals = [];
    let newest = 0;
    for (const c of ROYAL_CITIES) {
      if (c === excludeCity) continue;
      const q = getQuote(server, c, itemId, side, now);
      if (Number.isFinite(q.price) && q.price > 0) {
        vals.push(q.price);
        if (q.freshness.timestamp) newest = Math.max(newest, q.freshness.timestamp);
      }
    }
    if (!vals.length) return null;
    vals.sort((a, b) => a - b);
    const mid = Math.floor(vals.length / 2);
    const median = vals.length % 2 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
    return {
      price: median,
      source: "fallback_city",
      isManual: false,
      cityCount: vals.length,
      freshness: formatFreshness(newest || null, now),
    };
  }

  root.AlbionMarket = {
    SERVERS,
    ROYAL_CITIES,
    ALL_TRADE_CITIES,
    parseUtcDate,
    formatFreshness,
    chunkIds,
    fetchPrices,
    injectQuote,
    clearCache,
    getQuote,
    getCrossCityMedian,
    setManualPrice,
    getManualPrice,
    clearManualPrice,
    clearAllManualPrices,
    listManualKeys,
  };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = root.AlbionMarket;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
