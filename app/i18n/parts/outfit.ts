// Outfit screen (dress Kibo up): slots, rarities, item names and the buy / wear flow.
const en = {
  outfit: {
    title: 'Outfit', homeLabel: 'Outfit', hint: 'Tap an item to try it on. Drag Kibo to turn.', previewA11y: 'Kibo wearing the outfit you picked',
    slot: { head: 'Head', face: 'Face', neck: 'Neck', back: 'Back' },
    rarity: { common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary' },
    items: {
      'ribbon-bow': 'Satin ribbon bow', 'star-beanie': 'Star knit beanie', 'flower-crown': 'Spring flower crown', 'top-hat': 'Midnight top hat', 'golden-halo': 'Golden halo', 'gold-crown': 'Royal crown',
      'round-glasses': 'Gold round glasses', 'heart-shades': 'Heart sunglasses', aviators: 'Gold aviators', 'gold-monocle': 'Gentleman’s monocle',
      'knit-scarf': 'Cosy knit scarf', 'velvet-bowtie': 'Velvet bow tie', 'pearl-necklace': 'Pearl necklace', 'diamond-chain': 'Diamond chain',
      'tiny-backpack': 'Tiny backpack', 'fairy-wings': 'Fairy wings', 'royal-cape': 'Royal velvet cape', 'angel-wings': 'Angel wings',
      'bunny-ears': 'Bunny ears', 'star-shades': 'Star sunglasses', 'gold-medal': 'Champion medal', 'rocket-jetpack': 'Rocket jetpack', 'galaxy-crown': 'Galaxy crown', 'dragon-wings': 'Dragon wings',
    },
    owned: 'Owned', wearing: 'Wearing', wear: 'Wear', takeOff: 'Take off', buy: 'Buy', buyFor: 'Buy · {{n}} {{cur}}',
    needBites: 'Need {{n}} more Bites', needKibo: 'Need {{n}} more KIBO', needLevel: 'Unlocks at level {{n}}', kiboOff: 'KIBO shop is offline', switchDevnet: 'Switch to Devnet to pay',
    buyTitle: 'Buy {{name}}?', price: 'Price', after: 'Balance after', kiboWarning: 'You’ll send devnet KIBO from your wallet to the Kibo treasury. It can’t be undone.',
    authorize: 'Pay {{n}} KIBO for {{name}}', noKibo: 'No KIBO in this wallet yet.', simFailed: 'The payment test run failed. Check your SOL for fees.', payFailed: 'The payment failed on-chain.',
    bought: '{{name}} is yours!', boughtBody: 'Kibo is already wearing it.', buyFailed: 'Couldn’t buy this item', loadFailed: 'Couldn’t load the wardrobe',
    all: 'All', mine: 'My closet', emptyMine: 'Nothing in your closet yet', emptyMineBody: 'Buy an item and it lives here forever.', emptyHere: 'Nothing here yet',
    slotEmpty: 'empty', slotA11y: '{{slot}} slot: {{item}}. Tap to see items for it.', takeOffA11y: 'Take off {{name}}', updateApp: 'Update the app to see this',
    cat: { hats: 'Hats', crowns: 'Crowns & halos', bows: 'Bows', eyewear: 'Eyewear', jewelry: 'Jewelry', scarves: 'Scarves', wings: 'Wings', capes: 'Capes', bags: 'Bags', gadgets: 'Gadgets' },
    toGacha: 'Win it in Gacha', gachaOnly: 'Gacha only',
    footnote: 'Bites are earned from quests and daily visits. KIBO items are paid on Devnet.',
    err: {
      NOT_ENOUGH_BITES: 'Not enough Bites yet.', LEVEL_TOO_LOW: 'Kibo needs a higher level for this.', ALREADY_OWNED: 'You already own this.',
      PAYMENT_INVALID: 'We couldn’t verify the KIBO payment yet. Try again in a moment.', PAYMENT_USED: 'This payment was already used.',
      KIBO_NOT_READY: 'KIBO payments aren’t set up on the server.', PAYMENT_REQUIRED: 'Send the KIBO payment first.',
    },
  },
}

type Shape = typeof en
const vi: Shape = {
  outfit: {
    title: 'Trang phục', homeLabel: 'Trang phục', hint: 'Chạm vào món đồ để thử. Kéo Kibo để xoay.', previewA11y: 'Kibo đang mặc bộ đồ bạn chọn',
    slot: { head: 'Đầu', face: 'Mặt', neck: 'Cổ', back: 'Lưng' },
    rarity: { common: 'Thường', rare: 'Hiếm', epic: 'Sử thi', legendary: 'Huyền thoại' },
    items: {
      'ribbon-bow': 'Nơ lụa satin', 'star-beanie': 'Mũ len ngôi sao', 'flower-crown': 'Vòng hoa mùa xuân', 'top-hat': 'Mũ chóp nửa đêm', 'golden-halo': 'Vầng hào quang vàng', 'gold-crown': 'Vương miện hoàng gia',
      'round-glasses': 'Kính tròn gọng vàng', 'heart-shades': 'Kính trái tim', aviators: 'Kính phi công vàng', 'gold-monocle': 'Kính một mắt quý ông',
      'knit-scarf': 'Khăn len ấm áp', 'velvet-bowtie': 'Nơ cổ nhung', 'pearl-necklace': 'Vòng cổ ngọc trai', 'diamond-chain': 'Dây chuyền kim cương',
      'tiny-backpack': 'Balo tí hon', 'fairy-wings': 'Cánh tiên', 'royal-cape': 'Áo choàng nhung hoàng gia', 'angel-wings': 'Cánh thiên thần',
      'bunny-ears': 'Tai thỏ', 'star-shades': 'Kính ngôi sao', 'gold-medal': 'Huy chương vô địch', 'rocket-jetpack': 'Jetpack tên lửa', 'galaxy-crown': 'Vương miện ngân hà', 'dragon-wings': 'Cánh rồng',
    },
    owned: 'Đã có', wearing: 'Đang mặc', wear: 'Mặc', takeOff: 'Cởi ra', buy: 'Mua', buyFor: 'Mua · {{n}} {{cur}}',
    needBites: 'Thiếu {{n}} Bites', needKibo: 'Thiếu {{n}} KIBO', needLevel: 'Mở ở cấp {{n}}', kiboOff: 'Shop KIBO đang tạm tắt', switchDevnet: 'Chuyển sang Devnet để trả',
    buyTitle: 'Mua {{name}}?', price: 'Giá', after: 'Số dư sau khi mua', kiboWarning: 'Bạn sẽ gửi KIBO devnet từ ví của bạn vào kho Kibo. Không thể hoàn tác.',
    authorize: 'Trả {{n}} KIBO cho {{name}}', noKibo: 'Ví này chưa có KIBO.', simFailed: 'Chạy thử thanh toán thất bại. Kiểm tra SOL để trả phí.', payFailed: 'Thanh toán thất bại trên chuỗi.',
    bought: '{{name}} là của bạn!', boughtBody: 'Kibo đã mặc vào rồi.', buyFailed: 'Không mua được món này', loadFailed: 'Không tải được tủ đồ',
    all: 'Tất cả', mine: 'Tủ đồ của tôi', emptyMine: 'Tủ đồ còn trống', emptyMineBody: 'Mua một món và nó sẽ ở đây mãi mãi.', emptyHere: 'Chưa có món nào',
    slotEmpty: 'trống', slotA11y: 'Vị trí {{slot}}: {{item}}. Chạm để xem đồ cho vị trí này.', takeOffA11y: 'Cởi {{name}}', updateApp: 'Cập nhật app để xem',
    cat: { hats: 'Mũ', crowns: 'Vương miện & hào quang', bows: 'Nơ', eyewear: 'Kính', jewelry: 'Trang sức', scarves: 'Khăn', wings: 'Cánh', capes: 'Áo choàng', bags: 'Balo', gadgets: 'Phụ kiện' },
    toGacha: 'Săn trong Gacha', gachaOnly: 'Chỉ có từ Gacha',
    footnote: 'Bites kiếm được từ nhiệm vụ và ghé thăm mỗi ngày. Đồ KIBO được thanh toán trên Devnet.',
    err: {
      NOT_ENOUGH_BITES: 'Chưa đủ Bites.', LEVEL_TOO_LOW: 'Kibo cần cấp cao hơn để mua món này.', ALREADY_OWNED: 'Bạn đã có món này.',
      PAYMENT_INVALID: 'Chưa xác minh được thanh toán KIBO. Thử lại sau giây lát.', PAYMENT_USED: 'Thanh toán này đã được dùng.',
      KIBO_NOT_READY: 'Máy chủ chưa bật thanh toán KIBO.', PAYMENT_REQUIRED: 'Hãy gửi KIBO trước.',
    },
  },
}
const es: Shape = {
  outfit: {
    title: 'Vestuario', homeLabel: 'Vestuario', hint: 'Toca una prenda para probarla. Arrastra a Kibo para girarlo.', previewA11y: 'Kibo con el atuendo que elegiste',
    slot: { head: 'Cabeza', face: 'Cara', neck: 'Cuello', back: 'Espalda' },
    rarity: { common: 'Común', rare: 'Raro', epic: 'Épico', legendary: 'Legendario' },
    items: {
      'ribbon-bow': 'Lazo de satén', 'star-beanie': 'Gorro de lana con estrella', 'flower-crown': 'Corona de flores', 'top-hat': 'Chistera de medianoche', 'golden-halo': 'Aureola dorada', 'gold-crown': 'Corona real',
      'round-glasses': 'Gafas redondas doradas', 'heart-shades': 'Gafas de corazón', aviators: 'Aviador dorado', 'gold-monocle': 'Monóculo de caballero',
      'knit-scarf': 'Bufanda de punto', 'velvet-bowtie': 'Pajarita de terciopelo', 'pearl-necklace': 'Collar de perlas', 'diamond-chain': 'Cadena de diamantes',
      'tiny-backpack': 'Mochila mini', 'fairy-wings': 'Alas de hada', 'royal-cape': 'Capa real de terciopelo', 'angel-wings': 'Alas de ángel',
      'bunny-ears': 'Orejas de conejo', 'star-shades': 'Gafas de estrella', 'gold-medal': 'Medalla de campeón', 'rocket-jetpack': 'Mochila cohete', 'galaxy-crown': 'Corona galáctica', 'dragon-wings': 'Alas de dragón',
    },
    owned: 'Tuyo', wearing: 'Puesto', wear: 'Ponerse', takeOff: 'Quitar', buy: 'Comprar', buyFor: 'Comprar · {{n}} {{cur}}',
    needBites: 'Faltan {{n}} Bites', needKibo: 'Faltan {{n}} KIBO', needLevel: 'Se desbloquea en el nivel {{n}}', kiboOff: 'Tienda KIBO no disponible', switchDevnet: 'Cambia a Devnet para pagar',
    buyTitle: '¿Comprar {{name}}?', price: 'Precio', after: 'Saldo después', kiboWarning: 'Enviarás KIBO de devnet desde tu billetera a la tesorería de Kibo. No se puede deshacer.',
    authorize: 'Pagar {{n}} KIBO por {{name}}', noKibo: 'Esta billetera aún no tiene KIBO.', simFailed: 'Falló la prueba del pago. Revisa tu SOL para comisiones.', payFailed: 'El pago falló en la cadena.',
    bought: '¡{{name}} es tuyo!', boughtBody: 'Kibo ya lo lleva puesto.', buyFailed: 'No se pudo comprar', loadFailed: 'No se pudo cargar el vestuario',
    all: 'Todo', mine: 'Mi armario', emptyMine: 'Tu armario está vacío', emptyMineBody: 'Compra una prenda y se quedará aquí para siempre.', emptyHere: 'Aún no hay nada',
    slotEmpty: 'vacío', slotA11y: 'Hueco {{slot}}: {{item}}. Toca para ver prendas.', takeOffA11y: 'Quitar {{name}}', updateApp: 'Actualiza la app para verlo',
    cat: { hats: 'Sombreros', crowns: 'Coronas y aureolas', bows: 'Lazos', eyewear: 'Gafas', jewelry: 'Joyas', scarves: 'Bufandas', wings: 'Alas', capes: 'Capas', bags: 'Mochilas', gadgets: 'Artilugios' },
    toGacha: 'Consíguelo en Gacha', gachaOnly: 'Solo en Gacha',
    footnote: 'Los Bites se ganan con misiones y visitas diarias. Las prendas KIBO se pagan en Devnet.',
    err: {
      NOT_ENOUGH_BITES: 'Aún no tienes suficientes Bites.', LEVEL_TOO_LOW: 'Kibo necesita más nivel.', ALREADY_OWNED: 'Ya lo tienes.',
      PAYMENT_INVALID: 'Aún no pudimos verificar el pago en KIBO. Inténtalo en un momento.', PAYMENT_USED: 'Este pago ya se usó.',
      KIBO_NOT_READY: 'Los pagos en KIBO no están configurados.', PAYMENT_REQUIRED: 'Primero envía el pago en KIBO.',
    },
  },
}
const zh: Shape = {
  outfit: {
    title: '装扮', homeLabel: '装扮', hint: '点击物品试穿，拖动 Kibo 旋转。', previewA11y: 'Kibo 穿着你选的装扮',
    slot: { head: '头部', face: '脸部', neck: '颈部', back: '背部' },
    rarity: { common: '普通', rare: '稀有', epic: '史诗', legendary: '传说' },
    items: {
      'ribbon-bow': '缎面蝴蝶结', 'star-beanie': '星星毛线帽', 'flower-crown': '春日花冠', 'top-hat': '午夜礼帽', 'golden-halo': '金色光环', 'gold-crown': '皇家王冠',
      'round-glasses': '金框圆眼镜', 'heart-shades': '爱心墨镜', aviators: '金色飞行员墨镜', 'gold-monocle': '绅士单片眼镜',
      'knit-scarf': '温暖针织围巾', 'velvet-bowtie': '丝绒领结', 'pearl-necklace': '珍珠项链', 'diamond-chain': '钻石项链',
      'tiny-backpack': '迷你背包', 'fairy-wings': '仙女翅膀', 'royal-cape': '皇家丝绒披风', 'angel-wings': '天使翅膀',
      'bunny-ears': '兔耳朵', 'star-shades': '星星墨镜', 'gold-medal': '冠军奖牌', 'rocket-jetpack': '火箭背包', 'galaxy-crown': '银河王冠', 'dragon-wings': '龙之翼',
    },
    owned: '已拥有', wearing: '穿戴中', wear: '穿上', takeOff: '脱下', buy: '购买', buyFor: '购买 · {{n}} {{cur}}',
    needBites: '还差 {{n}} Bites', needKibo: '还差 {{n}} KIBO', needLevel: '{{n}} 级解锁', kiboOff: 'KIBO 商店暂不可用', switchDevnet: '切换到开发网付款',
    buyTitle: '购买{{name}}？', price: '价格', after: '购买后余额', kiboWarning: '你将从钱包向 Kibo 金库发送开发网 KIBO，无法撤销。',
    authorize: '为{{name}}支付 {{n}} KIBO', noKibo: '这个钱包还没有 KIBO。', simFailed: '付款试运行失败，请检查用于手续费的 SOL。', payFailed: '链上付款失败。',
    bought: '{{name}}归你啦！', boughtBody: 'Kibo 已经穿上了。', buyFailed: '无法购买该物品', loadFailed: '无法加载衣橱',
    all: '全部', mine: '我的衣橱', emptyMine: '衣橱还是空的', emptyMineBody: '买下的物品会一直放在这里。', emptyHere: '这里还没有物品',
    slotEmpty: '空', slotA11y: '{{slot}}位置：{{item}}。点击查看可穿戴的物品。', takeOffA11y: '脱下{{name}}', updateApp: '更新应用后可查看',
    cat: { hats: '帽子', crowns: '王冠与光环', bows: '蝴蝶结', eyewear: '眼镜', jewelry: '首饰', scarves: '围巾', wings: '翅膀', capes: '披风', bags: '背包', gadgets: '装备' },
    toGacha: '去扭蛋赢取', gachaOnly: '仅限扭蛋',
    footnote: 'Bites 可通过任务和每日访问获得。KIBO 物品在开发网支付。',
    err: {
      NOT_ENOUGH_BITES: 'Bites 还不够。', LEVEL_TOO_LOW: 'Kibo 等级不够。', ALREADY_OWNED: '你已经拥有了。',
      PAYMENT_INVALID: '暂时无法验证 KIBO 付款，请稍后再试。', PAYMENT_USED: '这笔付款已被使用。',
      KIBO_NOT_READY: '服务器尚未开启 KIBO 付款。', PAYMENT_REQUIRED: '请先发送 KIBO 付款。',
    },
  },
}
const ja: Shape = {
  outfit: {
    title: 'きせかえ', homeLabel: 'きせかえ', hint: 'アイテムをタップして試着。Kibo をドラッグで回転。', previewA11y: '選んだ衣装を着た Kibo',
    slot: { head: '頭', face: '顔', neck: '首', back: '背中' },
    rarity: { common: 'ノーマル', rare: 'レア', epic: 'エピック', legendary: 'レジェンド' },
    items: {
      'ribbon-bow': 'サテンリボン', 'star-beanie': '星のニット帽', 'flower-crown': '春の花かんむり', 'top-hat': 'ミッドナイトシルクハット', 'golden-halo': '金色の天使の輪', 'gold-crown': 'ロイヤルクラウン',
      'round-glasses': '金縁まるメガネ', 'heart-shades': 'ハートのサングラス', aviators: 'ゴールドアビエーター', 'gold-monocle': '紳士のモノクル',
      'knit-scarf': 'ぬくぬくニットマフラー', 'velvet-bowtie': 'ベルベット蝶ネクタイ', 'pearl-necklace': 'パールネックレス', 'diamond-chain': 'ダイヤのチェーン',
      'tiny-backpack': 'ミニリュック', 'fairy-wings': '妖精の羽', 'royal-cape': 'ロイヤルベルベットマント', 'angel-wings': '天使の羽',
      'bunny-ears': 'うさみみ', 'star-shades': 'スターサングラス', 'gold-medal': 'チャンピオンメダル', 'rocket-jetpack': 'ロケットジェットパック', 'galaxy-crown': 'ギャラクシークラウン', 'dragon-wings': 'ドラゴンの翼',
    },
    owned: '所持', wearing: '着用中', wear: '着る', takeOff: '外す', buy: '買う', buyFor: '買う · {{n}} {{cur}}',
    needBites: 'あと {{n}} Bites', needKibo: 'あと {{n}} KIBO', needLevel: 'レベル {{n}} で解放', kiboOff: 'KIBO ショップは停止中', switchDevnet: 'Devnet に切り替えて支払う',
    buyTitle: '{{name}}を買いますか？', price: '価格', after: '購入後の残高', kiboWarning: 'ウォレットから Kibo の金庫へ devnet の KIBO を送ります。取り消せません。',
    authorize: '{{name}}に {{n}} KIBO を支払う', noKibo: 'このウォレットにはまだ KIBO がありません。', simFailed: '支払いのテストに失敗しました。手数料用の SOL を確認してください。', payFailed: 'オンチェーンでの支払いに失敗しました。',
    bought: '{{name}}をゲット！', boughtBody: 'Kibo がもう着ています。', buyFailed: '購入できませんでした', loadFailed: 'ワードローブを読み込めません',
    all: 'すべて', mine: 'マイクローゼット', emptyMine: 'クローゼットはまだ空っぽ', emptyMineBody: '買ったアイテムはずっとここに残ります。', emptyHere: 'まだアイテムがありません',
    slotEmpty: 'なし', slotA11y: '{{slot}}スロット：{{item}}。タップで対応アイテムを表示。', takeOffA11y: '{{name}}を外す', updateApp: 'アプリを更新すると表示されます',
    cat: { hats: '帽子', crowns: '王冠・天使の輪', bows: 'リボン', eyewear: 'メガネ', jewelry: 'アクセサリー', scarves: 'マフラー', wings: '羽', capes: 'マント', bags: 'バッグ', gadgets: 'ガジェット' },
    toGacha: 'ガチャで手に入れる', gachaOnly: 'ガチャ限定',
    footnote: 'Bites はクエストや毎日の訪問でもらえます。KIBO アイテムは Devnet で支払います。',
    err: {
      NOT_ENOUGH_BITES: 'Bites が足りません。', LEVEL_TOO_LOW: 'Kibo のレベルが足りません。', ALREADY_OWNED: 'もう持っています。',
      PAYMENT_INVALID: 'KIBO の支払いをまだ確認できません。少し待ってからもう一度。', PAYMENT_USED: 'この支払いは使用済みです。',
      KIBO_NOT_READY: 'KIBO 支払いはサーバーで未設定です。', PAYMENT_REQUIRED: '先に KIBO を送ってください。',
    },
  },
}
const ko: Shape = {
  outfit: {
    title: '꾸미기', homeLabel: '꾸미기', hint: '아이템을 눌러 입어 보세요. Kibo를 드래그해 돌려요.', previewA11y: '고른 옷을 입은 Kibo',
    slot: { head: '머리', face: '얼굴', neck: '목', back: '등' },
    rarity: { common: '일반', rare: '레어', epic: '에픽', legendary: '레전드' },
    items: {
      'ribbon-bow': '새틴 리본', 'star-beanie': '별 니트 비니', 'flower-crown': '봄 꽃왕관', 'top-hat': '미드나잇 실크햇', 'golden-halo': '황금 헤일로', 'gold-crown': '로열 왕관',
      'round-glasses': '골드 동그란 안경', 'heart-shades': '하트 선글라스', aviators: '골드 보잉 선글라스', 'gold-monocle': '신사의 외알 안경',
      'knit-scarf': '포근한 니트 목도리', 'velvet-bowtie': '벨벳 나비넥타이', 'pearl-necklace': '진주 목걸이', 'diamond-chain': '다이아몬드 체인',
      'tiny-backpack': '미니 백팩', 'fairy-wings': '요정 날개', 'royal-cape': '로열 벨벳 망토', 'angel-wings': '천사 날개',
      'bunny-ears': '토끼 귀', 'star-shades': '별 선글라스', 'gold-medal': '챔피언 메달', 'rocket-jetpack': '로켓 제트팩', 'galaxy-crown': '은하 왕관', 'dragon-wings': '드래곤 날개',
    },
    owned: '보유', wearing: '착용 중', wear: '입기', takeOff: '벗기', buy: '구매', buyFor: '구매 · {{n}} {{cur}}',
    needBites: 'Bites {{n}}개 부족', needKibo: 'KIBO {{n}}개 부족', needLevel: '레벨 {{n}}에 열려요', kiboOff: 'KIBO 상점 점검 중', switchDevnet: 'Devnet으로 바꿔 결제하세요',
    buyTitle: '{{name}}을(를) 살까요?', price: '가격', after: '구매 후 잔액', kiboWarning: '내 지갑에서 Kibo 금고로 devnet KIBO를 보내요. 되돌릴 수 없어요.',
    authorize: '{{name}}에 {{n}} KIBO 결제', noKibo: '이 지갑에는 아직 KIBO가 없어요.', simFailed: '결제 테스트에 실패했어요. 수수료용 SOL을 확인하세요.', payFailed: '온체인 결제에 실패했어요.',
    bought: '{{name}} 획득!', boughtBody: 'Kibo가 벌써 입었어요.', buyFailed: '구매하지 못했어요', loadFailed: '옷장을 불러오지 못했어요',
    all: '전체', mine: '내 옷장', emptyMine: '옷장이 아직 비어 있어요', emptyMineBody: '구매한 아이템은 여기에 계속 보관돼요.', emptyHere: '아직 아이템이 없어요',
    slotEmpty: '비어 있음', slotA11y: '{{slot}} 슬롯: {{item}}. 눌러서 맞는 아이템 보기.', takeOffA11y: '{{name}} 벗기', updateApp: '앱을 업데이트하면 볼 수 있어요',
    cat: { hats: '모자', crowns: '왕관·헤일로', bows: '리본', eyewear: '안경', jewelry: '주얼리', scarves: '목도리', wings: '날개', capes: '망토', bags: '가방', gadgets: '가젯' },
    toGacha: '가챠에서 얻기', gachaOnly: '가챠 한정',
    footnote: 'Bites는 퀘스트와 매일 방문으로 모아요. KIBO 아이템은 Devnet에서 결제돼요.',
    err: {
      NOT_ENOUGH_BITES: 'Bites가 부족해요.', LEVEL_TOO_LOW: 'Kibo 레벨이 더 높아야 해요.', ALREADY_OWNED: '이미 가지고 있어요.',
      PAYMENT_INVALID: 'KIBO 결제를 아직 확인하지 못했어요. 잠시 후 다시 시도하세요.', PAYMENT_USED: '이미 사용된 결제예요.',
      KIBO_NOT_READY: '서버에 KIBO 결제가 설정되지 않았어요.', PAYMENT_REQUIRED: '먼저 KIBO를 보내 주세요.',
    },
  },
}

export default { en, vi, es, zh, ja, ko }
