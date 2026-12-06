// Kibo Gacha: packs, odds sheet, opening and the prize reveal.
const en = {
  gacha: {
    title: 'Kibo Gacha', tagline: 'Win exclusive outfits, Bites and KIBO', cta: 'Open a pack', exclusive: 'EXCLUSIVE',
    pack: { pouch: 'Cookie Pouch', chest: 'Crystal Chest', vault: 'Royal Vault' },
    legendaryOdds: 'Legendary {{pct}}%', legendaryLabel: 'Legendary chance',
    unavailable: 'Not available right now', needLevel: 'Unlocks at level {{n}}', limitReached: 'Daily limit reached', needSol: 'Need {{n}} more SOL',
    confirmTitle: 'Open the {{pack}}?', confirmWarning: 'You’ll send devnet tokens from your wallet to Kibo. Prizes are random; see the odds.', open: 'Open',
    authorize: 'Pay {{n}} {{cur}} for the {{pack}}', openFor: 'Open · {{price}}', again: 'Open again · {{price}}',
    todayLeft: '{{n}}/{{total}} left today', seeOdds: 'Odds', pity: '{{tier}} guaranteed within {{n}} more', inside: 'What’s inside',
    dupNote: 'Already own an outfit? It turns into Bites: rare {{r}}, epic {{e}}, legendary {{l}}.', recent: 'Your recent pulls',
    footnote: 'Odds are fixed and rolled on Kibo’s server. Devnet beta: KIBO and SOL here are test tokens.',
    oddsTitle: '{{pack}} odds', oddsPity: 'Pity: a {{tier}} or better is guaranteed by pull {{n}}. Up to {{d}} opens per day.',
    prize: {
      common: '{{b0}}–{{b1}} Bites, sometimes {{k0}}–{{k1}} KIBO',
      rare: 'A rare outfit, or {{k0}}–{{k1}} KIBO',
      epic: 'An epic outfit, or {{b}} Bites',
      legendary: 'A legendary outfit, or {{k}} KIBO',
    },
    win: { bites: '{{n}} Bites', kibo: '{{n}} KIBO' },
    notif: { common: 'Gacha prize', rare: 'Rare gacha prize!', epic: 'Epic gacha prize!', legendary: 'LEGENDARY gacha prize!' },
    pityHit: 'Pity reward! Your patience paid off.', duplicate: 'You already had it, so you got {{n}} Bites instead.', fallback: 'KIBO payouts are paused, so you got {{n}} Bites instead.',
    newOutfit: 'New in your wardrobe!', wearNow: 'Wear it now', failed: 'Couldn’t open the pack',
    err: {
      NOT_ENOUGH_BITES: 'Not enough Bites yet.', DAILY_LIMIT: 'You’ve reached today’s limit for this pack.', PAYMENT_INVALID: 'We couldn’t verify the payment yet. Try again in a moment.',
      PAYMENT_USED: 'This payment was already used.', KIBO_NOT_READY: 'KIBO packs aren’t set up on the server.', SOL_NOT_READY: 'SOL packs aren’t set up on the server.',
      LEVEL_TOO_LOW: 'Kibo needs a higher level for this pack.', PAYMENT_REQUIRED: 'Send the payment first.',
    },
  },
}

type Shape = typeof en
const vi: Shape = {
  gacha: {
    title: 'Kibo Gacha', tagline: 'Săn trang phục độc quyền, Bites và KIBO', cta: 'Mở túi ngay', exclusive: 'ĐỘC QUYỀN',
    pack: { pouch: 'Túi Bánh Quy', chest: 'Rương Pha Lê', vault: 'Kho Báu Hoàng Gia' },
    legendaryOdds: 'Huyền thoại {{pct}}%', legendaryLabel: 'Tỉ lệ Huyền thoại',
    unavailable: 'Hiện chưa mở được', needLevel: 'Mở ở cấp {{n}}', limitReached: 'Đã hết lượt hôm nay', needSol: 'Thiếu {{n}} SOL',
    confirmTitle: 'Mở {{pack}}?', confirmWarning: 'Bạn sẽ gửi token devnet từ ví của bạn cho Kibo. Phần thưởng là ngẫu nhiên, hãy xem tỉ lệ.', open: 'Mở',
    authorize: 'Trả {{n}} {{cur}} để mở {{pack}}', openFor: 'Mở · {{price}}', again: 'Mở tiếp · {{price}}',
    todayLeft: 'Còn {{n}}/{{total}} lượt hôm nay', seeOdds: 'Tỉ lệ', pity: 'Chắc chắn ra {{tier}} trong {{n}} lượt nữa', inside: 'Bên trong có gì',
    dupNote: 'Trùng trang phục đã có sẽ đổi thành Bites: Hiếm {{r}}, Sử thi {{e}}, Huyền thoại {{l}}.', recent: 'Lượt mở gần đây',
    footnote: 'Tỉ lệ cố định và được quay trên máy chủ Kibo. Bản beta devnet: KIBO và SOL ở đây là token thử nghiệm.',
    oddsTitle: 'Tỉ lệ {{pack}}', oddsPity: 'Bảo hiểm: chắc chắn ra {{tier}} trở lên trước lượt thứ {{n}}. Tối đa {{d}} lượt mỗi ngày.',
    prize: {
      common: '{{b0}}–{{b1}} Bites, đôi khi {{k0}}–{{k1}} KIBO',
      rare: 'Một trang phục Hiếm, hoặc {{k0}}–{{k1}} KIBO',
      epic: 'Một trang phục Sử thi, hoặc {{b}} Bites',
      legendary: 'Một trang phục Huyền thoại, hoặc {{k}} KIBO',
    },
    win: { bites: '{{n}} Bites', kibo: '{{n}} KIBO' },
    notif: { common: 'Phần thưởng Gacha', rare: 'Trúng đồ Hiếm!', epic: 'Trúng đồ Sử thi!', legendary: 'Trúng đồ HUYỀN THOẠI!' },
    pityHit: 'Phần thưởng bảo hiểm! Kiên nhẫn đã được đền đáp.', duplicate: 'Bạn đã có món này nên nhận {{n}} Bites thay thế.', fallback: 'Tạm dừng trả KIBO nên bạn nhận {{n}} Bites thay thế.',
    newOutfit: 'Đã thêm vào tủ đồ!', wearNow: 'Mặc ngay', failed: 'Không mở được túi',
    err: {
      NOT_ENOUGH_BITES: 'Chưa đủ Bites.', DAILY_LIMIT: 'Bạn đã dùng hết lượt hôm nay cho túi này.', PAYMENT_INVALID: 'Chưa xác minh được thanh toán. Thử lại sau giây lát.',
      PAYMENT_USED: 'Thanh toán này đã được dùng.', KIBO_NOT_READY: 'Máy chủ chưa bật túi KIBO.', SOL_NOT_READY: 'Máy chủ chưa bật túi SOL.',
      LEVEL_TOO_LOW: 'Kibo cần cấp cao hơn để mở túi này.', PAYMENT_REQUIRED: 'Hãy gửi thanh toán trước.',
    },
  },
}
const es: Shape = {
  gacha: {
    title: 'Kibo Gacha', tagline: 'Gana atuendos exclusivos, Bites y KIBO', cta: 'Abrir un paquete', exclusive: 'EXCLUSIVO',
    pack: { pouch: 'Bolsa de galletas', chest: 'Cofre de cristal', vault: 'Bóveda real' },
    legendaryOdds: 'Legendario {{pct}}%', legendaryLabel: 'Prob. legendaria',
    unavailable: 'No disponible ahora', needLevel: 'Se desbloquea en el nivel {{n}}', limitReached: 'Límite diario alcanzado', needSol: 'Faltan {{n}} SOL',
    confirmTitle: '¿Abrir {{pack}}?', confirmWarning: 'Enviarás tokens de devnet desde tu billetera a Kibo. Los premios son aleatorios; mira las probabilidades.', open: 'Abrir',
    authorize: 'Pagar {{n}} {{cur}} por {{pack}}', openFor: 'Abrir · {{price}}', again: 'Abrir otra vez · {{price}}',
    todayLeft: 'Quedan {{n}}/{{total}} hoy', seeOdds: 'Probabilidades', pity: '{{tier}} garantizado en {{n}} más', inside: 'Qué hay dentro',
    dupNote: '¿Ya tienes el atuendo? Se convierte en Bites: raro {{r}}, épico {{e}}, legendario {{l}}.', recent: 'Tus últimas aperturas',
    footnote: 'Las probabilidades son fijas y se sortean en el servidor de Kibo. Beta en devnet: KIBO y SOL aquí son tokens de prueba.',
    oddsTitle: 'Probabilidades: {{pack}}', oddsPity: 'Garantía: un {{tier}} o mejor antes de la apertura {{n}}. Hasta {{d}} por día.',
    prize: {
      common: '{{b0}}–{{b1}} Bites, a veces {{k0}}–{{k1}} KIBO',
      rare: 'Un atuendo raro, o {{k0}}–{{k1}} KIBO',
      epic: 'Un atuendo épico, o {{b}} Bites',
      legendary: 'Un atuendo legendario, o {{k}} KIBO',
    },
    win: { bites: '{{n}} Bites', kibo: '{{n}} KIBO' },
    notif: { common: 'Premio gacha', rare: '¡Premio raro!', epic: '¡Premio épico!', legendary: '¡Premio LEGENDARIO!' },
    pityHit: '¡Premio de garantía! Tu paciencia valió la pena.', duplicate: 'Ya lo tenías, así que recibiste {{n}} Bites.', fallback: 'Los pagos en KIBO están pausados, así que recibiste {{n}} Bites.',
    newOutfit: '¡Nuevo en tu vestuario!', wearNow: 'Ponérselo ya', failed: 'No se pudo abrir el paquete',
    err: {
      NOT_ENOUGH_BITES: 'Aún no tienes suficientes Bites.', DAILY_LIMIT: 'Llegaste al límite de hoy para este paquete.', PAYMENT_INVALID: 'Aún no pudimos verificar el pago. Inténtalo en un momento.',
      PAYMENT_USED: 'Este pago ya se usó.', KIBO_NOT_READY: 'Los paquetes KIBO no están configurados.', SOL_NOT_READY: 'Los paquetes SOL no están configurados.',
      LEVEL_TOO_LOW: 'Kibo necesita más nivel para este paquete.', PAYMENT_REQUIRED: 'Primero envía el pago.',
    },
  },
}
const zh: Shape = {
  gacha: {
    title: 'Kibo 扭蛋', tagline: '赢取限定装扮、Bites 和 KIBO', cta: '开一个', exclusive: '限定',
    pack: { pouch: '饼干福袋', chest: '水晶宝箱', vault: '皇家宝库' },
    legendaryOdds: '传说 {{pct}}%', legendaryLabel: '传说概率',
    unavailable: '暂不可用', needLevel: '{{n}} 级解锁', limitReached: '今日次数已用完', needSol: '还差 {{n}} SOL',
    confirmTitle: '打开{{pack}}？', confirmWarning: '你将从钱包向 Kibo 发送开发网代币。奖品随机，请查看概率。', open: '打开',
    authorize: '支付 {{n}} {{cur}} 打开{{pack}}', openFor: '打开 · {{price}}', again: '再开一次 · {{price}}',
    todayLeft: '今日剩余 {{n}}/{{total}}', seeOdds: '概率', pity: '再开 {{n}} 次必出{{tier}}', inside: '里面有什么',
    dupNote: '已拥有的装扮会换成 Bites：稀有 {{r}}，史诗 {{e}}，传说 {{l}}。', recent: '最近开出',
    footnote: '概率固定，由 Kibo 服务器抽取。开发网测试版：这里的 KIBO 和 SOL 是测试代币。',
    oddsTitle: '{{pack}}概率', oddsPity: '保底：第 {{n}} 次之前必出{{tier}}或更好。每天最多 {{d}} 次。',
    prize: {
      common: '{{b0}}–{{b1}} Bites，有时 {{k0}}–{{k1}} KIBO',
      rare: '一件稀有装扮，或 {{k0}}–{{k1}} KIBO',
      epic: '一件史诗装扮，或 {{b}} Bites',
      legendary: '一件传说装扮，或 {{k}} KIBO',
    },
    win: { bites: '{{n}} Bites', kibo: '{{n}} KIBO' },
    notif: { common: '扭蛋奖励', rare: '抽到稀有奖励！', epic: '抽到史诗奖励！', legendary: '抽到传说奖励！' },
    pityHit: '保底奖励！耐心有回报。', duplicate: '你已拥有，所以换成了 {{n}} Bites。', fallback: 'KIBO 发放暂停，所以换成了 {{n}} Bites。',
    newOutfit: '已加入衣橱！', wearNow: '立即穿上', failed: '无法打开',
    err: {
      NOT_ENOUGH_BITES: 'Bites 不够。', DAILY_LIMIT: '这个扭蛋今天的次数已用完。', PAYMENT_INVALID: '暂时无法验证付款，请稍后再试。',
      PAYMENT_USED: '这笔付款已被使用。', KIBO_NOT_READY: '服务器尚未开启 KIBO 扭蛋。', SOL_NOT_READY: '服务器尚未开启 SOL 扭蛋。',
      LEVEL_TOO_LOW: 'Kibo 等级不够。', PAYMENT_REQUIRED: '请先付款。',
    },
  },
}
const ja: Shape = {
  gacha: {
    title: 'Kibo ガチャ', tagline: '限定コーデ・Bites・KIBO をゲット', cta: 'パックを開ける', exclusive: '限定',
    pack: { pouch: 'クッキーポーチ', chest: 'クリスタルチェスト', vault: 'ロイヤルボルト' },
    legendaryOdds: 'レジェンド {{pct}}%', legendaryLabel: 'レジェンド確率',
    unavailable: '現在は利用できません', needLevel: 'レベル {{n}} で解放', limitReached: '本日の上限に達しました', needSol: 'あと {{n}} SOL',
    confirmTitle: '{{pack}}を開けますか？', confirmWarning: 'ウォレットから Kibo へ devnet トークンを送ります。景品はランダムです。確率をご確認ください。', open: '開ける',
    authorize: '{{pack}}に {{n}} {{cur}} を支払う', openFor: '開ける · {{price}}', again: 'もう一度 · {{price}}',
    todayLeft: '本日残り {{n}}/{{total}}', seeOdds: '確率', pity: 'あと {{n}} 回で{{tier}}確定', inside: '中身',
    dupNote: '持っているコーデは Bites に変わります：レア {{r}}、エピック {{e}}、レジェンド {{l}}。', recent: '最近の結果',
    footnote: '確率は固定で、Kibo のサーバーで抽選します。devnet ベータ：ここの KIBO と SOL はテスト用トークンです。',
    oddsTitle: '{{pack}}の確率', oddsPity: '天井：{{n}} 回目までに{{tier}}以上が確定。1日最大 {{d}} 回。',
    prize: {
      common: '{{b0}}–{{b1}} Bites、ときどき {{k0}}–{{k1}} KIBO',
      rare: 'レアコーデ、または {{k0}}–{{k1}} KIBO',
      epic: 'エピックコーデ、または {{b}} Bites',
      legendary: 'レジェンドコーデ、または {{k}} KIBO',
    },
    win: { bites: '{{n}} Bites', kibo: '{{n}} KIBO' },
    notif: { common: 'ガチャ景品', rare: 'レア景品！', epic: 'エピック景品！', legendary: 'レジェンド景品！' },
    pityHit: '天井報酬！がんばりが実りました。', duplicate: '持っていたので {{n}} Bites に変わりました。', fallback: 'KIBO の配布が停止中のため {{n}} Bites になりました。',
    newOutfit: 'クローゼットに追加！', wearNow: '今すぐ着る', failed: 'パックを開けられませんでした',
    err: {
      NOT_ENOUGH_BITES: 'Bites が足りません。', DAILY_LIMIT: 'このパックは本日の上限に達しました。', PAYMENT_INVALID: '支払いをまだ確認できません。少し待ってから再試行を。',
      PAYMENT_USED: 'この支払いは使用済みです。', KIBO_NOT_READY: 'KIBO パックはサーバーで未設定です。', SOL_NOT_READY: 'SOL パックはサーバーで未設定です。',
      LEVEL_TOO_LOW: 'Kibo のレベルが足りません。', PAYMENT_REQUIRED: '先に支払いをしてください。',
    },
  },
}
const ko: Shape = {
  gacha: {
    title: 'Kibo 가챠', tagline: '한정 의상, Bites, KIBO를 얻어요', cta: '팩 열기', exclusive: '한정',
    pack: { pouch: '쿠키 주머니', chest: '크리스탈 상자', vault: '로열 금고' },
    legendaryOdds: '레전드 {{pct}}%', legendaryLabel: '레전드 확률',
    unavailable: '지금은 이용할 수 없어요', needLevel: '레벨 {{n}}에 열려요', limitReached: '오늘 한도에 도달했어요', needSol: 'SOL {{n}} 부족',
    confirmTitle: '{{pack}}을(를) 열까요?', confirmWarning: '내 지갑에서 Kibo로 devnet 토큰을 보내요. 보상은 무작위예요. 확률을 확인하세요.', open: '열기',
    authorize: '{{pack}}에 {{n}} {{cur}} 결제', openFor: '열기 · {{price}}', again: '한 번 더 · {{price}}',
    todayLeft: '오늘 {{n}}/{{total}}회 남음', seeOdds: '확률', pity: '{{n}}회 안에 {{tier}} 확정', inside: '구성품',
    dupNote: '이미 가진 의상은 Bites로 바뀌어요: 레어 {{r}}, 에픽 {{e}}, 레전드 {{l}}.', recent: '최근 결과',
    footnote: '확률은 고정이며 Kibo 서버에서 뽑아요. devnet 베타: 여기의 KIBO와 SOL은 테스트 토큰이에요.',
    oddsTitle: '{{pack}} 확률', oddsPity: '천장: {{n}}회 안에 {{tier}} 이상 확정. 하루 최대 {{d}}회.',
    prize: {
      common: '{{b0}}–{{b1}} Bites, 가끔 {{k0}}–{{k1}} KIBO',
      rare: '레어 의상, 또는 {{k0}}–{{k1}} KIBO',
      epic: '에픽 의상, 또는 {{b}} Bites',
      legendary: '레전드 의상, 또는 {{k}} KIBO',
    },
    win: { bites: '{{n}} Bites', kibo: '{{n}} KIBO' },
    notif: { common: '가챠 보상', rare: '레어 보상!', epic: '에픽 보상!', legendary: '레전드 보상!' },
    pityHit: '천장 보상! 기다린 보람이 있어요.', duplicate: '이미 있어서 {{n}} Bites로 받았어요.', fallback: 'KIBO 지급이 멈춰서 {{n}} Bites로 받았어요.',
    newOutfit: '옷장에 추가됐어요!', wearNow: '바로 입기', failed: '팩을 열지 못했어요',
    err: {
      NOT_ENOUGH_BITES: 'Bites가 부족해요.', DAILY_LIMIT: '이 팩의 오늘 한도에 도달했어요.', PAYMENT_INVALID: '아직 결제를 확인하지 못했어요. 잠시 후 다시 시도하세요.',
      PAYMENT_USED: '이미 사용된 결제예요.', KIBO_NOT_READY: '서버에 KIBO 팩이 설정되지 않았어요.', SOL_NOT_READY: '서버에 SOL 팩이 설정되지 않았어요.',
      LEVEL_TOO_LOW: 'Kibo 레벨이 더 높아야 해요.', PAYMENT_REQUIRED: '먼저 결제하세요.',
    },
  },
}

export default { en, vi, es, zh, ja, ko }
