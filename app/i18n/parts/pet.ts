// What Kibo says when you play with it on Home. Each reaction has 3 lines (a/b/c); one is picked at random.
const en = {
  kibo: {
    giggle: { a: 'Hehe, that tickles my head!', b: 'Head pats are the best.', c: 'Again, again!' },
    tickle: { a: 'Hahaha, not the belly!', b: 'Stop, I’m too ticklish!', c: 'Hihihi… okay, one more.' },
    spin: { a: 'Wheee! Did you see that spin?', b: 'Triple tap = triple fun!', c: 'Ta-da! Perfect landing.' },
    dizzy: { a: 'Whoa… the room is spinning…', b: 'Too many pokes! I’m dizzy.', c: 'Easy there… let me catch my breath.' },
    pet: { a: 'Mmm… so cozy.', b: 'Keep going, I love this.', c: 'Purr… you’re the best.' },
    loved: { a: 'I feel so loved!', b: 'Thanks for the cuddles!', c: 'That made my day.' },
    wake: { a: 'Huh? Oh, it’s you! Hi!', b: 'I was napping… but hi!', c: 'Yawn… okay, I’m up!' },
    hint: 'Tap or hold Kibo',
    a11y: 'Kibo, your pet. Double tap to play, use actions to pet.',
  },
}

type Shape = typeof en
const vi: Shape = {
  kibo: {
    giggle: { a: 'Hihi, nhột đầu quá!', b: 'Xoa đầu là thích nhất.', c: 'Nữa đi, nữa đi!' },
    tickle: { a: 'Hahaha, đừng cù bụng mà!', b: 'Thôi thôi, nhột quá!', c: 'Hihihi… thêm một cái nữa thôi.' },
    spin: { a: 'Yeee! Thấy mình xoay chưa?', b: 'Chạm ba lần = vui gấp ba!', c: 'Ta-da! Tiếp đất hoàn hảo.' },
    dizzy: { a: 'Ơ… sao mọi thứ quay vòng vòng…', b: 'Chọc nhiều quá, chóng mặt rồi!', c: 'Từ từ… cho mình thở cái đã.' },
    pet: { a: 'Ưm… dễ chịu quá.', b: 'Vuốt tiếp đi, thích lắm.', c: 'Gừ gừ… bạn là nhất.' },
    loved: { a: 'Mình thấy được yêu thương ghê!', b: 'Cảm ơn vì đã ôm mình!', c: 'Hôm nay vui hẳn luôn.' },
    wake: { a: 'Hả? À, bạn đó hả! Chào!', b: 'Mình đang ngủ trưa… mà chào nha!', c: 'Oáp… rồi, dậy rồi đây!' },
    hint: 'Chạm hoặc giữ Kibo',
    a11y: 'Kibo, thú cưng của bạn. Chạm hai lần để chơi, dùng thao tác để vuốt ve.',
  },
}
const es: Shape = {
  kibo: {
    giggle: { a: '¡Jeje, me haces cosquillas en la cabeza!', b: 'Las caricias en la cabeza son lo mejor.', c: '¡Otra vez, otra vez!' },
    tickle: { a: '¡Jajaja, la barriga no!', b: '¡Para, tengo muchas cosquillas!', c: 'Jijiji… vale, una más.' },
    spin: { a: '¡Yuju! ¿Viste ese giro?', b: '¡Triple toque = triple diversión!', c: '¡Tachán! Aterrizaje perfecto.' },
    dizzy: { a: 'Uy… todo da vueltas…', b: '¡Demasiados toques! Estoy mareado.', c: 'Despacio… déjame respirar.' },
    pet: { a: 'Mmm… qué a gusto.', b: 'Sigue, me encanta.', c: 'Rrr… eres el mejor.' },
    loved: { a: '¡Me siento muy querido!', b: '¡Gracias por los mimos!', c: 'Me alegraste el día.' },
    wake: { a: '¿Eh? ¡Ah, eres tú! ¡Hola!', b: 'Estaba echando una siesta… ¡pero hola!', c: 'Bostezo… ¡vale, ya estoy!' },
    hint: 'Toca o mantén pulsado a Kibo',
    a11y: 'Kibo, tu mascota. Toca dos veces para jugar, usa las acciones para acariciarlo.',
  },
}
const zh: Shape = {
  kibo: {
    giggle: { a: '嘿嘿，头好痒！', b: '摸摸头最舒服了。', c: '再来，再来！' },
    tickle: { a: '哈哈哈，别挠肚子！', b: '停停停，太痒啦！', c: '嘻嘻……好吧，再一下。' },
    spin: { a: '哇哦！看到我转圈了吗？', b: '连点三下 = 三倍快乐！', c: '当当！完美落地。' },
    dizzy: { a: '哎呀……天旋地转……', b: '戳太多啦！我头晕了。', c: '慢点……让我喘口气。' },
    pet: { a: '嗯……好舒服。', b: '继续，我好喜欢。', c: '呼噜……你最好了。' },
    loved: { a: '感觉被好好爱着！', b: '谢谢你的抱抱！', c: '今天好开心。' },
    wake: { a: '嗯？啊，是你呀！你好！', b: '我在午睡……不过你好！', c: '哈欠……好，我醒啦！' },
    hint: '点一下或按住 Kibo',
    a11y: 'Kibo，你的宠物。双击玩耍，使用操作来抚摸。',
  },
}
const ja: Shape = {
  kibo: {
    giggle: { a: 'えへへ、頭がくすぐったい！', b: 'なでなで大好き。', c: 'もう一回、もう一回！' },
    tickle: { a: 'あはは、おなかはダメ！', b: 'やめて、くすぐったいよ！', c: 'ひひひ…じゃあ、あと一回。' },
    spin: { a: 'わーい！今の回転見た？', b: '3回タップで3倍たのしい！', c: 'じゃーん！完璧な着地。' },
    dizzy: { a: 'うわ…部屋がぐるぐる…', b: 'つつきすぎ！目が回る〜。', c: 'ちょっと待って…ひと休み。' },
    pet: { a: 'ん〜…気持ちいい。', b: 'もっと続けて、大好き。', c: 'ごろごろ…きみが一番。' },
    loved: { a: 'すごく愛されてる気分！', b: 'なでなでありがとう！', c: '今日いちばんうれしい。' },
    wake: { a: 'え？あ、きみか！やあ！', b: 'お昼寝してたけど…やあ！', c: 'ふあぁ…うん、起きたよ！' },
    hint: 'Kibo をタップ・長押し',
    a11y: 'あなたのペット Kibo。ダブルタップで遊び、アクションでなでます。',
  },
}
const ko: Shape = {
  kibo: {
    giggle: { a: '헤헤, 머리 간지러워!', b: '머리 쓰다듬기가 최고야.', c: '또, 또 해 줘!' },
    tickle: { a: '하하하, 배는 안 돼!', b: '그만, 너무 간지러워!', c: '히히히… 좋아, 한 번만 더.' },
    spin: { a: '와아! 방금 회전 봤어?', b: '세 번 탭 = 세 배 즐거움!', c: '짜잔! 완벽한 착지.' },
    dizzy: { a: '어어… 방이 빙글빙글…', b: '너무 많이 찔렀어! 어지러워.', c: '천천히… 숨 좀 돌리자.' },
    pet: { a: '음… 너무 포근해.', b: '계속해 줘, 너무 좋아.', c: '그르릉… 네가 최고야.' },
    loved: { a: '사랑받는 기분이야!', b: '안아 줘서 고마워!', c: '덕분에 오늘 행복해.' },
    wake: { a: '응? 아, 너구나! 안녕!', b: '낮잠 자고 있었는데… 안녕!', c: '하암… 좋아, 일어났어!' },
    hint: 'Kibo를 탭하거나 길게 눌러 보세요',
    a11y: '내 펫 Kibo. 두 번 탭하면 놀고, 동작으로 쓰다듬을 수 있어요.',
  },
}

export default { en, vi, es, zh, ja, ko }
