# Kibo: kế hoạch xây dựng app hoàn chỉnh

Ngày lập: 05/12/2026. Thông tin kỹ thuật đã đối chiếu với tài liệu chính thức cùng ngày (Solana Mobile, Jupiter, Metaplex, CoinGecko, Expo, react-native-android-widget).
Thiết kế tham chiếu: `design/index.html` (15 màn) và `design/kibo3d.js` (nhân vật). Quyết định sản phẩm: `PLAN.md` mục 0.

---

## 1. Nguyên tắc không được phá

1. **Không giữ khoá (non-custodial).** App không bao giờ tạo, lưu hay nhìn thấy private key hoặc cụm từ khôi phục.
   - Mọi chữ ký đều đi qua Mobile Wallet Adapter (MWA) hoặc Seeker Connect.
   - "Create a new wallet" chỉ dẫn người dùng sang ví thật (Seed Vault, Phantom, Solflare).
2. **Không tự viết phần lõi của ví.** Chỉ dùng thư viện chính thức đã được kiểm chứng:
   - `@solana/kit`
   - `@wallet-ui/react-native-kit` và `@solana-mobile/*`
   - `@solana-program/token`, `@solana-program/token-2022`, `@solana-program/system`
   - `@solana/wallet-standard-util`
   - Jupiter Swap API V2
   - `@metaplex-foundation/mpl-core`
   - `@solana-mobile/skr-genesis-token`
3. **Không có key nào nằm trong APK.** Key của CoinGecko, Jupiter, RPC và secret phiên đăng nhập đều nằm trong secret của Cloudflare Worker. App chỉ gọi Worker.
4. **Xem trước, giả lập, rồi mới ký.** Mọi giao dịch đều qua ba bước theo đúng thứ tự:
   - Giả lập (simulate) trên RPC.
   - Hiện thay đổi số dư bằng lời dễ hiểu.
   - Người dùng ký trong ví.
5. **Server là nơi quyết định điểm, XP, cấp và tiền hoàn.** App chỉ hiển thị. Mọi giao dịch được tính XP hay hoàn phí phải được server kiểm tra trên chain.
6. **Dữ liệu CoinGecko luôn ghi nguồn** ở mọi chỗ hiển thị.
7. **Chữ hiển thị nằm trong file i18n.** Bản đầu chỉ có tiếng Anh, sau thêm ngôn ngữ khác mà không phải sửa giao diện.

---

## 2. Kiến trúc tổng thể

```
┌──────────────── Android app (Expo SDK 54+, dev build, React 19) ────────────────┐
│ expo-router screens · Zustand state · TanStack Query cache · i18next            │
│ Wallet: @wallet-ui/react-native-kit (MWA) + @solana-mobile/seeker-connect-rn    │
│ Solana: @solana/kit + @solana-program/{system,token,token-2022}                 │
│ Kibo 3D: @react-three/fiber/native v9 + expo-gl (fallback: ảnh render sẵn)      │
│ Native: expo-secure-store, expo-local-authentication, expo-notifications,       │
│         react-native-android-widget, expo-camera (QR), expo-clipboard           │
└───────────────┬─────────────────────────────────────────────────────────────────┘
                │ HTTPS + Bearer session (JWT ngắn hạn sau khi Sign In With Solana)
┌───────────────▼──────────── Cloudflare Worker "kibo-api" (Hono, TypeScript) ────┐
│ /auth  : tạo nonce SIWS, verifySignIn, cấp phiên, kiểm tra Seeker Genesis Token │
│ /cg    : proxy CoinGecko Pro (x-cg-pro-api-key), cache KV 30–60 giây            │
│ /rpc   : proxy RPC Solana (danh sách method được phép), mainnet + devnet        │
│ /swap  : proxy Jupiter /swap/v2/order + /execute (x-api-key, referral fee)      │
│ /kibo  : mint NFT, cập nhật attributes (update authority), phụ kiện, tiến hoá   │
│ /quests: nhiệm vụ, đoán nến, chấm XP, chống cày                                 │
│ /rebate: tính tiền hoàn từ swap đã xác minh, hàng đợi trả hằng tuần             │
│ /alerts: cảnh báo giá, Expo Push                                                │
│ Cron   : chấm nến, quét cảnh báo, tính mood, chốt hoàn phí                      │
│ D1 (SQL) · KV (cache, nonce) · Secrets                                          │
└───────────────┬─────────────────────────────────────────────────────────────────┘
                ▼
   Solana mainnet: số dư, lịch sử, swap qua Jupiter, phí referral, tiền hoàn
   Solana devnet:  Kibo NFT (Metaplex Core), phụ kiện
```

**Vì sao chia mainnet và devnet:**
- Jupiter chỉ chạy trên mainnet, nên phần ví (số dư, swap, gửi tiền) phải là thật.
- Phần game (NFT Kibo, phụ kiện) chạy trên devnet để server trả phí, không tốn tiền thật, và ban giám khảo dùng Fake Wallet vẫn trải nghiệm được.
- Màn Settings có mục Network để hiển thị rõ điều này.

---

## 3. Đầy đủ tính năng của một ví

### 3.1 Kết nối và phiên đăng nhập
- **Màn Welcome:**
  - Trên Seeker: nút "Connect with Seeker" của Seeker Connect.
  - Máy khác: nút Connect wallet mở danh sách ví của MWA.
  - Nút "Create a new wallet": bảng chọn ví, mở dApp Store hoặc Play qua deep link chính thức.
- **Sign In With Solana (SIWS):**
  1. Worker tạo payload gồm domain, nonce dùng một lần và hạn 10 phút.
  2. Ví ký qua `signIn`.
  3. Worker kiểm tra bằng `verifySignIn`, rồi so domain và nonce.
  4. Worker cấp JWT 24 giờ, lưu trong `expo-secure-store`.
- **Khôi phục phiên:** dùng `restore()` của Seeker Connect hoặc auth token của MWA. Bấm "Disconnect" thì gọi `deauthorize` và xoá phiên.
- **Seeker Genesis Token:** sau khi SIWS, server chạy `getSeekerGenesisTokens`. Quyền lợi (trứng hiếm, SKR) được tính theo **mint của SGT**, không theo ví, để một SGT không nhận hai lần.
- `Platform.constants.Model === 'Seeker'` chỉ dùng để đổi giao diện, không dùng để cấp quyền lợi.

### 3.2 Số dư và danh mục (Home, Your tokens)
- **Đọc số dư** qua proxy RPC:
  - `getBalance` cho SOL.
  - `getTokenAccountsByOwner` cho **cả** Token Program lẫn Token-2022.
  - Gộp theo mint, bỏ tài khoản số dư 0.
- **Giá:** gọi CoinGecko `/onchain/simple/networks/solana/token_price/{mints}`, tối đa 100 mint mỗi lần, có % 24h.
- **Logo và tên:** lấy từ CoinGecko token info (`image`). Token không có dữ liệu thì hiện chữ cái đầu và nhãn "Unverified".
- **Tổng ví, % thay đổi, thanh phân bổ, "Hide small balances"** (ngưỡng mặc định $1).
- **Kéo để làm mới.** Cache bằng TanStack Query 30 giây. Có trạng thái loading, rỗng và lỗi.
- **Token spam:** token không xác minh và giá trị gần 0 bị gom vào mục "Hidden", không tính vào tổng.

### 3.3 Chi tiết token
- Biểu đồ OHLCV lấy từ pool thanh khoản lớn nhất (1H / 1D / 1W / 1M) và các chỉ số market cap, volume, thanh khoản.
- **Thẻ an toàn:** `gt_score`, mint authority, freeze authority, honeypot, phân bố holder, top holders.
- Nút Swap, Send, Receive, Set alert.

### 3.4 Nhận (Receive)
- Mã QR địa chỉ (`react-native-qrcode-svg`), nút copy, nút share.
- Cảnh báo "Only send Solana network assets".

### 3.5 Gửi (Send)
1. **Chọn token và số tiền.** Có nút Max, và nút này tự trừ phần SOL để trả phí và rent.
2. **Nhập người nhận.** Dán, quét QR, hoặc chọn từ Address book. Kiểm tra bằng `isAddress`, rồi cảnh báo khi:
   - đây là địa chỉ lần đầu gửi tới;
   - địa chỉ là PDA, không nằm trên đường cong;
   - địa chỉ trùng với ví của chính mình;
   - địa chỉ **giống đầu và đuôi** một địa chỉ trong sổ (chống address poisoning).
3. **Dựng giao dịch:**
   - SOL dùng `transferSol`.
   - SPL dùng `transferChecked`, theo đúng chương trình (Token hoặc Token-2022) và đúng decimals của mint.
   - Tạo ATA cho người nhận bằng lệnh idempotent nếu chưa có, và ghi rõ phí rent.
   - Thêm compute budget và priority fee (Auto, hoặc theo Settings).
4. **Giả lập, rồi hiện màn xác nhận:** địa chỉ đầy đủ, số tiền, phí mạng, thay đổi số dư.
5. **Ký và gửi** qua MWA (`sendTransactions`). Theo dõi trạng thái confirmed/finalized, có link Solscan, rồi lưu vào History.

### 3.6 Swap (Jupiter Swap API V2)
1. App gửi `inputMint`, `outputMint`, `amount` cho Worker.
2. Worker gọi `GET /swap/v2/order`, kèm `taker` là ví người dùng, `referralAccount` của Kibo và `referralFee=50` (0,5%).
3. **App kiểm tra giao dịch nhận về trước khi đưa ví ký:**
   - fee payer phải là ví người dùng;
   - giả lập không lỗi;
   - số dư thay đổi đúng hướng (input giảm, output tăng) và đúng biên độ của quote;
   - không có SOL rời ví ngoài số tiền swap cộng phí.
   - Sai bất kỳ điểm nào thì chặn.
4. **Màn xác nhận:** tỷ giá, price impact (vàng khi trên 1%, chặn khi trên 10%), slippage, phí Kibo, tiền được hoàn theo cấp, XP nhận được, thẻ an toàn của token đích.
5. Ví ký (`signTransactions`). Worker gọi `POST /swap/v2/execute` để Jupiter đưa lên chain. App theo dõi trạng thái.
6. Worker xác minh chữ ký giao dịch trên chain (người ký đúng ví, phí referral đã vào tài khoản Kibo), rồi mới cộng XP và ghi vào sổ hoàn phí.

**Lưu ý phí:**
- Khi có referral, Jupiter giữ 20% phí referral. Kibo thực nhận 0,4% mỗi lệnh.
- Tiền hoàn tính trên **phần Kibo thực nhận**, nên "hoàn 100%" ở cấp 20 không bao giờ khiến Kibo lỗ.
- Cần tạo referral token account cho SOL và USDC. Thiếu thì swap vẫn chạy nhưng không thu được phí.

### 3.7 Lịch sử (History)
- Đọc `getSignaturesForAddress` và `getTransaction` qua proxy, rồi phân loại: swap, gửi, nhận, phí hoàn, phần thưởng Kibo.
- Nếu có Helius thì dùng Enhanced Transactions API để phân tích nhanh và chính xác hơn.
- Gộp theo ngày, có bộ lọc All / Swaps / Transfers / Rewards, có ô tóm tắt tháng. Bấm vào một dòng để xem chi tiết và mở Solscan.

### 3.8 Explore
- **Market:** danh sách token Solana, có See all và Watchlist (lưu trên server theo ví).
- **Trending:** `/onchain/networks/solana/trending_pools`.
- **New pools · checked by Kibo:** `/new_pools` kết hợp token info để gắn nhãn Safe, Caution hoặc Risky.
- **Tìm kiếm:** theo tên, ký hiệu hoặc dán địa chỉ mint.
- Các section sau (Tokenized stocks, Learn, Leaderboard) cắm vào cùng khung.

### 3.9 Quét token (Scan)
- Đầu vào: dán địa chỉ, quét QR (`expo-camera`), hoặc **Share từ app khác** (Android share intent, lọc ra địa chỉ mint hợp lệ).
- Kết quả: thẻ rủi ro viết bằng lời dễ hiểu. Chọn "Skip this token" thì được XP.

### 3.10 Cảnh báo và thông báo
- Cảnh báo giá theo ngưỡng % hoặc giá, cảnh báo token trong ví bị bán mạnh, Kibo đói, nhiệm vụ mới.
- Gửi qua Expo Push (FCM). Bấm vào thông báo thì mở đúng màn qua deep link.

### 3.11 Profile và Settings
Đúng như thiết kế. Mỗi mục đều có chức năng thật:

| Nhóm | Mục |
|---|---|
| Wallet | Ví đang kết nối, Address book (thêm, sửa, xoá, đặt nhãn), Wallet permissions |
| Security | App lock bằng vân tay hoặc PIN thiết bị (`expo-local-authentication`), Auto-lock khi về nền sau X phút, Confirm every transaction, Recovery phrase (dẫn sang ví) |
| Trading | Slippage mặc định, Priority fee, cảnh báo token rủi ro, Network |
| Preferences | Currency, Language, Appearance, ẩn số dư nhỏ, thông báo, âm thanh và rung |
| Kibo | Tiến hoá, đổi tên, lịch trả tiền hoàn |
| Support | Help, báo lỗi, Terms và Privacy, ghi nguồn CoinGecko, số phiên bản |

Cuối màn là nút Disconnect, có hộp xác nhận.

### 3.12 Widget màn hình chính
- Dùng `react-native-android-widget` qua Expo config plugin.
- Hiển thị Kibo (ảnh theo mood), tổng ví và % hôm nay.
- Cập nhật mỗi 30 phút (mức tối thiểu của Android) và mỗi khi mở app.

---

## 4. Phần game Kibo

| Thành phần | Cách làm |
|---|---|
| Nhân vật 3D | R3F v9 native và expo-gl. Dùng lại shader lông và mặt vẽ động từ `design/kibo3d.js`. Hình khối được "nướng" thành GLB bằng GLTFExporter ngay từ bản thiết kế, để app không phải tính lúc chạy. Khi có model Blender thì thay file GLB. |
| Hiệu năng | Đo FPS lúc khởi động để chọn số lớp lông (40 / 24 / 12). Máy không có WebGL2 thì dùng ảnh render sẵn và animation 2D. Phải test trên máy thật. |
| Nở trứng (mint miễn phí) | Worker dựng `createV1` của mpl-core trên devnet: chủ sở hữu là ví người dùng, server làm payer và update authority. Chỉ chạy khi có phiên SIWS hợp lệ. Mỗi ví một con, giới hạn tốc độ. |
| Thăng cấp, tiến hoá | Server cập nhật plugin Attributes (gửi lại cả danh sách attribute). App hiện link explorer để chứng minh đã ghi on-chain. |
| XP | Mỗi lệnh swap đã xác minh được +20, tối đa 10 lệnh/ngày, lệnh dưới $5 không tính, mua bán qua lại cùng cặp trong 10 phút không tính. Nhiệm vụ: đoán nến (Cron chấm bằng OHLCV), quét token, điểm danh, chuỗi ngày. |
| Hoàn phí theo cấp | Cấp 5 hoàn 25%, cấp 10 50%, cấp 15 75%, cấp 20 100%, tính trên phần phí Kibo thực nhận. Chốt hằng tuần, trả bằng SOL từ ví quỹ. Có giới hạn mỗi ví và tổng mỗi tuần. Đợt chi đầu tiên phải được bạn duyệt. |
| Mood | Tính từ lãi/lỗ ví 24 giờ và độ "no" (lần ghé gần nhất), ra 8 biểu cảm như thiết kế. |
| Cửa hàng, tủ đồ | Bites (điểm off-chain trong D1) đổi lấy phụ kiện. Phụ kiện là NFT devnet do server mint cho người dùng. |

---

## 5. Bảo mật: danh sách kiểm tra bắt buộc

**Ví và giao dịch**
- [ ] Không có API nào nhận hay trả private key hoặc cụm từ khôi phục. Đã grep toàn repo.
- [ ] Mọi giao dịch đều giả lập trước khi ký. Giả lập lỗi thì không cho ký.
- [ ] Giao dịch Jupiter: fee payer là người dùng, thay đổi số dư khớp quote, có giới hạn price impact và slippage (tối đa 5%).
- [ ] Gửi tiền: kiểm tra địa chỉ, cảnh báo địa chỉ mới, PDA và địa chỉ gần giống trong sổ, hiện địa chỉ đầy đủ trước khi ký.
- [ ] Token-2022: dùng `transferChecked` với đúng decimals. Cảnh báo khi mint có transfer fee hoặc transfer hook.

**Phiên đăng nhập và server**
- [ ] SIWS: nonce dùng một lần (xoá khỏi KV sau khi dùng), hạn 10 phút, kiểm tra domain. JWT ký HS256, secret trong Worker, hạn 24 giờ.
- [ ] Worker: mọi route cần phiên trừ `/auth`. Giới hạn tốc độ theo ví và IP. Kiểm tra mọi đầu vào bằng Zod. Proxy RPC chỉ cho các method đọc nằm trong danh sách được phép.
- [ ] Ví quỹ của server: tách riêng ví devnet (trả phí mint) và ví mainnet (trả tiền hoàn). Ví mainnet chỉ giữ số dư nhỏ, có giới hạn mỗi lần và mỗi tuần, ghi nhật ký mọi lần chi.
- [ ] Không key nào nằm trong repo hay APK. Có `.env.example`, có `.gitignore`. Trước khi nộp, giải nén APK và quét chuỗi `x-cg`, `api.jup`, `helius`.

**Trên máy người dùng**
- [ ] App lock và auto-lock. Màn hình bị che khi app nằm trong danh sách đa nhiệm (FLAG_SECURE ở màn xác nhận giao dịch).
- [ ] Deep link và share intent: chỉ nhận địa chỉ hợp lệ, không bao giờ tự động thực hiện hành động.
- [ ] Không gửi địa chỉ ví hay số dư cho dịch vụ phân tích bên thứ ba.

**Mã nguồn**
- [ ] Ghim phiên bản dependency, chạy `npm audit`, không dùng package lạ ngoài danh sách ở mục 1.

---

## 6. Cấu trúc repo

```
seeker-pet/
├─ app/                      # Expo, khởi tạo từ template expo-kit-minimal
│  ├─ src/app/               # expo-router: (onboarding) (tabs)/home|explore|history|profile, swap, send, receive, token/[mint], quests, scan
│  ├─ src/features/          # wallet, portfolio, swap, send, history, explore, kibo, quests, alerts, settings
│  ├─ src/lib/               # solana (kit helpers, tx builders, simulate), api (Worker client), format, security
│  ├─ src/kibo3d/            # R3F scene, fur shader, face canvas, GLB
│  ├─ src/i18n/en.json
│  └─ widgets/
├─ worker/                   # Hono + D1 + KV + Cron
│  ├─ src/routes/            # auth, cg, rpc, swap, kibo, quests, rebate, alerts
│  ├─ migrations/            # D1 schema
│  └─ test/
├─ design/                   # prototype hiện tại (giữ làm tham chiếu)
├─ docs/                     # security.md, demo-script.md
└─ README.md                 # cài đặt, .env.example, How CoinGecko API is used, How Solana Mobile is used
```

**Bảng D1 chính:**
- `users` (wallet, sgt_mint, created_at)
- `sessions_nonce` (lưu trong KV)
- `pets` (asset, level, xp, form, mood, fed_at)
- `xp_events` (unique theo nguồn và tx signature)
- `swaps` (signature, wallet, in/out, usd, fee_received, verified)
- `rebates` (week, wallet, amount, status, payout_sig)
- `quests`, `guesses`, `bites_ledger`, `items`, `watchlist`, `address_book`, `alerts`, `push_tokens`

---

## 7. Lộ trình

Mỗi giai đoạn kết thúc bằng một bản chạy được trên máy Android thật. Build bằng `npx expo run:android` hoặc Gradle trên máy. Không dùng EAS nếu bạn chưa yêu cầu.

| # | Giai đoạn | Kết quả |
|---|---|---|
| 1 | **Nền móng** | Khởi tạo bằng `npx solana-mobile@latest create app --template expo-kit-minimal`. Có dev build, i18n, theme, hệ nút `.btn`, thanh tab 5 mục. Worker có Hono, D1, KV và CI test. Kết nối và ký được bằng Fake Wallet và Seed Vault. |
| 2 | **Đăng nhập và Seeker** | SIWS đầy đủ, phiên trong SecureStore, kiểm tra SGT, app lock và auto-lock, Disconnect. |
| 3 | **Phần lõi của ví** | Số dư (Token và Token-2022), giá, Home có Your tokens, chi tiết token, Receive, Send kèm mọi kiểm tra, History. |
| 4 | **Swap** | Proxy Jupiter, referral account, kiểm tra giao dịch, màn xác nhận, execute, xác minh trên chain, ghi XP và sổ hoàn phí. |
| 5 | **Explore và Scan** | Market, Trending, New pools, tìm kiếm, Watchlist, Scan bằng địa chỉ, QR và share intent. |
| 6 | **Kibo 3D và game** | Cảnh R3F, lông, mặt biểu cảm, nở trứng (mint devnet), XP, nhiệm vụ, đoán nến, thăng cấp, tiến hoá, tủ đồ, Bites. |
| 7 | **Hoàn phí, thông báo, widget** | Chốt hoàn phí hằng tuần (chạy thử trên devnet trước), Expo Push, cảnh báo giá, widget. |
| 8 | **Hoàn thiện và bảo mật** | Đi hết danh sách mục 5, trạng thái rỗng, lỗi và mất mạng, đo hiệu năng 3D, kiểm thử trên Seeker hoặc máy Android thật. |
| 9 | **Nộp bài** | APK release (GitHub Release), README, video demo 3 phút, ảnh chụp màn hình, đăng tiến độ trên X. |

---

## 8. Kiểm thử

- **Unit (vitest):** công thức XP, chống cày, tiền hoàn, định dạng số, dựng giao dịch Send (SOL, SPL, Token-2022, có hoặc không có ATA), kiểm tra giao dịch Jupiter.
- **Worker:** test route bằng Miniflare: SIWS đúng, sai, hết hạn, dùng lại nonce, giới hạn tốc độ, quyền truy cập.
- **Devnet end-to-end:** mint Kibo, thăng cấp, phụ kiện, Send SPL.
- **Mainnet bằng số tiền rất nhỏ:** một lệnh swap thật qua Jupiter, xác minh phí referral, tiền hoàn chạy thử.
- **Thủ công:** Fake Wallet (luồng của ban giám khảo), Seed Vault trên Seeker, Phantom và Solflare trên Android thường. Thử thêm mất mạng, từ chối ký, hết hạn phiên.

---

## 9. Cần bạn chuẩn bị (mình sẽ hỏi lại đúng lúc cần)

1. **Tài khoản Cloudflare** để deploy Worker: dùng login `.wrangler-steve` như các dự án stevenguyenbt.dev, hay tài khoản khác.
2. **API key Jupiter:** miễn phí tại developers.jup.ag/portal. Bạn tự tạo và dán vào secret của Worker.
3. **Ví nhận phí referral Jupiter** và **ví quỹ trả tiền hoàn:** ví mới do bạn tạo. Mình chỉ cần địa chỉ public. Chi tiền thật luôn chờ bạn duyệt.
4. **RPC:** Helius (gói free có Enhanced Transactions) hoặc RPC khác. Key nằm trong secret của Worker.
5. **Firebase project** cho thông báo đẩy (file `google-services.json`).
6. **Một máy Android thật** (tốt nhất là Seeker) và một ít SOL mainnet để quay demo swap.
7. **API key CoinGecko:** bạn đã có. Chỉ đặt vào secret của Worker, không gửi qua chat.
