// Portfolio line chart on the Home wallet card.
const en = {
  chart: {
    r24h: '24H', r7d: '7D', past24h: 'past 24h', past7d: 'past 7 days',
    a11y: 'Portfolio chart. {{value}} now, {{change}} over the {{range}}. Drag to see past values.',
  },
}

type Shape = typeof en
const vi: Shape = { chart: { r24h: '24G', r7d: '7N', past24h: '24 giờ qua', past7d: '7 ngày qua', a11y: 'Biểu đồ tài sản. Hiện có {{value}}, {{change}} trong {{range}}. Kéo để xem giá trị trước đó.' } }
const es: Shape = { chart: { r24h: '24H', r7d: '7D', past24h: 'últimas 24 h', past7d: 'últimos 7 días', a11y: 'Gráfico del portafolio. {{value}} ahora, {{change}} en {{range}}. Desliza para ver valores anteriores.' } }
const zh: Shape = { chart: { r24h: '24小时', r7d: '7天', past24h: '过去 24 小时', past7d: '过去 7 天', a11y: '资产图表。当前 {{value}}，{{range}}变化 {{change}}。拖动查看过去的数值。' } }
const ja: Shape = { chart: { r24h: '24時間', r7d: '7日', past24h: '過去24時間', past7d: '過去7日間', a11y: '資産チャート。現在 {{value}}、{{range}}で {{change}}。ドラッグで過去の値を表示。' } }
const ko: Shape = { chart: { r24h: '24시간', r7d: '7일', past24h: '지난 24시간', past7d: '지난 7일', a11y: '자산 차트. 현재 {{value}}, {{range}} 동안 {{change}}. 드래그해서 지난 값을 확인하세요.' } }

export default { en, vi, es, zh, ja, ko }
