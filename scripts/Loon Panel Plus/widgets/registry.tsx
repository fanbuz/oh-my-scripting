import { Widget } from "scripting"
import { ActionNote, LoonData } from "../loon"
import { aggregatePlans, PlanView } from "../plans"
import { DEFAULT_WIDGETS, Family, getWidgetDefaults, Look, Prefs } from "../settings"
import { resolveTheme } from "../theme"
import { LockLatencyCircular, LockLatencyRect, LockQuotaCircular, LockQuotaInline, LockQuotaRect, LockTrafficCircular, LockTrafficInline, LockTrafficRect } from "./lock"
import { WidgetCtx, WidgetSize } from "./primitives"
import { RanksMediumWidget, RoutesMatrixWidget, SwitcherMatrixWidget } from "./routes"
import { CockpitWidget, CommandLargeWidget, ModesSmallWidget, PulseSmallWidget, TelemetrySmallWidget, TrafficEngineWidget } from "./telemetry"
import { CalendarLargeWidget, CountdownSmallWidget, MultiPlansMediumWidget, MultiPlansSmallWidget, RingSmallWidget, TodaySmallWidget, TrendMediumWidget } from "./usage"

type StyleView = (props: { ctx: WidgetCtx }) => any

export type StyleCategory = "telemetry" | "routes" | "usage" | "lock"

export type StyleDef = {
  id: string
  name: string
  icon: string
  category: StyleCategory
  desc: string
  needsLoon: boolean
  needsPlans: boolean
  views: Partial<Record<Family, StyleView>>
}

export const STYLES: StyleDef[] = [
  // Telemetry / Engine
  {
    id: "cockpit",
    name: "驾驶舱",
    icon: "gauge.with.dots.needle.67percent",
    category: "telemetry",
    desc: "招牌遥测视图：累计上下行双栏大数字、延迟、内存占比、关注策略或活跃连接、模式快切与订阅余量一屏总览。",
    needsLoon: true,
    needsPlans: false,
    views: { systemMedium: CockpitWidget },
  },
  {
    id: "telemetry",
    name: "引擎四宫格",
    icon: "square.grid.2x2.fill",
    category: "telemetry",
    desc: "小号通透四宫格：延迟、累计下载、内存或关注策略流量、活跃连接，轻点右上胶囊即可切换运行模式。",
    needsLoon: true,
    needsPlans: false,
    views: { systemSmall: TelemetrySmallWidget },
  },
  {
    id: "pulse",
    name: "线路脉搏",
    icon: "waveform.path.ecg",
    category: "telemetry",
    desc: "聚焦主策略当前出口节点，呈现大字延迟读数、历史趋势柱或一键测速与可用率。",
    needsLoon: true,
    needsPlans: false,
    views: { systemSmall: PulseSmallWidget },
  },
  {
    id: "modes",
    name: "模式快切",
    icon: "slider.horizontal.3",
    category: "telemetry",
    desc: "直连、自动分流、全局代理三枚独立触控卡片，在桌面直接切换 Loon 运行模式。",
    needsLoon: true,
    needsPlans: false,
    views: { systemSmall: ModesSmallWidget },
  },
  {
    id: "traffic",
    name: "流量引擎",
    icon: "cpu",
    category: "telemetry",
    desc: "纯粹的 Loon 引擎遥测：上下行统计、内存占比、活跃连接、记录域名数或关注策略流量，不依赖任何订阅。",
    needsLoon: true,
    needsPlans: false,
    views: { systemMedium: TrafficEngineWidget },
  },
  {
    id: "command",
    name: "全景中枢",
    icon: "rectangle.3.group.fill",
    category: "telemetry",
    desc: "大号旗舰控制台：顶部模式条与测速、引擎指标、订阅进度、可原地展开切节点的常用策略卡片与底部延迟波形。",
    needsLoon: true,
    needsPlans: false,
    views: { systemLarge: CommandLargeWidget },
  },

  // Routes & Policy Switching
  {
    id: "routes",
    name: "策略矩阵",
    icon: "point.3.connected.trianglepath.dotted",
    category: "routes",
    desc: "左侧主线路延迟与可用率条，右侧 2×2 常用策略组卡片，支持翻页与桌面原地展开切换节点。",
    needsLoon: true,
    needsPlans: false,
    views: { systemMedium: RoutesMatrixWidget },
  },
  {
    id: "matrix",
    name: "快速切组",
    icon: "square.grid.3x2.fill",
    category: "routes",
    desc: "高频切节点专用：中号每页 6 组、大号每页 15 组。点选手动策略组后在桌面直接展开成员并切换。",
    needsLoon: true,
    needsPlans: false,
    views: { systemMedium: SwitcherMatrixWidget, systemLarge: SwitcherMatrixWidget },
  },
  {
    id: "ranks",
    name: "延迟排行",
    icon: "trophy.fill",
    category: "routes",
    desc: "按最近实测延迟列出最快的 5 个节点，比例条清晰对比；授权切换时轻点一行即可直达该节点。",
    needsLoon: true,
    needsPlans: false,
    views: { systemMedium: RanksMediumWidget },
  },

  // Subscriptions & Usage
  {
    id: "ring",
    name: "用量环",
    icon: "chart.pie.fill",
    category: "usage",
    desc: "居中环形仪表盘，清晰展示主订阅已用百分比、剩余额度与耗尽预测。",
    needsLoon: false,
    needsPlans: true,
    views: { systemSmall: RingSmallWidget },
  },
  {
    id: "countdown",
    name: "周期倒计时",
    icon: "calendar",
    category: "usage",
    desc: "大号字体倒数距每月重置或到期剩余天数，并自动研判当前余量是否够撑到周期结束。",
    needsLoon: false,
    needsPlans: true,
    views: { systemSmall: CountdownSmallWidget },
  },
  {
    id: "today",
    name: "今日流速",
    icon: "flame.fill",
    category: "usage",
    desc: "汇总今日全部订阅消耗量、近 1 小时折算速率与 24 小时逐时柱状分布。",
    needsLoon: false,
    needsPlans: true,
    views: { systemSmall: TodaySmallWidget },
  },
  {
    id: "trend",
    name: "用量趋势",
    icon: "chart.bar.fill",
    category: "usage",
    desc: "左侧主订阅进度、耗尽预测与每日可用预算，右侧近 14 天每日用量柱状图与日均参考线。",
    needsLoon: false,
    needsPlans: true,
    views: { systemMedium: TrendMediumWidget },
  },
  {
    id: "multi",
    name: "多订阅对比",
    icon: "square.stack.3d.up.fill",
    category: "usage",
    desc: "同屏对比最多 3 个订阅的剩余流量与耗尽预测，底部汇总今日与本月总消耗。",
    needsLoon: false,
    needsPlans: true,
    views: { systemSmall: MultiPlansSmallWidget, systemMedium: MultiPlansMediumWidget },
  },
  {
    id: "calendar",
    name: "月度热力",
    icon: "calendar.badge.clock",
    category: "usage",
    desc: "大号月度用量报告：本月总计、日均消耗、环比上月变化以及每日深浅热力日历。",
    needsLoon: false,
    needsPlans: true,
    views: { systemLarge: CalendarLargeWidget },
  },

  // Lock Screen
  {
    id: "lock_quota",
    name: "锁屏综合",
    icon: "lock.fill",
    category: "lock",
    desc: "优先显示主订阅剩余额度与容量环，未添加订阅时自动回退为 Loon 主线路状态与延迟。",
    needsLoon: true,
    needsPlans: false,
    views: {
      accessoryCircular: LockQuotaCircular,
      accessoryRectangular: LockQuotaRect,
      accessoryInline: LockQuotaInline,
    },
  },
  {
    id: "lock_latency",
    name: "锁屏延迟",
    icon: "speedometer",
    category: "lock",
    desc: "锁屏一眼查看主策略当前出口节点名称与最近实测延迟。",
    needsLoon: true,
    needsPlans: false,
    views: {
      accessoryCircular: LockLatencyCircular,
      accessoryRectangular: LockLatencyRect,
      accessoryInline: LockQuotaInline,
    },
  },
  {
    id: "lock_traffic",
    name: "锁屏引擎",
    icon: "arrow.up.arrow.down.circle",
    category: "lock",
    desc: "锁屏呈现 Loon 内存占比环或累计下行、上行与运行模式。",
    needsLoon: true,
    needsPlans: false,
    views: {
      accessoryCircular: LockTrafficCircular,
      accessoryRectangular: LockTrafficRect,
      accessoryInline: LockTrafficInline,
    },
  },
]

const FAMILY_PREFIX: Record<Family, string> = {
  systemSmall: "小",
  systemMedium: "中",
  systemLarge: "大",
  accessoryCircular: "锁屏圆",
  accessoryRectangular: "锁屏条",
  accessoryInline: "锁屏行",
}

// Legacy v1.0.0 parameter compatibility
const LEGACY_MAP: Record<string, Partial<Record<Family, string>>> = {
  overview: { systemSmall: "telemetry", systemMedium: "cockpit", systemLarge: "command", accessoryCircular: "lock_quota", accessoryRectangular: "lock_quota", accessoryInline: "lock_quota" },
  lines: { systemSmall: "pulse", systemMedium: "routes", systemLarge: "matrix", accessoryCircular: "lock_latency", accessoryRectangular: "lock_latency", accessoryInline: "lock_latency" },
  traffic: { systemSmall: "telemetry", systemMedium: "traffic", systemLarge: "command", accessoryCircular: "lock_traffic", accessoryRectangular: "lock_traffic", accessoryInline: "lock_traffic" },
  plan: { systemSmall: "ring", systemMedium: "trend", systemLarge: "calendar", accessoryCircular: "lock_quota", accessoryRectangular: "lock_quota", accessoryInline: "lock_quota" },
}

export function stylesForFamily(family: Family): StyleDef[] {
  return STYLES.filter((s) => Boolean(s.views[family]))
}

export function styleById(id: string): StyleDef | undefined {
  return STYLES.find((s) => s.id === id)
}

export function paramForStyle(style: StyleDef, family: Family): string {
  return `${FAMILY_PREFIX[family]}·${style.name}`
}

export function resolveWidgetStyle(param: string | undefined, family: Family, legacyPrefStyle?: string): StyleDef {
  const raw = (param || "").trim()
  const cleaned = raw.replace(/^(锁屏圆|锁屏条|锁屏行|锁屏|小|中|大)\s*[·.:：\-\s]\s*/, "").trim()
  const lower = cleaned.toLowerCase()
  const supports = (s: StyleDef) => Boolean(s.views[family])

  if (lower) {
    const legacy = LEGACY_MAP[lower]?.[family]
    if (legacy) {
      const hit = styleById(legacy)
      if (hit && supports(hit)) return hit
    }
    const exact = STYLES.find((s) => supports(s) && (s.id.toLowerCase() === lower || s.name === cleaned))
    if (exact) return exact
    const fuzzy = STYLES.find((s) => supports(s) && s.name.includes(cleaned))
    if (fuzzy) return fuzzy
  }

  const defaults = getWidgetDefaults()
  const def = styleById(defaults[family])
  if (def && supports(def)) return def

  if (legacyPrefStyle && LEGACY_MAP[legacyPrefStyle]?.[family]) {
    const mapped = styleById(LEGACY_MAP[legacyPrefStyle]![family]!)
    if (mapped && supports(mapped)) return mapped
  }

  return styleById(DEFAULT_WIDGETS[family]) ?? stylesForFamily(family)[0]
}

export function sizeOfFamily(family: Family): WidgetSize {
  if (family === "systemSmall") return "s"
  if (family === "systemLarge") return "l"
  return "m"
}

export function renderWidget(
  style: StyleDef,
  family: Family,
  opts: {
    inApp: boolean
    loon: LoonData | null
    loonErr: string
    plans: PlanView[]
    look: Look
    prefs: Prefs
    note: ActionNote | null
  },
) {
  const isClear = !opts.inApp && Boolean(Widget.isTransparentMode || Widget.isBlurMode || Widget.isTransparentBackground)
  const ctx: WidgetCtx = {
    theme: resolveTheme(opts.look, isClear),
    look: opts.look,
    family,
    size: sizeOfFamily(family),
    inApp: opts.inApp,
    loon: opts.loon,
    loonErr: opts.loonErr,
    plans: opts.plans,
    overview: aggregatePlans(opts.plans),
    prefs: opts.prefs,
    note: opts.note,
  }
  const View = style.views[family] ?? resolveWidgetStyle(undefined, family).views[family]!
  return <View ctx={ctx} />
}
