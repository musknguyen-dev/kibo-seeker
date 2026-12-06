# Kibo: tóm tắt dự án

**Một câu:** Kibo là một bé thú bông 3D sống trong điện thoại Solana. Bé lớn lên khi bạn đầu tư khôn ngoan, và canh chừng ví cho bạn bằng dữ liệu thị trường của CoinGecko.

**Pitch:** "NOMI là pet bạn chăm. Kibo là pet chăm lại ví của bạn."

**Cuộc thi:** Long Tail, track Seeker Mobile Apps with CoinGecko Data (Superteam Earn). Hạng 1: $3,000 USDC + 3 máy Seeker + gói Analyst. Công bố kết quả 22/12/2026.

**Tình trạng:** đã có API key CoinGecko. Chưa có code.

---

## Vấn đề và người dùng

- **Người dùng:** người mới chơi crypto trên Solana, hay mua meme coin theo trend.
- **Vấn đề:** họ dễ bị rug, không đọc được dữ liệu on-chain, và mở ví xem chỉ thấy toàn con số khô khan.
- **Kibo biến dữ liệu khó hiểu thành cảm xúc của một con pet:**
  - ví lời thì bé vui;
  - token nguy hiểm thì bé hoảng;
  - lâu không ghé thăm thì bé đói.

## Tính năng chính

1. **Nở trứng:** kết nối ví qua Mobile Wallet Adapter, rồi mint Kibo thành NFT trên Solana.
2. **Mood theo ví:** biểu cảm của bé đi theo lãi/lỗ 24 giờ của ví.
3. **Nhiệm vụ hằng ngày lấy XP**, tất cả dùng dữ liệu CoinGecko:
   - đoán nến 1 giờ (OHLCV);
   - quét rủi ro token (security, holders, pools, trades);
   - nhận cảnh báo và không mua token nguy hiểm;
   - điểm danh xem thị trường.
4. **Thăng cấp on-chain:** đủ XP thì ký giao dịch để cập nhật level của NFT.
5. **Tiến hoá theo danh mục ví:** bé đổi màu lông và đặc điểm tùy ví bạn nghiêng về meme, stablecoin/RWA, SOL/DeFi, hay cân bằng.
6. **Cửa hàng:** đổi điểm Bites lấy phụ kiện NFT (mũ, khăn, kính…) hoặc token thưởng.
7. **Phần chỉ có trên điện thoại:**
   - widget màn hình chính;
   - thông báo đẩy do Kibo "nói";
   - Share từ Telegram/X vào app để quét token;
   - quét QR;
   - rung khi chạm vào bé.

**Nguyên tắc:** thưởng thói quen tốt, không thưởng khối lượng giao dịch. Không cho cược tiền thật. Server chấm mọi điểm số.

## Nhân vật Kibo

**Chất liệu, lấy cảm hứng từ ảnh tham khảo:**
- Thú bông 3D lông ngắn mịn, màu kem ấm.
- Thân tròn như hạt đậu, tay chân ngắn mập.
- Lông trùm kín đầu như mũ trùm, chừa một "ô mặt" nhẵn màu da.
- Mắt đen bóng hạt nhỏ, má hồng, miệng cười chỉ mảnh.
- Ánh sáng studio mềm, nền trong suốt.

**Đặc điểm riêng để Kibo không phải bản sao nhân vật Muse AI:**
- **Hai tai tròn nhỏ** nhô trên mũ trùm.
- **Một chỏm "tia sáng"** trên đỉnh đầu, đổi màu theo mood:
  - xanh bạc hà khi ví lời;
  - hồng đào khi ví lỗ;
  - vàng nhấp nháy khi có cảnh báo.
- **Đuôi tròn nhỏ** như cục bông.

**Tiến hoá: đổi màu lông và hình chỏm**

| Dạng | Ví nghiêng về | Lông | Chỏm |
|---|---|---|---|
| Kibo con (cấp 1–2) | (chưa tiến hoá) | Kem | Mầm nhỏ |
| Blaze | Meme | Cam đào | Ngọn lửa mềm |
| Calm | Stablecoin + RWA | Xanh ngọc nhạt | Giọt nước |
| Flow | SOL + DeFi | Tím oải hương | Gợn sóng |
| Prism (hiếm) | Cân bằng | Kem ánh cầu vồng | Ngôi sao |

**Bộ hình cần làm:**
- Mỗi dạng 3 cấp: nhỏ, vừa, lớn kèm phụ kiện.
- Khoảng 8 biểu cảm hoặc tư thế: vui, rất vui (nhảy), buồn, hoảng, đói, ngủ, ăn mừng lên cấp, vẫy chào.
- Phụ kiện vẽ thành lớp riêng để ghép lên người bé.

**Chuyển động sống động:**
- Ảnh 3D render sẵn, kèm animation trong app bằng Reanimated: thở (co giãn nhẹ), nhún khi chạm, chớp mắt, nghiêng người theo cảm biến nghiêng của máy, chỏm sáng nhấp nháy.
- Cách này nhẹ và mượt trên Android, tránh việc render lông 3D thật trong app (rất nặng và tốn thời gian làm).

## Công nghệ

- **App:** Expo / React Native, khởi tạo từ template của Solana Mobile (có sẵn MWA). Build APK release ngay trên máy.
- **Backend:** Cloudflare Worker + D1, gồm:
  - proxy CoinGecko (key nằm trong secret, không đóng vào APK);
  - chấm XP và chống cày;
  - dựng giao dịch on-chain và trả phí devnet thay người dùng;
  - Cron chấm nến và gửi thông báo đẩy.
- **Solana:**
  - devnet: pet và phụ kiện là NFT Metaplex Core, cộng token thưởng BITE;
  - mainnet: chỉ đọc số dư ví để tính danh mục và lãi/lỗ.
- **Demo cho ban giám khảo:** Fake Wallet vẫn mint và ký được, vì server trả phí. Nút "Thử với ví mẫu" cho dữ liệu thị trường thật.

## Sản phẩm nộp

Repo GitHub công khai, APK (GitHub Release), video 3 phút, README có mục "How CoinGecko API is used" và "How Solana Mobile is used", ảnh chụp màn hình. Gắn nhãn ghi nguồn CoinGecko ở mọi màn có dữ liệu.

## Lộ trình (9 ngày)

1. Khung app, kết nối ví, Worker.
2. Proxy CoinGecko, đăng nhập bằng ví, đọc danh mục ví.
3. Màn Nhà, mood, hình Kibo đợt 1.
4. Nhiệm vụ và XP.
5. Mint, thăng cấp, đổi quà on-chain.
6. Tiến hoá, Share, quét QR, hình các dạng còn lại.
7. Widget, thông báo đẩy, ví mẫu.
8. Hoàn thiện, build APK, cài thử sạch.
9. README, video, nộp bài.

Chi tiết ở [PLAN.md](PLAN.md).
