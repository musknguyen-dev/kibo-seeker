// Shared strings: buttons and words used across many screens, errors, and the language / appearance pickers.
const en = {
  common: {
    cancel: 'Cancel', continue: 'Continue', done: 'Done', retry: 'Try again', copy: 'Copy', copied: 'Copied', share: 'Share',
    seeAll: 'See all', manage: 'Manage', back: 'Back', save: 'Save', delete: 'Delete', close: 'Close', loading: 'Loading…',
    devnet: 'Devnet', mainnet: 'Mainnet', offline: 'You’re offline. Showing the last data we had.', viewExplorer: 'View on Solscan',
    ok: 'OK', confirm: 'Confirm', next: 'Next', skip: 'Skip', edit: 'Edit', view: 'View', on: 'On', off: 'Off', paste: 'Paste', search: 'Search',
    max: 'Max', balance: 'Balance', amount: 'Amount', token: 'Token', network: 'Network', fee: 'Fee', total: 'Total', from: 'From', to: 'To',
    dataBy: 'Price data by CoinGecko', dataByGt: 'On-chain data provided by GeckoTerminal',
  },
  errors: { generic: 'Something went wrong.', wallet: 'Your wallet returned an error.', network: 'Network error. Check your connection.' },
  settings: {
    language: 'Language', languageBody: 'Kibo follows your phone’s language unless you pick one.', systemLang: 'Phone language',
    appearance: 'Appearance', appearanceBody: 'Choose how Kibo looks.', system: 'System', light: 'Light', dark: 'Dark',
    systemSub: 'Match your phone’s setting', lightSub: 'Soft pastel days', darkSub: 'Calm nights, easy on the eyes',
  },
}

type Shape = typeof en
const vi: Shape = {
  common: {
    cancel: 'Hủy', continue: 'Tiếp tục', done: 'Xong', retry: 'Thử lại', copy: 'Sao chép', copied: 'Đã sao chép', share: 'Chia sẻ',
    seeAll: 'Xem tất cả', manage: 'Quản lý', back: 'Quay lại', save: 'Lưu', delete: 'Xóa', close: 'Đóng', loading: 'Đang tải…',
    devnet: 'Devnet', mainnet: 'Mainnet', offline: 'Bạn đang ngoại tuyến. Đang hiện dữ liệu gần nhất.', viewExplorer: 'Xem trên Solscan',
    ok: 'OK', confirm: 'Xác nhận', next: 'Tiếp', skip: 'Bỏ qua', edit: 'Sửa', view: 'Xem', on: 'Bật', off: 'Tắt', paste: 'Dán', search: 'Tìm kiếm',
    max: 'Tối đa', balance: 'Số dư', amount: 'Số lượng', token: 'Token', network: 'Mạng', fee: 'Phí', total: 'Tổng', from: 'Từ', to: 'Đến',
    dataBy: 'Dữ liệu giá bởi CoinGecko', dataByGt: 'Dữ liệu on-chain từ GeckoTerminal',
  },
  errors: { generic: 'Đã có lỗi xảy ra.', wallet: 'Ví của bạn báo lỗi.', network: 'Lỗi mạng. Kiểm tra kết nối của bạn.' },
  settings: {
    language: 'Ngôn ngữ', languageBody: 'Kibo dùng ngôn ngữ của điện thoại trừ khi bạn chọn khác.', systemLang: 'Ngôn ngữ điện thoại',
    appearance: 'Giao diện', appearanceBody: 'Chọn giao diện cho Kibo.', system: 'Hệ thống', light: 'Sáng', dark: 'Tối',
    systemSub: 'Theo cài đặt điện thoại', lightSub: 'Pastel dịu nhẹ', darkSub: 'Dịu mắt, hợp ban đêm',
  },
}
const es: Shape = {
  common: {
    cancel: 'Cancelar', continue: 'Continuar', done: 'Listo', retry: 'Reintentar', copy: 'Copiar', copied: 'Copiado', share: 'Compartir',
    seeAll: 'Ver todo', manage: 'Gestionar', back: 'Atrás', save: 'Guardar', delete: 'Eliminar', close: 'Cerrar', loading: 'Cargando…',
    devnet: 'Devnet', mainnet: 'Mainnet', offline: 'Sin conexión. Mostrando los últimos datos.', viewExplorer: 'Ver en Solscan',
    ok: 'OK', confirm: 'Confirmar', next: 'Siguiente', skip: 'Omitir', edit: 'Editar', view: 'Ver', on: 'Sí', off: 'No', paste: 'Pegar', search: 'Buscar',
    max: 'Máx.', balance: 'Saldo', amount: 'Cantidad', token: 'Token', network: 'Red', fee: 'Comisión', total: 'Total', from: 'De', to: 'Para',
    dataBy: 'Datos de precios por CoinGecko', dataByGt: 'Datos on-chain de GeckoTerminal',
  },
  errors: { generic: 'Algo salió mal.', wallet: 'Tu billetera devolvió un error.', network: 'Error de red. Revisa tu conexión.' },
  settings: {
    language: 'Idioma', languageBody: 'Kibo usa el idioma de tu teléfono salvo que elijas otro.', systemLang: 'Idioma del teléfono',
    appearance: 'Apariencia', appearanceBody: 'Elige cómo se ve Kibo.', system: 'Sistema', light: 'Claro', dark: 'Oscuro',
    systemSub: 'Igual que tu teléfono', lightSub: 'Días pastel y suaves', darkSub: 'Noches tranquilas, cuida tus ojos',
  },
}
const zh: Shape = {
  common: {
    cancel: '取消', continue: '继续', done: '完成', retry: '重试', copy: '复制', copied: '已复制', share: '分享',
    seeAll: '查看全部', manage: '管理', back: '返回', save: '保存', delete: '删除', close: '关闭', loading: '加载中…',
    devnet: '开发网', mainnet: '主网', offline: '你已离线，正在显示最近的数据。', viewExplorer: '在 Solscan 查看',
    ok: '好', confirm: '确认', next: '下一步', skip: '跳过', edit: '编辑', view: '查看', on: '开', off: '关', paste: '粘贴', search: '搜索',
    max: '最大', balance: '余额', amount: '数量', token: '代币', network: '网络', fee: '手续费', total: '合计', from: '从', to: '至',
    dataBy: '价格数据由 CoinGecko 提供', dataByGt: '链上数据由 GeckoTerminal 提供',
  },
  errors: { generic: '出了点问题。', wallet: '你的钱包返回了错误。', network: '网络错误，请检查连接。' },
  settings: {
    language: '语言', languageBody: '除非你另行选择，Kibo 会跟随手机语言。', systemLang: '手机语言',
    appearance: '外观', appearanceBody: '选择 Kibo 的外观。', system: '跟随系统', light: '浅色', dark: '深色',
    systemSub: '与手机设置一致', lightSub: '柔和的粉彩白天', darkSub: '安静的夜晚，护眼',
  },
}
const ja: Shape = {
  common: {
    cancel: 'キャンセル', continue: '続ける', done: '完了', retry: 'もう一度', copy: 'コピー', copied: 'コピーしました', share: '共有',
    seeAll: 'すべて見る', manage: '管理', back: '戻る', save: '保存', delete: '削除', close: '閉じる', loading: '読み込み中…',
    devnet: 'Devnet', mainnet: 'Mainnet', offline: 'オフラインです。最後のデータを表示しています。', viewExplorer: 'Solscan で見る',
    ok: 'OK', confirm: '確認', next: '次へ', skip: 'スキップ', edit: '編集', view: '見る', on: 'オン', off: 'オフ', paste: '貼り付け', search: '検索',
    max: '最大', balance: '残高', amount: '数量', token: 'トークン', network: 'ネットワーク', fee: '手数料', total: '合計', from: '送信元', to: '送信先',
    dataBy: '価格データ提供: CoinGecko', dataByGt: 'オンチェーンデータ提供: GeckoTerminal',
  },
  errors: { generic: '問題が発生しました。', wallet: 'ウォレットがエラーを返しました。', network: 'ネットワークエラー。接続を確認してください。' },
  settings: {
    language: '言語', languageBody: '選ばない限り、Kibo はスマホの言語に合わせます。', systemLang: 'スマホの言語',
    appearance: '外観', appearanceBody: 'Kibo の見た目を選んでください。', system: 'システム', light: 'ライト', dark: 'ダーク',
    systemSub: 'スマホの設定に合わせる', lightSub: 'やさしいパステル', darkSub: '目にやさしい夜モード',
  },
}
const ko: Shape = {
  common: {
    cancel: '취소', continue: '계속', done: '완료', retry: '다시 시도', copy: '복사', copied: '복사됨', share: '공유',
    seeAll: '모두 보기', manage: '관리', back: '뒤로', save: '저장', delete: '삭제', close: '닫기', loading: '불러오는 중…',
    devnet: 'Devnet', mainnet: 'Mainnet', offline: '오프라인입니다. 마지막 데이터를 보여 드려요.', viewExplorer: 'Solscan에서 보기',
    ok: '확인', confirm: '확인', next: '다음', skip: '건너뛰기', edit: '편집', view: '보기', on: '켜짐', off: '꺼짐', paste: '붙여넣기', search: '검색',
    max: '최대', balance: '잔액', amount: '수량', token: '토큰', network: '네트워크', fee: '수수료', total: '합계', from: '보내는 곳', to: '받는 곳',
    dataBy: '가격 데이터 제공: CoinGecko', dataByGt: '온체인 데이터 제공: GeckoTerminal',
  },
  errors: { generic: '문제가 발생했어요.', wallet: '지갑에서 오류를 반환했어요.', network: '네트워크 오류. 연결을 확인하세요.' },
  settings: {
    language: '언어', languageBody: '따로 고르지 않으면 Kibo는 휴대폰 언어를 따라가요.', systemLang: '휴대폰 언어',
    appearance: '화면 모드', appearanceBody: 'Kibo의 모습을 골라 보세요.', system: '시스템', light: '라이트', dark: '다크',
    systemSub: '휴대폰 설정과 같게', lightSub: '부드러운 파스텔', darkSub: '눈이 편한 밤 모드',
  },
}

export default { en, vi, es, zh, ja, ko }
