import { VStack, ZStack } from "scripting"
import { LoonData } from "../loon"
import { PlanView } from "../plans"
import { Family, Look, Prefs } from "../settings"
import { renderWidget, StyleDef } from "../widgets/registry"

export type TabKey = 0 | 1 | 2 | 3

export type SharedApp = {
  loon: LoonData | null
  loonErr: string
  plans: PlanView[]
  prefs: Prefs
  look: Look
  busy: boolean
  toast: string
  notify: (msg: string) => void
  clearToast: () => void
  reload: (opts?: { group?: string; probe?: boolean; syncPlans?: boolean }) => Promise<void>
  updatePrefs: (patch: Partial<Prefs>) => void
  updateLook: (patch: Partial<Look>) => void
  refreshPlansState: () => void
  switchLoonMode: (mode: number) => Promise<void>
  switchLoonMember: (group: string, node: string) => Promise<void>
  benchmarkNode: (node: string) => Promise<void>
  jumpTab: (tab: TabKey) => void
  closeButton: any
}

export const PREVIEW_BOX: Record<Family, { width: number; height: number }> = {
  systemSmall: { width: 158, height: 158 },
  systemMedium: { width: 338, height: 158 },
  systemLarge: { width: 338, height: 354 },
  accessoryCircular: { width: 76, height: 76 },
  accessoryRectangular: { width: 172, height: 76 },
  accessoryInline: { width: 186, height: 34 },
}

export function WidgetPreviewBox({
  style,
  family,
  loon,
  plans,
  look,
  prefs,
  scale = 1,
}: {
  style: StyleDef
  family: Family
  loon: LoonData | null
  plans: PlanView[]
  look: Look
  prefs: Prefs
  scale?: number
}) {
  const box = PREVIEW_BOX[family]
  const rendered = renderWidget(style, family, {
    inApp: true,
    loon,
    loonErr: "",
    plans,
    look,
    prefs,
    note: null,
  })
  return (
    <ZStack frame={{ width: Math.round(box.width * scale), height: Math.round(box.height * scale) }}>
      <VStack frame={{ width: box.width, height: box.height }} scaleEffect={scale}>
        {rendered}
      </VStack>
    </ZStack>
  )
}
