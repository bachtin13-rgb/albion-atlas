# Albion Atlas Vietnam

Bộ máy tính kinh tế **Albion Online** tiếng Việt — web tĩnh thuần chạy miễn phí trọn đời trên GitHub Pages, lấy giá **Orderbook trực tiếp** từ [Albion Online Data Project (AODP)](https://www.albion-online-data.com/).

## 8 Tính năng hợp nhất
1. **🌾 Sổ Ruộng (73 hoạt động)**: Công thức RRR xẻ thịt chuẩn `RRR = 1 - 1/(1 + PB)`, bộ lọc theo nhóm, fallback giá giống thông minh (thành đang chọn → trung vị thành Royal → giá NPC), công tắc thức ăn `Mua chợ / Tự trồng`, so sánh 7 thành.
2. **⚒️ Tinh luyện (Refining)**: RRR chính xác (15,25% / 36,71% / 43,50% / 53,92%), tỷ lệ T2–T8 & `.0–.4`, phí dinh dưỡng trạm `2^(tier+enchant) × 0,1125 × fee/100`.
3. **🛡️ Craft có lãi**: Khóa quy tắc **Artifact / Heart / Crest không hoàn RRR (0%)**, hỗ trợ thuế Royal & Black Market (Caerleon).
4. **👷 Sổ thợ (Labourer)**: Quy đổi Hạnh phúc → Yield % (trần 150%), Fame lấp sổ, định giá tài nguyên trả về trực tiếp từ chợ.
5. **✨ Biến đổi (Transmute)**: Bảng phí bạc chính thức, tìm lộ trình rẻ nhất giữa mọi bậc `T4.0 → T8.4`.
6. **🏝️ ROI Đảo**: Vốn nâng cấp đảo Cấp 1–6, ngày hoàn vốn, lãi tháng/năm, đồng bộ 1 chạm từ Sổ Ruộng & Sổ Thợ.
7. **🚚 Tuyến buôn (Arbitrage)**: Quét chênh lệch giá liên thành, **lọc giá cũ (> 6h / > 24h)** tránh giá ảo, gắn nhãn `Royal (An toàn)` vs `Red Zone (Caerleon)`.
8. **📦 Thư viện giá**: Tra cứu nhanh tiếng Việt/Anh, bảng giá 7 thành kèm thời gian cập nhật.

## Kiểm thử tự động
```bash
node test/verify.mjs
```
