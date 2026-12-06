// Notification inbox (bell on Home): screen strings plus the titles logged for Kibo events.
// Transaction entries reuse the send / swap / incoming toast keys, so they read exactly like the toast you saw.
const en = {
  notifs: {
    title: 'Notifications', today: 'Today', yesterday: 'Yesterday', readAll: 'Read all', clear: 'Clear all',
    clearTitle: 'Clear all notifications?', clearBody: 'This only empties the list on this phone. Your wallet history stays in History.',
    empty: 'No notifications yet', emptyBody: 'Sends, receives, swaps and Kibo news will show up here.',
    fullHistory: 'See full wallet history', unreadA11y: 'Unread',
    bellA11y_one: 'Notifications, {{count}} unread', bellA11y_other: 'Notifications, {{count}} unread',
    f: { all: 'All', tx: 'Wallet', kibo: 'Kibo', system: 'Other' },
    levelUp: 'Kibo reached level {{n}}!', levelUpBody: 'New look unlocked and your perks got better.',
    hatched: '{{name}} hatched!', hatchedBody: 'Your Kibo NFT is now in your wallet.',
    reward: 'Reward redeemed', quest: 'Quest reward claimed',
    xp: '+{{n}} XP', skipBody: 'You skipped a risky token. Smart move.',
    guessUp: 'You guessed {{sym}} goes up', guessDown: 'You guessed {{sym}} goes down', guessBody: 'Come back after the candle closes to see if you were right.',
  },
}

type Shape = typeof en
const vi: Shape = {
  notifs: {
    title: 'Thông báo', today: 'Hôm nay', yesterday: 'Hôm qua', readAll: 'Đọc hết', clear: 'Xóa hết',
    clearTitle: 'Xóa tất cả thông báo?', clearBody: 'Chỉ xóa danh sách trên điện thoại này. Lịch sử ví vẫn còn trong mục Lịch sử.',
    empty: 'Chưa có thông báo', emptyBody: 'Gửi, nhận, swap và tin tức của Kibo sẽ hiện ở đây.',
    fullHistory: 'Xem toàn bộ lịch sử ví', unreadA11y: 'Chưa đọc',
    bellA11y_one: 'Thông báo, {{count}} chưa đọc', bellA11y_other: 'Thông báo, {{count}} chưa đọc',
    f: { all: 'Tất cả', tx: 'Ví', kibo: 'Kibo', system: 'Khác' },
    levelUp: 'Kibo đã lên cấp {{n}}!', levelUpBody: 'Mở khóa diện mạo mới và quyền lợi tốt hơn.',
    hatched: '{{name}} đã nở!', hatchedBody: 'NFT Kibo của bạn đã nằm trong ví.',
    reward: 'Đã đổi phần thưởng', quest: 'Đã nhận thưởng nhiệm vụ',
    xp: '+{{n}} XP', skipBody: 'Bạn đã bỏ qua một token rủi ro. Quyết định khôn ngoan.',
    guessUp: 'Bạn đoán {{sym}} sẽ tăng', guessDown: 'Bạn đoán {{sym}} sẽ giảm', guessBody: 'Quay lại sau khi nến đóng để xem bạn đoán đúng không.',
  },
}
const es: Shape = {
  notifs: {
    title: 'Notificaciones', today: 'Hoy', yesterday: 'Ayer', readAll: 'Leer todo', clear: 'Borrar todo',
    clearTitle: '¿Borrar todas las notificaciones?', clearBody: 'Solo vacía la lista en este teléfono. Tu historial de billetera sigue en Historial.',
    empty: 'Aún no hay notificaciones', emptyBody: 'Aquí aparecerán envíos, cobros, swaps y novedades de Kibo.',
    fullHistory: 'Ver todo el historial', unreadA11y: 'Sin leer',
    bellA11y_one: 'Notificaciones, {{count}} sin leer', bellA11y_other: 'Notificaciones, {{count}} sin leer',
    f: { all: 'Todo', tx: 'Billetera', kibo: 'Kibo', system: 'Otros' },
    levelUp: '¡Kibo llegó al nivel {{n}}!', levelUpBody: 'Nuevo aspecto desbloqueado y mejores ventajas.',
    hatched: '¡{{name}} nació!', hatchedBody: 'Tu NFT de Kibo ya está en tu billetera.',
    reward: 'Premio canjeado', quest: 'Premio de misión reclamado',
    xp: '+{{n}} XP', skipBody: 'Evitaste un token arriesgado. Buena decisión.',
    guessUp: 'Apostaste a que {{sym}} sube', guessDown: 'Apostaste a que {{sym}} baja', guessBody: 'Vuelve cuando cierre la vela para ver si acertaste.',
  },
}
const zh: Shape = {
  notifs: {
    title: '通知', today: '今天', yesterday: '昨天', readAll: '全部已读', clear: '全部清除',
    clearTitle: '清除所有通知？', clearBody: '只会清空这台手机上的列表，钱包记录仍在“记录”中。',
    empty: '还没有通知', emptyBody: '转出、收款、兑换和 Kibo 的消息会显示在这里。',
    fullHistory: '查看完整钱包记录', unreadA11y: '未读',
    bellA11y_one: '通知，{{count}} 条未读', bellA11y_other: '通知，{{count}} 条未读',
    f: { all: '全部', tx: '钱包', kibo: 'Kibo', system: '其他' },
    levelUp: 'Kibo 升到 {{n}} 级了！', levelUpBody: '解锁新造型，权益也更好了。',
    hatched: '{{name}} 孵化啦！', hatchedBody: '你的 Kibo NFT 已在钱包中。',
    reward: '奖励已兑换', quest: '任务奖励已领取',
    xp: '+{{n}} XP', skipBody: '你避开了一个高风险代币，明智之举。',
    guessUp: '你猜 {{sym}} 会涨', guessDown: '你猜 {{sym}} 会跌', guessBody: '等这根蜡烛收盘后回来看看猜对没有。',
  },
}
const ja: Shape = {
  notifs: {
    title: 'お知らせ', today: '今日', yesterday: '昨日', readAll: 'すべて既読', clear: 'すべて削除',
    clearTitle: 'お知らせをすべて削除しますか？', clearBody: 'このスマホの一覧だけを消します。ウォレットの履歴は「履歴」に残ります。',
    empty: 'お知らせはまだありません', emptyBody: '送金・受け取り・スワップや Kibo のニュースがここに届きます。',
    fullHistory: 'ウォレット履歴をすべて見る', unreadA11y: '未読',
    bellA11y_one: 'お知らせ、未読 {{count}} 件', bellA11y_other: 'お知らせ、未読 {{count}} 件',
    f: { all: 'すべて', tx: 'ウォレット', kibo: 'Kibo', system: 'その他' },
    levelUp: 'Kibo がレベル {{n}} になった！', levelUpBody: '新しい見た目が解放され、特典もアップしました。',
    hatched: '{{name}} が生まれた！', hatchedBody: 'Kibo の NFT がウォレットに届きました。',
    reward: 'ごほうびを交換しました', quest: 'クエスト報酬を受け取りました',
    xp: '+{{n}} XP', skipBody: '危ないトークンを避けました。ナイス判断！',
    guessUp: '{{sym}} は上がると予想', guessDown: '{{sym}} は下がると予想', guessBody: 'ローソク足が確定したら結果を見に来てね。',
  },
}
const ko: Shape = {
  notifs: {
    title: '알림', today: '오늘', yesterday: '어제', readAll: '모두 읽음', clear: '모두 지우기',
    clearTitle: '알림을 모두 지울까요?', clearBody: '이 휴대폰의 목록만 비워요. 지갑 기록은 기록 탭에 그대로 있어요.',
    empty: '아직 알림이 없어요', emptyBody: '보내기, 받기, 스왑과 Kibo 소식이 여기에 표시돼요.',
    fullHistory: '전체 지갑 기록 보기', unreadA11y: '읽지 않음',
    bellA11y_one: '알림, 읽지 않은 알림 {{count}}개', bellA11y_other: '알림, 읽지 않은 알림 {{count}}개',
    f: { all: '전체', tx: '지갑', kibo: 'Kibo', system: '기타' },
    levelUp: 'Kibo가 레벨 {{n}}이 됐어요!', levelUpBody: '새 모습이 열리고 혜택도 좋아졌어요.',
    hatched: '{{name}} 부화 완료!', hatchedBody: 'Kibo NFT가 지갑에 들어왔어요.',
    reward: '보상을 교환했어요', quest: '퀘스트 보상을 받았어요',
    xp: '+{{n}} XP', skipBody: '위험한 토큰을 피했어요. 현명한 선택!',
    guessUp: '{{sym}} 상승을 예측했어요', guessDown: '{{sym}} 하락을 예측했어요', guessBody: '캔들이 마감되면 맞혔는지 확인하러 오세요.',
  },
}

export default { en, vi, es, zh, ja, ko }
