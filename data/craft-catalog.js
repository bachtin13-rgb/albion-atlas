// Curated Albion Online Crafting, Labourer, Trade & Item Library catalog
// Artifacts / Hearts / Crests explicitly marked returnable: false (Albion Online rule: 0% RRR return)
(function (root) {
  const CRAFT_ITEMS = [
    // --- BAGS & CAPES (High liquidity, non-artifact + faction artifact) ---
    { id: "T4_BAG", name: "Túi T4 (Adept's Bag)", cat: "Túi & Áo choàng", tier: 4, itemValue: 64, bonusCity: "Lymhurst",
      materials: [{ id: "T4_CLOTH", qty: 8, returnable: true }, { id: "T4_LEATHER", qty: 8, returnable: true }] },
    { id: "T5_BAG", name: "Túi T5 (Expert's Bag)", cat: "Túi & Áo choàng", tier: 5, itemValue: 128, bonusCity: "Lymhurst",
      materials: [{ id: "T5_CLOTH", qty: 8, returnable: true }, { id: "T5_LEATHER", qty: 8, returnable: true }] },
    { id: "T6_BAG", name: "Túi T6 (Master's Bag)", cat: "Túi & Áo choàng", tier: 6, itemValue: 256, bonusCity: "Lymhurst",
      materials: [{ id: "T6_CLOTH", qty: 8, returnable: true }, { id: "T6_LEATHER", qty: 8, returnable: true }] },
    { id: "T4_BAG_INSIGHT", name: "Túi Tri Thức T4 (Satchel of Insight)", cat: "Túi & Áo choàng", tier: 4, itemValue: 256, bonusCity: "Lymhurst",
      materials: [{ id: "T4_CLOTH", qty: 8, returnable: true }, { id: "T4_LEATHER", qty: 8, returnable: true }, { id: "T4_SKILLBOOK_STANDARD", qty: 1, returnable: false }] },
    { id: "T4_CAPEITEM_FW_THETFORD", name: "Áo choàng Thetford T4 (Artifact)", cat: "Túi & Áo choàng", tier: 4, itemValue: 192, bonusCity: "Thetford",
      materials: [{ id: "T4_CAPE", qty: 1, returnable: false }, { id: "T4_ARTEFACT_TOKEN_FAVOR_1", qty: 1, returnable: false }, { id: "T1_FACTION_SWAMP_TOKEN_1", qty: 1, returnable: false }] },
    { id: "T4_CAPEITEM_FW_LYMHURST", name: "Áo choàng Lymhurst T4 (Artifact)", cat: "Túi & Áo choàng", tier: 4, itemValue: 192, bonusCity: "Lymhurst",
      materials: [{ id: "T4_CAPE", qty: 1, returnable: false }, { id: "T4_ARTEFACT_TOKEN_FAVOR_1", qty: 1, returnable: false }, { id: "T1_FACTION_FOREST_TOKEN_1", qty: 1, returnable: false }] },

    // --- WEAPONS (Non-artifact & Artifact) ---
    { id: "T4_MAIN_AXE", name: "Rìu Chiến T4 (Battleaxe)", cat: "Vũ khí", tier: 4, itemValue: 96, bonusCity: "Martlock",
      materials: [{ id: "T4_METALBAR", qty: 16, returnable: true }, { id: "T4_PLANKS", qty: 8, returnable: true }] },
    { id: "T5_MAIN_AXE", name: "Rìu Chiến T5 (Battleaxe)", cat: "Vũ khí", tier: 5, itemValue: 192, bonusCity: "Martlock",
      materials: [{ id: "T5_METALBAR", qty: 16, returnable: true }, { id: "T5_PLANKS", qty: 8, returnable: true }] },
    { id: "T6_MAIN_AXE", name: "Rìu Chiến T6 (Battleaxe)", cat: "Vũ khí", tier: 6, itemValue: 384, bonusCity: "Martlock",
      materials: [{ id: "T6_METALBAR", qty: 16, returnable: true }, { id: "T6_PLANKS", qty: 8, returnable: true }] },
    { id: "T4_2H_DUALAXE_KEEPER", name: "Rìu Bear Paws T4 (Artifact)", cat: "Vũ khí", tier: 4, itemValue: 256, bonusCity: "Martlock",
      materials: [{ id: "T4_METALBAR", qty: 20, returnable: true }, { id: "T4_PLANKS", qty: 12, returnable: true }, { id: "T4_ARTEFACT_2H_DUALAXE_KEEPER", qty: 1, returnable: false }] },
    { id: "T5_2H_DUALAXE_KEEPER", name: "Rìu Bear Paws T5 (Artifact)", cat: "Vũ khí", tier: 5, itemValue: 512, bonusCity: "Martlock",
      materials: [{ id: "T5_METALBAR", qty: 20, returnable: true }, { id: "T5_PLANKS", qty: 12, returnable: true }, { id: "T5_ARTEFACT_2H_DUALAXE_KEEPER", qty: 1, returnable: false }] },
    { id: "T4_2H_BOW", name: "Cung T4 (Bow)", cat: "Vũ khí", tier: 4, itemValue: 128, bonusCity: "Lymhurst",
      materials: [{ id: "T4_PLANKS", qty: 32, returnable: true }] },
    { id: "T6_2H_BOW", name: "Cung T6 (Bow)", cat: "Vũ khí", tier: 6, itemValue: 512, bonusCity: "Lymhurst",
      materials: [{ id: "T6_PLANKS", qty: 32, returnable: true }] },
    { id: "T4_MAIN_SPEAR", name: "Thương T4 (1H Spear)", cat: "Vũ khí", tier: 4, itemValue: 96, bonusCity: "Fort Sterling",
      materials: [{ id: "T4_PLANKS", qty: 16, returnable: true }, { id: "T4_METALBAR", qty: 8, returnable: true }] },
    { id: "T4_MAIN_CURSEDSTAFF", name: "Gậy Nguyền T4 (1H Cursed Staff)", cat: "Vũ khí", tier: 4, itemValue: 96, bonusCity: "Bridgewatch",
      materials: [{ id: "T4_PLANKS", qty: 16, returnable: true }, { id: "T4_METALBAR", qty: 8, returnable: true }] },
    { id: "T4_MAIN_NATURESTAFF", name: "Gậy Tự Nhiên T4 (1H Nature Staff)", cat: "Vũ khí", tier: 4, itemValue: 96, bonusCity: "Thetford",
      materials: [{ id: "T4_PLANKS", qty: 16, returnable: true }, { id: "T4_CLOTH", qty: 8, returnable: true }] },

    // --- ARMOR (High Black Market & Royal demand) ---
    { id: "T4_ARMOR_LEATHER_SET2", name: "Áo Giáp Lính Đánh Thuê T4 (Mercenary Jacket)", cat: "Giáp", tier: 4, itemValue: 64, bonusCity: "Thetford",
      materials: [{ id: "T4_LEATHER", qty: 16, returnable: true }] },
    { id: "T5_ARMOR_LEATHER_SET2", name: "Áo Giáp Lính Đánh Thuê T5 (Mercenary Jacket)", cat: "Giáp", tier: 5, itemValue: 128, bonusCity: "Thetford",
      materials: [{ id: "T5_LEATHER", qty: 16, returnable: true }] },
    { id: "T6_ARMOR_LEATHER_SET2", name: "Áo Giáp Lính Đánh Thuê T6 (Mercenary Jacket)", cat: "Giáp", tier: 6, itemValue: 256, bonusCity: "Thetford",
      materials: [{ id: "T6_LEATHER", qty: 16, returnable: true }] },
    { id: "T4_ARMOR_CLOTH_SET2", name: "Áo Choàng Tu Sĩ T4 (Cleric Robe)", cat: "Giáp", tier: 4, itemValue: 64, bonusCity: "Thetford",
      materials: [{ id: "T4_CLOTH", qty: 16, returnable: true }] },
    { id: "T5_ARMOR_CLOTH_SET2", name: "Áo Choàng Tu Sĩ T5 (Cleric Robe)", cat: "Giáp", tier: 5, itemValue: 128, bonusCity: "Thetford",
      materials: [{ id: "T5_CLOTH", qty: 16, returnable: true }] },
    { id: "T4_ARMOR_PLATE_SET1", name: "Giáp Sắt Lính T4 (Soldier Armor)", cat: "Giáp", tier: 4, itemValue: 64, bonusCity: "Bridgewatch",
      materials: [{ id: "T4_METALBAR", qty: 16, returnable: true }] },
    { id: "T4_HEAD_LEATHER_SET2", name: "Mũ Thợ Săn T4 (Hunter Hood)", cat: "Giáp", tier: 4, itemValue: 32, bonusCity: "Martlock",
      materials: [{ id: "T4_LEATHER", qty: 8, returnable: true }] },
    { id: "T4_SHOES_PLATE_SET1", name: "Giày Lính T4 (Soldier Boots)", cat: "Giáp", tier: 4, itemValue: 32, bonusCity: "Bridgewatch",
      materials: [{ id: "T4_METALBAR", qty: 8, returnable: true }] },
    { id: "T4_ARMOR_LEATHER_MORGANA", name: "Áo Giáp Stalker T4 (Artifact)", cat: "Giáp", tier: 4, itemValue: 192, bonusCity: "Thetford",
      materials: [{ id: "T4_LEATHER", qty: 16, returnable: true }, { id: "T4_ARTEFACT_ARMOR_LEATHER_MORGANA", qty: 1, returnable: false }] },

    // --- FOOD & POTIONS (Caerleon / Brecilien bonus) ---
    { id: "T8_MEAL_STEW", name: "Thịt Hầm Bò T8 (Beef Stew ×10)", cat: "Đồ ăn & Thuốc", tier: 8, output: 10, itemValue: 480, bonusCity: "Caerleon",
      materials: [{ id: "T8_PUMPKIN", qty: 36, returnable: true }, { id: "T8_BREAD", qty: 36, returnable: true }, { id: "T8_MEAT", qty: 72, returnable: true }] },
    { id: "T7_MEAL_OMELETTE", name: "Trứng Chiên Thịt Heo T7 (Pork Omelette ×10)", cat: "Đồ ăn & Thuốc", tier: 7, output: 10, itemValue: 240, bonusCity: "Caerleon",
      materials: [{ id: "T7_CORN", qty: 36, returnable: true }, { id: "T5_EGG", qty: 18, returnable: true }, { id: "T7_MEAT", qty: 72, returnable: true }] },
    { id: "T6_POTION_HEAL", name: "Bình Máu Lớn T6 (Major Healing Potion ×5)", cat: "Đồ ăn & Thuốc", tier: 6, output: 5, itemValue: 160, bonusCity: "Brecilien",
      materials: [{ id: "T6_FOXGLOVE", qty: 72, returnable: true }, { id: "T5_EGG", qty: 18, returnable: true }, { id: "T6_ALCOHOL", qty: 18, returnable: true }] },
    { id: "T4_POTION_HEAL", name: "Bình Máu T4 (Healing Potion ×5)", cat: "Đồ ăn & Thuốc", tier: 4, output: 5, itemValue: 40, bonusCity: "Brecilien",
      materials: [{ id: "T4_BURDOCK", qty: 24, returnable: true }, { id: "T3_EGG", qty: 6, returnable: true }] },
  ];

  // High-volume items for Trade Routes (Arbitrage) scanner
  const TRADE_PRESETS = {
    refined: {
      label: "Tài nguyên tinh luyện (T4–T7)",
      items: [
        { id: "T4_METALBAR", name: "Thanh Sắt T4" }, { id: "T5_METALBAR", name: "Thanh Thép T5" }, { id: "T6_METALBAR", name: "Thanh Titan T6" },
        { id: "T4_PLANKS", name: "Ván Gỗ T4" }, { id: "T5_PLANKS", name: "Ván Gỗ T5" }, { id: "T6_PLANKS", name: "Ván Gỗ T6" },
        { id: "T4_LEATHER", name: "Da Thuộc T4" }, { id: "T5_LEATHER", name: "Da Thuộc T5" }, { id: "T6_LEATHER", name: "Da Thuộc T6" },
        { id: "T4_CLOTH", name: "Vải T4" }, { id: "T5_CLOTH", name: "Vải T5" }, { id: "T6_CLOTH", name: "Vải T6" },
        { id: "T4_STONEBLOCK", name: "Đá Khối T4" }, { id: "T5_STONEBLOCK", name: "Đá Khối T5" }, { id: "T6_STONEBLOCK", name: "Đá Khối T6" },
      ]
    },
    farm: {
      label: "Nông sản, Thịt & Sữa",
      items: [
        { id: "T3_MEAT", name: "Thịt gà T3" }, { id: "T5_MEAT", name: "Thịt ngỗng T5" }, { id: "T6_MEAT", name: "Thịt cừu T6" },
        { id: "T7_MEAT", name: "Thịt heo T7" }, { id: "T8_MEAT", name: "Thịt bò T8" },
        { id: "T6_MILK", name: "Sữa cừu T6" }, { id: "T8_MILK", name: "Sữa bò T8" }, { id: "T5_EGG", name: "Trứng ngỗng T5" },
        { id: "T6_POTATO", name: "Khoai tây T6" }, { id: "T7_CORN", name: "Bắp T7" }, { id: "T8_PUMPKIN", name: "Bí ngô T8" },
        { id: "T6_FOXGLOVE", name: "Thảo dược Foxglove T6" }, { id: "T7_MULLEIN", name: "Thảo dược Mullein T7" }, { id: "T8_YARROW", name: "Thảo dược Yarrow T8" },
      ]
    },
    gear: {
      label: "Trang bị & Túi phổ biến (Royal / BM)",
      items: [
        { id: "T4_BAG", name: "Túi T4" }, { id: "T5_BAG", name: "Túi T5" }, { id: "T6_BAG", name: "Túi T6" },
        { id: "T4_MAIN_AXE", name: "Rìu Chiến T4" }, { id: "T5_MAIN_AXE", name: "Rìu Chiến T5" },
        { id: "T4_ARMOR_LEATHER_SET2", name: "Áo Mercenary T4" }, { id: "T5_ARMOR_LEATHER_SET2", name: "Áo Mercenary T5" },
        { id: "T4_ARMOR_CLOTH_SET2", name: "Áo Cleric T4" }, { id: "T4_HEAD_LEATHER_SET2", name: "Mũ Hunter T4" },
        { id: "T4_SHOES_PLATE_SET1", name: "Giày Soldier T4" }, { id: "T8_MEAL_STEW", name: "Thịt hầm bò T8" }, { id: "T7_MEAL_OMELETTE", name: "Trứng chiên heo T7" },
      ]
    },
    mounts: {
      label: "Thú cưỡi & Sổ thợ",
      items: [
        { id: "T3_MOUNT_HORSE", name: "Ngựa T3" }, { id: "T4_MOUNT_HORSE", name: "Ngựa T4" }, { id: "T5_MOUNT_HORSE", name: "Ngựa T5" },
        { id: "T3_MOUNT_OX", name: "Bò T3" }, { id: "T4_MOUNT_OX", name: "Bò T4" }, { id: "T5_MOUNT_OX", name: "Bò T5" }, { id: "T6_MOUNT_OX", name: "Bò T6" },
        { id: "T5_MOUNT_COUGAR_KEEPER", name: "Swiftclaw T5" }, { id: "T7_MOUNT_DIREBOAR", name: "Lợn Rừng T7" },
        { id: "T5_JOURNAL_WARRIOR_FULL", name: "Sổ Thợ Rèn T5 (Full)" }, { id: "T6_JOURNAL_WARRIOR_FULL", name: "Sổ Thợ Rèn T6 (Full)" },
        { id: "T5_JOURNAL_HIDE_FULL", name: "Sổ Săn Da T5 (Full)" }, { id: "T6_JOURNAL_HIDE_FULL", name: "Sổ Săn Da T6 (Full)" },
      ]
    }
  };

  const EXTRA_ITEM_NAMES = {
    T2_WOOD: "Gỗ thô T2", T3_WOOD: "Gỗ thô T3", T4_WOOD: "Gỗ thô T4", T5_WOOD: "Gỗ thô T5", T6_WOOD: "Gỗ thô T6", T7_WOOD: "Gỗ thô T7", T8_WOOD: "Gỗ thô T8",
    T2_ORE: "Quặng sắt T2", T3_ORE: "Quặng sắt T3", T4_ORE: "Quặng sắt T4", T5_ORE: "Quặng titan T5", T6_ORE: "Quặng runite T6", T7_ORE: "Quặng thiên thạch T7", T8_ORE: "Quặng adamantium T8",
    T2_HIDE: "Da thô T2", T3_HIDE: "Da thô T3", T4_HIDE: "Da thô T4", T5_HIDE: "Da thô T5", T6_HIDE: "Da thô T6", T7_HIDE: "Da thô T7", T8_HIDE: "Da thô T8",
    T2_FIBER: "Bông thô T2", T3_FIBER: "Bông thô T3", T4_FIBER: "Bông thô T4", T5_FIBER: "Bông thô T5", T6_FIBER: "Bông thô T6", T7_FIBER: "Bông thô T7", T8_FIBER: "Bông thô T8",
    T2_ROCK: "Đá thô T2", T3_ROCK: "Đá thô T3", T4_ROCK: "Đá thô T4", T5_ROCK: "Đá thô T5", T6_ROCK: "Đá thô T6", T7_ROCK: "Đá thô T7", T8_ROCK: "Đá thô T8",
    T2_PLANKS: "Ván gỗ T2", T3_PLANKS: "Ván gỗ T3", T4_PLANKS: "Ván gỗ T4", T5_PLANKS: "Ván gỗ T5", T6_PLANKS: "Ván gỗ T6", T7_PLANKS: "Ván gỗ T7", T8_PLANKS: "Ván gỗ T8",
    T2_METALBAR: "Thanh kim loại T2", T3_METALBAR: "Thanh kim loại T3", T4_METALBAR: "Thanh sắt T4", T5_METALBAR: "Thanh thép T5", T6_METALBAR: "Thanh titan T6", T7_METALBAR: "Thanh thiên thạch T7", T8_METALBAR: "Thanh adamantium T8",
    T2_LEATHER: "Da thuộc T2", T3_LEATHER: "Da thuộc T3", T4_LEATHER: "Da thuộc T4", T5_LEATHER: "Da thuộc T5", T6_LEATHER: "Da thuộc T6", T7_LEATHER: "Da thuộc T7", T8_LEATHER: "Da thuộc T8",
    T2_CLOTH: "Vải T2", T3_CLOTH: "Vải T3", T4_CLOTH: "Vải T4", T5_CLOTH: "Vải T5", T6_CLOTH: "Vải T6", T7_CLOTH: "Vải T7", T8_CLOTH: "Vải T8",
    T2_STONEBLOCK: "Đá khối T2", T3_STONEBLOCK: "Đá khối T3", T4_STONEBLOCK: "Đá khối T4", T5_STONEBLOCK: "Đá khối T5", T6_STONEBLOCK: "Đá khối T6", T7_STONEBLOCK: "Đá khối T7", T8_STONEBLOCK: "Đá khối T8",
    T4_ARTEFACT_2H_DUALAXE_KEEPER: "Artifact Bear Paws T4",
    T5_ARTEFACT_2H_DUALAXE_KEEPER: "Artifact Bear Paws T5",
    T4_ARTEFACT_ARMOR_LEATHER_MORGANA: "Artifact Stalker Jacket T4",
    T4_SKILLBOOK_STANDARD: "Sách Kinh Nghiệm T4 (Tome)",
    T4_CAPE: "Áo choàng thường T4",
    T4_ARTEFACT_TOKEN_FAVOR_1: "Huy hiệu Phe T4 (Crest)",
    T1_FACTION_SWAMP_TOKEN_1: "Trái tim Thetford (Heart)",
    T1_FACTION_FOREST_TOKEN_1: "Trái tim Lymhurst (Heart)",
    T8_BREAD: "Bánh mì T8",
    T6_ALCOHOL: "Rượu T6",
  };

  root.AlbionCatalog = { CRAFT_ITEMS, TRADE_PRESETS, EXTRA_ITEM_NAMES };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = root.AlbionCatalog;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
