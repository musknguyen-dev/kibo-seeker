import AsyncStorage from '@react-native-async-storage/async-storage'
import { FlexWidget, ImageWidget, TextWidget, requestWidgetUpdate, type WidgetTaskHandlerProps } from 'react-native-android-widget'
import { FACES } from '@/components/kibo/faces'

// Home-screen widget: Kibo's face (mood), wallet total and today's change.
// The app writes a small snapshot whenever the portfolio refreshes; the widget never touches the network or keys.
const KEY = 'kibo.widget.snapshot.v1'
export type WidgetSnapshot = { total: string; change: number; level: number; name: string; at: number }

export async function saveWidgetSnapshot(s: WidgetSnapshot) {
  await AsyncStorage.setItem(KEY, JSON.stringify(s))
  requestWidgetUpdate({ widgetName: 'Kibo', renderWidget: () => <KiboWidget snap={s} /> }).catch(() => {})
}

async function loadSnapshot(): Promise<WidgetSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as WidgetSnapshot) : null
  } catch {
    return null
  }
}

function faceFor(change: number) {
  if (change > 3) return FACES['face-celebrate']
  if (change < -8) return FACES['face-sad']
  return FACES['face-happy']
}

export function KiboWidget({ snap }: { snap: WidgetSnapshot | null }) {
  const change = snap?.change ?? 0
  const up = change >= 0
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{ height: 'match_parent', width: 'match_parent', flexDirection: 'row', alignItems: 'center', backgroundColor: '#F4F0FBEE', borderRadius: 28, padding: 12 }}
    >
      <ImageWidget image={faceFor(change)} imageWidth={92} imageHeight={72} style={{ borderRadius: 36 }} />
      <FlexWidget style={{ marginLeft: 12, flexDirection: 'column', flex: 1 }}>
        <TextWidget text={snap ? `${snap.name} · Level ${snap.level}` : 'Kibo'} style={{ fontSize: 12, color: '#6A6482' }} />
        <TextWidget text={snap?.total ?? 'Open Kibo'} style={{ fontSize: 24, color: '#221C38', fontWeight: '700' }} />
        <TextWidget text={snap ? `${up ? '+' : ''}${change.toFixed(1)}% today` : ''} style={{ fontSize: 13, color: up ? '#1B9468' : '#D4553F', fontWeight: '700' }} />
      </FlexWidget>
    </FlexWidget>
  )
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  if (props.widgetAction === 'WIDGET_DELETED' || props.widgetAction === 'WIDGET_CLICK') return
  props.renderWidget(<KiboWidget snap={await loadSnapshot()} />)
}
