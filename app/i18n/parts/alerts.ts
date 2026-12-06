// Price alerts (local notifications, checked in the foreground and in the background).
const en = {
  alerts: {
    title: 'Price alerts', add: 'Add', channel: 'Price alerts', setAlert: 'Price alert',
    how: 'Kibo checks prices every minute while the app is open and about every 15 minutes in the background, then notifies you.',
    empty: 'No alerts yet', emptyBody: 'Pick a token and a price. Kibo will tell you the moment it gets there.',
    rowAbove: '{{sym}} rises above {{price}}', rowBelow: '{{sym}} drops below {{price}}',
    now: 'Now {{price}} · {{dist}} away', fired: 'Triggered {{when}} at {{price}}', rearm: 'Re-arm', deleteTitle: 'Delete this alert?',
    newTitle: 'New price alert', current: '{{sym}} is {{price}} now', above: 'Rises above', below: 'Drops below', targetA11y: 'Target price in US dollars',
    mustBeAbove: 'Pick a price above the current one.', mustBeBelow: 'Pick a price below the current one.', create: 'Create alert',
    noPermission: 'Notifications are off for Kibo, so the alert will only show inside the app. Turn them on in Android settings.',
    notifAbove: '{{sym}} is above {{price}}', notifBelow: '{{sym}} is below {{price}}', notifBody: '{{sym}} is now {{now}}. Tap to view or swap.',
  },
}

type Shape = typeof en
const vi: Shape = {
  alerts: {
    title: 'Nhắc giá', add: 'Thêm', channel: 'Nhắc giá', setAlert: 'Đặt nhắc giá',
    how: 'Kibo kiểm tra giá mỗi phút khi app đang mở và khoảng 15 phút một lần khi chạy nền, rồi báo cho bạn.',
    empty: 'Chưa có nhắc giá', emptyBody: 'Chọn token và mức giá. Kibo sẽ báo ngay khi giá chạm tới.',
    rowAbove: '{{sym}} vượt {{price}}', rowBelow: '{{sym}} xuống dưới {{price}}',
    now: 'Hiện {{price}} · còn {{dist}}', fired: 'Đã báo {{when}} ở {{price}}', rearm: 'Bật lại', deleteTitle: 'Xóa nhắc giá này?',
    newTitle: 'Nhắc giá mới', current: '{{sym}} đang ở {{price}}', above: 'Vượt lên', below: 'Giảm xuống', targetA11y: 'Giá mục tiêu bằng đô la Mỹ',
    mustBeAbove: 'Chọn mức giá cao hơn giá hiện tại.', mustBeBelow: 'Chọn mức giá thấp hơn giá hiện tại.', create: 'Tạo nhắc giá',
    noPermission: 'Kibo chưa được bật thông báo nên nhắc giá chỉ hiện trong app. Hãy bật trong cài đặt Android.',
    notifAbove: '{{sym}} đã vượt {{price}}', notifBelow: '{{sym}} đã xuống dưới {{price}}', notifBody: '{{sym}} hiện là {{now}}. Chạm để xem hoặc swap.',
  },
}
const es: Shape = {
  alerts: {
    title: 'Alertas de precio', add: 'Añadir', channel: 'Alertas de precio', setAlert: 'Alerta de precio',
    how: 'Kibo revisa los precios cada minuto con la app abierta y cada ~15 minutos en segundo plano, y te avisa.',
    empty: 'Aún no hay alertas', emptyBody: 'Elige un token y un precio. Kibo te avisará en cuanto llegue.',
    rowAbove: '{{sym}} sube de {{price}}', rowBelow: '{{sym}} baja de {{price}}',
    now: 'Ahora {{price}} · a {{dist}}', fired: 'Activada {{when}} a {{price}}', rearm: 'Reactivar', deleteTitle: '¿Eliminar esta alerta?',
    newTitle: 'Nueva alerta', current: '{{sym}} está en {{price}}', above: 'Sube de', below: 'Baja de', targetA11y: 'Precio objetivo en dólares',
    mustBeAbove: 'Elige un precio por encima del actual.', mustBeBelow: 'Elige un precio por debajo del actual.', create: 'Crear alerta',
    noPermission: 'Las notificaciones de Kibo están desactivadas, así que la alerta solo se verá en la app. Actívalas en los ajustes de Android.',
    notifAbove: '{{sym}} superó {{price}}', notifBelow: '{{sym}} bajó de {{price}}', notifBody: '{{sym}} está en {{now}}. Toca para ver o hacer swap.',
  },
}
const zh: Shape = {
  alerts: {
    title: '价格提醒', add: '添加', channel: '价格提醒', setAlert: '设置价格提醒',
    how: 'App 打开时 Kibo 每分钟检查一次价格，后台约每 15 分钟检查一次，然后通知你。',
    empty: '还没有提醒', emptyBody: '选一个代币和价格，到价时 Kibo 会立刻通知你。',
    rowAbove: '{{sym}} 涨破 {{price}}', rowBelow: '{{sym}} 跌破 {{price}}',
    now: '现价 {{price}} · 差 {{dist}}', fired: '已于 {{when}} 在 {{price}} 触发', rearm: '重新开启', deleteTitle: '删除这个提醒？',
    newTitle: '新价格提醒', current: '{{sym}} 现价 {{price}}', above: '涨破', below: '跌破', targetA11y: '目标价（美元）',
    mustBeAbove: '请选择高于现价的价格。', mustBeBelow: '请选择低于现价的价格。', create: '创建提醒',
    noPermission: 'Kibo 的通知已关闭，提醒只会在 App 内显示。请在 Android 设置中开启。',
    notifAbove: '{{sym}} 已涨破 {{price}}', notifBelow: '{{sym}} 已跌破 {{price}}', notifBody: '{{sym}} 现价 {{now}}。点击查看或兑换。',
  },
}
const ja: Shape = {
  alerts: {
    title: '価格アラート', add: '追加', channel: '価格アラート', setAlert: '価格アラート',
    how: 'アプリ起動中は毎分、バックグラウンドでは約15分ごとに Kibo が価格をチェックしてお知らせします。',
    empty: 'アラートはまだありません', emptyBody: 'トークンと価格を選ぶと、到達した瞬間に Kibo がお知らせします。',
    rowAbove: '{{sym}} が {{price}} を上回る', rowBelow: '{{sym}} が {{price}} を下回る',
    now: '現在 {{price}} · あと {{dist}}', fired: '{{when}} に {{price}} で通知済み', rearm: '再設定', deleteTitle: 'このアラートを削除しますか？',
    newTitle: '新しい価格アラート', current: '{{sym}} は現在 {{price}}', above: '上回る', below: '下回る', targetA11y: '目標価格（米ドル）',
    mustBeAbove: '現在より高い価格を選んでください。', mustBeBelow: '現在より低い価格を選んでください。', create: 'アラートを作成',
    noPermission: 'Kibo の通知がオフのため、アラートはアプリ内のみに表示されます。Android の設定でオンにしてください。',
    notifAbove: '{{sym}} が {{price}} を突破', notifBelow: '{{sym}} が {{price}} を割り込み', notifBody: '{{sym}} は現在 {{now}}。タップで表示またはスワップ。',
  },
}
const ko: Shape = {
  alerts: {
    title: '가격 알림', add: '추가', channel: '가격 알림', setAlert: '가격 알림',
    how: '앱이 열려 있으면 1분마다, 백그라운드에서는 약 15분마다 Kibo가 가격을 확인하고 알려 줘요.',
    empty: '아직 알림이 없어요', emptyBody: '토큰과 가격을 고르면 도달하는 순간 Kibo가 알려 줘요.',
    rowAbove: '{{sym}} {{price}} 돌파', rowBelow: '{{sym}} {{price}} 하회',
    now: '현재 {{price}} · {{dist}} 남음', fired: '{{when}} {{price}}에 알림', rearm: '다시 켜기', deleteTitle: '이 알림을 삭제할까요?',
    newTitle: '새 가격 알림', current: '{{sym}} 현재 {{price}}', above: '돌파', below: '하회', targetA11y: '목표 가격(달러)',
    mustBeAbove: '현재보다 높은 가격을 고르세요.', mustBeBelow: '현재보다 낮은 가격을 고르세요.', create: '알림 만들기',
    noPermission: 'Kibo 알림이 꺼져 있어 앱 안에서만 표시돼요. Android 설정에서 켜 주세요.',
    notifAbove: '{{sym}}이(가) {{price}}를 돌파했어요', notifBelow: '{{sym}}이(가) {{price}} 아래로 내려갔어요', notifBody: '{{sym}} 현재 {{now}}. 눌러서 보거나 스왑하세요.',
  },
}

export default { en, vi, es, zh, ja, ko }
