import type { Color } from "scripting"

export type ThemeId = "glacier" | "tide" | "obsidian" | "dawn" | "iris" | "system" | "custom"
export type SurfaceStyle = "glass" | "minimal"
export type Family =
  | "systemSmall"
  | "systemMedium"
  | "systemLarge"
  | "accessoryCircular"
  | "accessoryRectangular"
  | "accessoryInline"

export type Alerts = {
  usage: boolean
  runout: boolean
  expire: boolean
}

export type Prefs = {
  port: number
  main: string
  groups: string[]
  monitor: string
  refresh: 15 | 30 | 60 | 120
  confirmSwitch: boolean
  alerts: Alerts
  /** Retained for v1 compatibility when widget parameter is omitted */
  style?: string
}

export type Look = {
  theme: ThemeId
  surface: SurfaceStyle
  bgType: "color" | "image"
  color: Color
  image: string
  blur: number
  dim: number
  accent: Color
  text: "auto" | "light" | "dark"
}

export type WidgetDefaults = Record<Family, string>

export const DEFAULT_PREFS: Prefs = {
  port: 9270,
  main: "",
  groups: [],
  monitor: "",
  refresh: 30,
  confirmSwitch: true,
  alerts: { usage: true, runout: true, expire: false },
}

export const DEFAULT_LOOK: Look = {
  theme: "glacier",
  surface: "glass",
  bgType: "color",
  color: "#111A2B",
  image: "",
  blur: 8,
  dim: 0.32,
  accent: "#0B6BCB",
  text: "auto",
}

export const DEFAULT_WIDGETS: WidgetDefaults = {
  systemSmall: "telemetry",
  systemMedium: "cockpit",
  systemLarge: "command",
  accessoryCircular: "lock_quota",
  accessoryRectangular: "lock_quota",
  accessoryInline: "lock_quota",
}

export const FAMILY_LABELS: Record<Family, string> = {
  systemSmall: "小号",
  systemMedium: "中号",
  systemLarge: "大号",
  accessoryCircular: "锁屏圆形",
  accessoryRectangular: "锁屏长条",
  accessoryInline: "锁屏单行",
}

export const CUSTOM_BG_SWATCHES: Color[] = [
  "#101926",
  "#0D2224",
  "#18152B",
  "#261C15",
  "#1C1E24",
  "#EEF4FB",
  "#EDF7F5",
  "#FBF4EA",
]

export const CUSTOM_ACCENT_SWATCHES: Color[] = [
  "#0B6BCB",
  "#0E8A7E",
  "#5E5CE6",
  "#D96B27",
  "#2E9E5B",
  "#E0486A",
]

const PREFS_KEY = "loonplus.prefs"
const LOOK_KEY = "loonplus.look"
const DEFAULTS_KEY = "loonplus.defaults"
const SECRET_KEY = "loonplus.mcp"

const VALID_THEMES: ThemeId[] = ["glacier", "tide", "obsidian", "dawn", "iris", "system", "custom"]
const VALID_REFRESH = [15, 30, 60, 120] as const

function readRecord<T extends Record<string, unknown>>(key: string): Partial<T> | null {
  const raw = Storage.get<unknown>(key)
  if (!raw) return null
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw)
      return parsed && typeof parsed === "object" ? (parsed as Partial<T>) : null
    } catch {
      return null
    }
  }
  return typeof raw === "object" ? (raw as Partial<T>) : null
}

export function getPrefs(): Prefs {
  const saved = readRecord<Prefs>(PREFS_KEY)
  if (!saved) return { ...DEFAULT_PREFS, alerts: { ...DEFAULT_PREFS.alerts } }
  const port = typeof saved.port === "number" && Number.isInteger(saved.port) && saved.port >= 1 && saved.port <= 65535 ? saved.port : DEFAULT_PREFS.port
  const refresh = VALID_REFRESH.includes(saved.refresh as 15 | 30 | 60 | 120) ? (saved.refresh as 15 | 30 | 60 | 120) : DEFAULT_PREFS.refresh
  const groups = Array.isArray(saved.groups) ? saved.groups.filter((g): g is string => typeof g === "string" && !!g.trim()) : []
  const alerts: Alerts = {
    usage: typeof saved.alerts?.usage === "boolean" ? saved.alerts.usage : DEFAULT_PREFS.alerts.usage,
    runout: typeof saved.alerts?.runout === "boolean" ? saved.alerts.runout : DEFAULT_PREFS.alerts.runout,
    expire: typeof saved.alerts?.expire === "boolean" ? saved.alerts.expire : DEFAULT_PREFS.alerts.expire,
  }
  return {
    port,
    main: typeof saved.main === "string" ? saved.main : "",
    groups,
    monitor: typeof saved.monitor === "string" ? saved.monitor : "",
    refresh,
    confirmSwitch: typeof saved.confirmSwitch === "boolean" ? saved.confirmSwitch : DEFAULT_PREFS.confirmSwitch,
    alerts,
    style: typeof saved.style === "string" ? saved.style : undefined,
  }
}

export function savePrefs(next: Prefs): Prefs {
  Storage.set(PREFS_KEY, next)
  return next
}

export function patchPrefs(patch: Partial<Prefs>): Prefs {
  const current = getPrefs()
  const next: Prefs = {
    ...current,
    ...patch,
    alerts: patch.alerts ? { ...current.alerts, ...patch.alerts } : current.alerts,
  }
  return savePrefs(next)
}

export function getLook(): Look {
  const saved = readRecord<Look>(LOOK_KEY)
  if (!saved) return { ...DEFAULT_LOOK }
  return {
    theme: VALID_THEMES.includes(saved.theme as ThemeId) ? (saved.theme as ThemeId) : DEFAULT_LOOK.theme,
    surface: saved.surface === "minimal" ? "minimal" : "glass",
    bgType: saved.bgType === "image" ? "image" : "color",
    color: typeof saved.color === "string" && saved.color ? saved.color : DEFAULT_LOOK.color,
    image: typeof saved.image === "string" ? saved.image : "",
    blur: typeof saved.blur === "number" && Number.isFinite(saved.blur) ? Math.max(0, Math.min(24, saved.blur)) : DEFAULT_LOOK.blur,
    dim: typeof saved.dim === "number" && Number.isFinite(saved.dim) ? Math.max(0, Math.min(0.75, saved.dim)) : DEFAULT_LOOK.dim,
    accent: typeof saved.accent === "string" && saved.accent ? saved.accent : DEFAULT_LOOK.accent,
    text: saved.text === "light" || saved.text === "dark" ? saved.text : "auto",
  }
}

export function saveLook(next: Look): Look {
  Storage.set(LOOK_KEY, next)
  return next
}

export function patchLook(patch: Partial<Look>): Look {
  return saveLook({ ...getLook(), ...patch })
}

export function getWidgetDefaults(): WidgetDefaults {
  const saved = readRecord<WidgetDefaults>(DEFAULTS_KEY)
  return { ...DEFAULT_WIDGETS, ...(saved ?? {}) }
}

export function setWidgetDefault(family: Family, styleId: string): WidgetDefaults {
  const next = { ...getWidgetDefaults(), [family]: styleId }
  Storage.set(DEFAULTS_KEY, next)
  return next
}

export function getApiUrl(): string {
  return `http://127.0.0.1:${getPrefs().port}/mcp`
}

export function getApiSecret(): string {
  return Keychain.get(SECRET_KEY) || ""
}

export function saveSecret(value: string): void {
  const trimmed = value.trim()
  if (!trimmed) {
    if (getApiSecret() && !Keychain.remove(SECRET_KEY)) throw new Error("无法从钥匙串移除密钥")
    return
  }
  if (!Keychain.set(SECRET_KEY, trimmed)) throw new Error("无法将密钥保存到钥匙串")
}

// ────────────────────────────────────────────────────────────
// Secret-free configuration profile export / import
// ────────────────────────────────────────────────────────────
type ExportedProfile = {
  schema: 2
  app: "loon-panel-plus"
  prefs: Omit<Prefs, "style">
  look: Omit<Look, "image">
  defaults: WidgetDefaults
}

export function exportConfigProfile(): string {
  const { style: _legacy, ...prefs } = getPrefs()
  const { image: _localPhoto, ...look } = getLook()
  const profile: ExportedProfile = {
    schema: 2,
    app: "loon-panel-plus",
    prefs,
    look,
    defaults: getWidgetDefaults(),
  }
  return JSON.stringify(profile, null, 2)
}

export function importConfigProfile(raw: string): { prefs: Prefs; look: Look; defaults: WidgetDefaults } {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw.trim())
  } catch {
    throw new Error("剪贴板内容不是有效的 JSON 配置")
  }
  if (!parsed || typeof parsed !== "object") throw new Error("配置格式无效")
  const obj = parsed as Record<string, unknown>
  if (obj.app !== "loon-panel-plus" || obj.schema !== 2) throw new Error("未识别到 Loon Panel Plus v2 配置档")

  const pIn = (obj.prefs && typeof obj.prefs === "object" ? obj.prefs : {}) as Partial<Prefs>
  if (pIn.port !== undefined && (!Number.isInteger(pIn.port) || pIn.port < 1 || pIn.port > 65535)) {
    throw new Error("配置中的端口无效")
  }
  const nextPrefs = patchPrefs({
    port: pIn.port ?? DEFAULT_PREFS.port,
    main: typeof pIn.main === "string" ? pIn.main.trim() : "",
    groups: Array.isArray(pIn.groups) ? pIn.groups.filter((g): g is string => typeof g === "string" && !!g.trim()).slice(0, 40) : [],
    monitor: typeof pIn.monitor === "string" ? pIn.monitor.trim() : "",
    refresh: VALID_REFRESH.includes(pIn.refresh as 15 | 30 | 60 | 120) ? (pIn.refresh as 15 | 30 | 60 | 120) : DEFAULT_PREFS.refresh,
    confirmSwitch: typeof pIn.confirmSwitch === "boolean" ? pIn.confirmSwitch : DEFAULT_PREFS.confirmSwitch,
    alerts: {
      usage: typeof pIn.alerts?.usage === "boolean" ? pIn.alerts.usage : DEFAULT_PREFS.alerts.usage,
      runout: typeof pIn.alerts?.runout === "boolean" ? pIn.alerts.runout : DEFAULT_PREFS.alerts.runout,
      expire: typeof pIn.alerts?.expire === "boolean" ? pIn.alerts.expire : DEFAULT_PREFS.alerts.expire,
    },
  })

  const lIn = (obj.look && typeof obj.look === "object" ? obj.look : {}) as Partial<Look>
  const safeHex = (v: unknown, fallback: Color): Color =>
    typeof v === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v.trim()) ? v.trim() : fallback
  const nextLook = patchLook({
    theme: VALID_THEMES.includes(lIn.theme as ThemeId) ? (lIn.theme as ThemeId) : DEFAULT_LOOK.theme,
    surface: lIn.surface === "minimal" ? "minimal" : "glass",
    bgType: "color",
    color: safeHex(lIn.color, DEFAULT_LOOK.color),
    blur: typeof lIn.blur === "number" && Number.isFinite(lIn.blur) ? Math.max(0, Math.min(24, lIn.blur)) : DEFAULT_LOOK.blur,
    dim: typeof lIn.dim === "number" && Number.isFinite(lIn.dim) ? Math.max(0, Math.min(0.75, lIn.dim)) : DEFAULT_LOOK.dim,
    accent: safeHex(lIn.accent, DEFAULT_LOOK.accent),
    text: lIn.text === "light" || lIn.text === "dark" ? lIn.text : "auto",
  })

  const dIn = (obj.defaults && typeof obj.defaults === "object" ? obj.defaults : {}) as Partial<WidgetDefaults>
  const currentDefaults = getWidgetDefaults()
  const nextDefaults: WidgetDefaults = { ...currentDefaults }
  for (const fam of Object.keys(DEFAULT_WIDGETS) as Family[]) {
    if (typeof dIn[fam] === "string" && dIn[fam]!.trim()) nextDefaults[fam] = dIn[fam]!.trim()
  }
  Storage.set(DEFAULTS_KEY, nextDefaults)
  return { prefs: nextPrefs, look: nextLook, defaults: nextDefaults }
}

// ────────────────────────────────────────────────────────────
// Formatting helpers
// ────────────────────────────────────────────────────────────
export function fmtBytes(value?: number, compact = false): string {
  if (value === undefined || !Number.isFinite(value) || value < 0) return "—"
  if (value === 0) return compact ? "0B" : "0 B"
  const units = compact ? ["B", "K", "M", "G", "T", "P"] : ["B", "KB", "MB", "GB", "TB", "PB"]
  let n = value
  let i = 0
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024
    i++
  }
  const digits = i === 0 ? 0 : n >= 100 ? 0 : n >= 10 ? 1 : 2
  const text = digits ? n.toFixed(digits).replace(/\.0+$/, "").replace(/(\.\d)0$/, "$1") : String(Math.round(n))
  return compact ? `${text}${units[i]}` : `${text} ${units[i]}`
}

export function fmtTime(t: number, withDate = false): string {
  const d = new Date(t)
  const pad = (v: number) => String(v).padStart(2, "0")
  const clock = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  return withDate ? `${d.getMonth() + 1}/${d.getDate()} ${clock}` : clock
}

export function fmtAgo(t: number): string {
  const diffMin = Math.max(0, Math.round((Date.now() - t) / 60_000))
  if (diffMin < 1) return "刚刚"
  if (diffMin < 60) return `${diffMin} 分钟前`
  if (diffMin < 60 * 24) return `${Math.round(diffMin / 60)} 小时前`
  const d = new Date(t)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

export function cleanNodeName(name: string): string {
  if (!name || name === "—") return "—"
  const stripped = name
    .replace(/^\[[^\]]*\]\s*/, "")
    .replace(/\s*[|｜丨│]\s*.*$/, "")
    .trim()
  return stripped || name
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}
