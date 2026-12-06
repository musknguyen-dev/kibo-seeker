# Seeker Pet: kế hoạch (tên tạm, codename "Kibo")

Hackathon: Long Tail, track Seeker Mobile Apps with CoinGecko Data (Superteam Earn).
Hôm nay: 05/12/2026. Hạn nhận API key miễn phí: 12/12, 23:59 UTC. Công bố giải: 22/12.
Hạn nộp bài: chưa thấy trên trang track, phải kiểm tra trên trang tổng của hackathon. Plan bên dưới giả định có khoảng 9 ngày.

## 0. Quyết định mới (05/12), ưu tiên hơn các mục bên dưới

- **Nhân vật:** model làm trong Blender, xuất GLB. Trong app render bằng three.js (`expo-gl` + `@react-three/fiber/native`) để xoay, chạm và tương tác được. Lông dùng shell texturing như bản thiết kế `design/`.
- **Mint miễn phí:** server trả phí devnet.
- **XP từ mỗi swap:** +20 XP mỗi lệnh, tối đa 10 lệnh mỗi ngày. Lệnh dưới $5 không tính. Mua bán qua lại cùng một cặp token trong 10 phút không tính.
- **Hoàn phí theo cấp:** Kibo thu phí 0,5% mỗi swap (phí platform qua Jupiter). Hoàn lại 25% ở cấp 5, 50% ở cấp 10, 75% ở cấp 15, 100% ở cấp 20. Trả bằng SOL vào ví theo tuần. Phí mạng Solana Kibo trả luôn.
- **Thiết kế giao diện v3:** `design/index.html`, gồm 11 màn (preview "kibo-design", cổng 4396). Kiểu game, liquid glass. Chỉ một hệ nút `.btn`: hành động thì nổi khối, thông tin thì là kính phẳng. Màn đầu là Connect wallet / Create a new wallet.
- **Thanh điều hướng kiểu ví:** Home · Explore (icon la bàn) · [Swap ở giữa] · History · Profile.
  - Explore gồm nhiều section xếp dọc: Market, Trending, New pools có Kibo kiểm tra an toàn, và chỗ cho các section sau (Tokenized stocks, Learn, Leaderboard).
  - Quests và Scan mở từ nút ở Home.
  - Closet nằm trong Profile.
  - Home: bấm thẻ Your wallet thì màn cuộn xuống phần Your tokens, gồm thanh phân bổ, danh sách token (logo, số lượng, giá trị, % 24h) và công tắc Hide small balances. Tổng ví tính từ giá thật.
  - Profile có đủ cài đặt kiểu ví:
    - Wallet: connected wallet, address book, permissions.
    - Security: app lock, auto-lock, xác nhận giao dịch, recovery phrase nằm trong ví.
    - Trading: slippage, priority fee, cảnh báo token rủi ro, network.
    - Preferences: currency, language, appearance, ẩn số dư nhỏ, notifications, sound.
    - Kibo, Support & about.
    - Nút Disconnect wallet.
  - Mọi chỗ có token dùng logo thật lấy từ trường `image` của CoinGecko `/coins/markets`. Trong app gọi qua Worker proxy.
- **Màu sắc:** tông sâu và trầm, không rực.
  - Tím #5844c8, vàng #e9a432, xanh #239c76, cam đỏ #d95f50.
  - Luồng ví (welcome, create wallet, connecting) dùng nền đêm tím sâu.
  - Huy hiệu số luôn nằm ở góc trên bên phải nút.
- **Ngôn ngữ:** app mặc định tiếng Anh. Chưa hỗ trợ tiếng Việt. Sau này thêm các ngôn ngữ phổ biến (es, pt, zh, ja, ko…). Mọi chữ hiển thị phải để trong file i18n ngay từ đầu.
- **Nhân vật (bản tham khảo `design/kibo3d.js`):**
  - Thân, mũ trùm và chân là một khối liền. Tay là khối riêng cắm vào vai, như khớp của thú bông thật.
  - Không có ăng-ten.
  - Bàn tay là găng tròn. Khi tay thõng, lòng bàn tay quay vào thân và hơi ra trước. Ngón cái nằm phía trước. Đệm hồng ở lòng bàn tay, 3 hạt đậu ở đầu ngón (phía dưới).
  - Bàn chân tròn nhô ra trước, mũi chân hướng thẳng ra trước, phía trên chỉ có lông. Đệm hồng và hạt đậu nằm dưới lòng bàn chân (thấy khi nhảy hoặc nhấc chân).
  - Mông tròn hai bên có rãnh nhẹ ở giữa. Không có đuôi.
  - Mặt là texture vẽ động với 8 biểu cảm (happy, joy, celebrate, love, wow, alert, sad, sleepy), mắt nhìn theo ngón tay.
  - Model Blender cần giữ đúng cách chia khối này.

## 1. Câu chuyện sản phẩm

> "NOMI là pet bạn chăm. Kibo là pet chăm lại ví của bạn."

Kibo là một sinh vật nhỏ sống trong điện thoại. Nó lớn lên khi người dùng đầu tư khôn ngoan, chứ không phải khi giao dịch nhiều.

- **Mood** đi theo lãi/lỗ của ví.
- **Dạng tiến hoá** đi theo danh mục ví.
- **XP** đến từ các nhiệm vụ dựa trên dữ liệu CoinGecko.
- **Cảnh báo về ví** (rug, cá voi bán) được báo qua chính con pet, trên widget và thông báo đẩy.

**Người dùng mục tiêu:** người mới chơi crypto trên Solana, hay mua meme coin theo trend. Họ cần một thứ vừa vui vừa giữ họ khỏi bị rug.

**Khác biệt với đối thủ:**
- NOMI (Grand Prize Monolith): pet được chăm qua các tương tác chung chung.
- Genopets: nuôi bằng đi bộ.
- Sleepagotchi: nuôi bằng giấc ngủ.
- Chưa thấy app nào lấy dữ liệu thị trường làm thức ăn cho pet.

## 2. Vòng lặp chính

1. **Nở trứng:** kết nối ví qua MWA, ký tin nhắn đăng nhập (Sign In With Solana), rồi mint Pet NFT (Metaplex Core, devnet).
2. **Nhà của pet:** mood lấy từ lãi/lỗ 24 giờ của ví. Hệ số "no/đói" giảm dần theo thời gian.
3. **Nhiệm vụ hôm nay** (3–4 nhiệm vụ) cộng XP và "Bites" (điểm thưởng).
4. **Đủ XP thì thăng cấp:** người dùng ký giao dịch, server đồng ký với vai trò update authority, và attributes của NFT đổi on-chain.
5. **Tiến hoá ở cấp 3 và cấp 6:** dạng mới được chọn theo danh mục ví tại thời điểm đó.
6. **Cửa hàng:** đổi Bites lấy phụ kiện (NFT) hoặc token thưởng devnet. Với chủ Seeker thì có thêm SKR (phần mở rộng).

## 3. Nhiệm vụ và XP (chống cày)

| Nhiệm vụ | Dữ liệu CoinGecko | XP | Giới hạn |
|---|---|---|---|
| Đoán nến: token X tăng hay giảm sau 1 giờ | OHLCV pool on-chain (Solana) | 20, đúng thì +30 | 3 lượt/ngày, server chấm điểm |
| Quét rủi ro một token (dán địa chỉ, quét QR, hoặc Share từ app khác) | Token info / security, top holders, top pools, recent trades | 15 | 5 lượt/ngày |
| Nhận cảnh báo "token này nguy hiểm" và không mua | Như trên | 25 | Tự động |
| Điểm danh và xem "thị trường hôm nay" của danh mục mình | Giá đơn giản, giá token on-chain | 10 | 1 lần/ngày |
| Chuỗi ngày (streak) | (không dùng) | x1.2 đến x2 | (không giới hạn) |
| (Phần mở rộng) Swap thật qua Jupiter | Giá, thanh khoản để cảnh báo trượt giá | 10 | Tính theo số **ngày** có swap, không tính khối lượng, tối đa 1 lần/ngày |

Mọi điểm đều do server (Worker) tính và ghi lại. App không tự cộng điểm.

## 4. Tiến hoá theo danh mục ví (điểm nhấn dùng dữ liệu)

Phân loại token trong ví theo category của CoinGecko và loại token:

- **Meme > 50%:** dạng "Blaze", màu lửa, nghịch ngợm.
- **Stablecoin + RWA/tokenized stocks > 50%:** dạng "Calm", màu xanh ngọc, điềm tĩnh.
- **SOL + DeFi chiếm phần lớn:** dạng "Flow", màu tím, nhanh nhẹn.
- **Cân bằng:** dạng "Prism", nhiều màu (hiếm).

Mỗi dạng có 3 cấp hình. Tổng cộng khoảng 12 hình pet và khoảng 6 mood. Phong cách: thú bông 3D lông mịn, mũ trùm lông chừa ô mặt, má hồng, lấy cảm hứng chất liệu từ ảnh tham khảo. Kibo có thêm tai tròn, chỏm sáng đổi màu theo mood và đuôi bông để không trùng với nhân vật Muse AI. Chi tiết ở SUMMARY.md. Tạo bằng gflow như quy trình đã dùng cho mascot của Cognit, nền trong. **Không dùng tắc kè** (mascot của CoinGecko).

## 5. Phần chỉ có trên điện thoại

- **Widget Android:** pet, mood và lãi/lỗ hôm nay. Dùng `react-native-android-widget`, cập nhật định kỳ.
- **Thông báo đẩy do pet nói:** "Kibo đói rồi", "Token X trong ví bị bán mạnh 20% trong 1 giờ", "Bạn đoán đúng nến!". Dùng Expo Notifications, Worker Cron và Expo Push API.
- **Share intent:** chia sẻ link hoặc địa chỉ token từ Telegram/X vào app để quét rủi ro ngay.
- **Camera:** quét QR địa chỉ token.
- **Rung phản hồi** khi chạm vào pet.

## 6. Kiến trúc

```
App Expo (template Solana Mobile, có sẵn MWA)
   │  HTTPS (header: chữ ký phiên SIWS)
   ▼
Cloudflare Worker "kibo-api"  ── D1 (users, pets, xp_log, quests, guesses, rewards)
   │   ├─ proxy CoinGecko (giữ API key trong secret, cache KV 30–60 giây)
   │   ├─ chấm nhiệm vụ / chống cày
   │   ├─ dựng giao dịch mint / level-up / redeem (server đồng ký với vai trò authority và trả phí devnet)
   │   └─ Cron: chấm nến, tính mood, gửi push
   ▼
Solana devnet (Metaplex Core: pet + phụ kiện; SPL token thưởng "BITE")
Solana mainnet: chỉ đọc số dư ví để tính danh mục và lãi/lỗ
```

- Ví thật kết nối bằng MWA thì vừa đọc danh mục mainnet, vừa ký giao dịch devnet.
- **Chế độ demo cho ban giám khảo** (Fake Wallet không có tiền và không có lịch sử): nút "Thử với ví mẫu" nạp một địa chỉ mainnet công khai, để widget và tiến hoá có dữ liệu thật. Server trả phí giao dịch devnet nên Fake Wallet vẫn mint và ký được.
- Gắn nhãn ghi nguồn CoinGecko ở mọi màn có dữ liệu.
- Hạ tầng: Worker dùng tài khoản Cloudflare nào thì hỏi lại trước khi deploy.

## 7. Các màn hình

1. Onboarding gồm 3 bước: kết nối ví, ký đăng nhập, nở trứng (animation).
2. Nhà: pet lớn ở giữa, thanh XP, mood, lãi/lỗ hôm nay, hàng token gây ra biến động.
3. Nhiệm vụ: danh sách nhiệm vụ trong ngày, màn đoán nến, màn quét rủi ro.
4. Thẻ rủi ro: các chỉ số viết bằng lời dễ hiểu, cộng phản ứng của pet.
5. Thăng cấp / tiến hoá: cảnh "wow", ký giao dịch, link Solana Explorer.
6. Cửa hàng và tủ đồ: phụ kiện, đổi Bites.
7. Cài đặt: ngưỡng cảnh báo, ví mẫu, giới thiệu và ghi nguồn.

## 8. Lịch 9 ngày

| Ngày | Việc |
|---|---|
| D1 (05/12) | (Đã có API key CoinGecko.) Chạy `npx solana-mobile@latest create` (template Expo). Kết nối và ký bằng Fake Wallet trên emulator. Tạo Worker và D1 trống. |
| D2 | Worker proxy CoinGecko: giá, thông tin token, holders, pools, OHLCV, new pools. SIWS và phiên đăng nhập. Đọc danh mục ví mainnet. |
| D3 | Màn Nhà: tính mood và lãi/lỗ, phân loại danh mục. Vẽ hình pet đợt 1 (1 dạng, 3 cấp, các mood). |
| D4 | Nhiệm vụ: đoán nến (Cron chấm điểm), quét rủi ro và thẻ rủi ro, điểm danh. Bảng XP và chống cày. |
| D5 | On-chain: mint Pet NFT, level-up (server đồng ký), token BITE, đổi phụ kiện. |
| D6 | Tiến hoá theo danh mục và hình cho các dạng còn lại. Share intent và quét QR. |
| D7 | Widget Android, thông báo đẩy, chế độ ví mẫu. |
| D8 | Hoàn thiện giao diện, ghi nguồn CoinGecko, sửa lỗi. Build APK release trên máy (Gradle), không dùng EAS nếu chưa được đồng ý. Thử cài sạch cùng Fake Wallet. |
| D9 | README (cách cài, .env.example, "How CoinGecko API is used", "How Solana Mobile is used", ảnh/GIF). Quay video 3 phút. Đăng tiến độ trên X. Nộp bài. |

Nếu dư thời gian: swap qua Jupiter (mainnet), quyền lợi cho chủ Seeker Genesis Token (trứng hiếm), thưởng SKR, cảnh báo cá voi qua WebSocket, chuẩn bị gửi lên dApp Store.

## 9. Kịch bản video 3 phút

1. (0:00–0:20) Nêu vấn đề: người mới mua meme coin theo trend và bị rug. Giới thiệu Kibo.
2. (0:20–0:50) Kết nối ví bằng MWA, ký đăng nhập, nở trứng, mint NFT.
3. (0:50–1:40) Nhiệm vụ: quét một token qua Share từ Telegram, ra thẻ rủi ro đỏ, pet hoảng, được cộng XP vì không mua. Sau đó đoán nến.
4. (1:40–2:20) Đủ XP thì thăng cấp và tiến hoá thành dạng Blaze, vì ví nhiều meme. Mở Explorer cho thấy attributes của NFT đã đổi.
5. (2:20–2:45) Đổi phụ kiện. Ra màn hình chính: widget pet, rồi một thông báo đẩy về token đang bị bán tháo.
6. (2:45–3:00) Tóm tắt kiến trúc và cách dùng dữ liệu CoinGecko.

## 10. Rủi ro và cách xử lý

- **Hạn nộp sát:** chốt phạm vi tối thiểu (D1–D5 cộng widget) trước. Mọi thứ khác là phần mở rộng.
- **Ban giám khảo không có SOL:** server trả phí devnet. Đã có chế độ ví mẫu.
- **Lộ API key:** key chỉ nằm trong secret của Worker, `.env` để trong `.gitignore`, kiểm tra APK trước khi nộp.
- **Bị coi là cờ bạc:** không cho đặt cược tiền, gọi điểm là loyalty points, không thưởng theo khối lượng giao dịch.
- **Giới hạn gọi API:** cache ở Worker, gom nhiều token vào một request, Cron chạy theo lô.
- **Giống NOMI:** câu chuyện và video luôn nhấn vào "dữ liệu thị trường nuôi pet" và "pet giữ ví an toàn".
