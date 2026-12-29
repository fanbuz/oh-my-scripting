import type { Color, DynamicShapeStyle } from "scripting"
import type { Look, ThemeId } from "./settings"

export type ColorPair = { light: string; dark: string }
export type Paint = Color | DynamicShapeStyle

export type PresetThemeId = Exclude<ThemeId, "custom">

export type ThemePreset = {
  id: PresetThemeId
  name: string
  tagline: string
  from: ColorPair
  to: ColorPair
  card: ColorPair
  cardStrong: ColorPair
  border: ColorPair
  ink: ColorPair
  muted: ColorPair
  subtle: ColorPair
  track: ColorPair
  accent: ColorPair
  accentSoft: ColorPair
  secondary: ColorPair
  ok: ColorPair
  warn: ColorPair
  bad: ColorPair
  swatch: string
}

export const THEME_PRESETS: Record<PresetThemeId, ThemePreset> = {
  glacier: {
    id: "glacier",
    name: "冰川",
    tagline: "清透冷灰与钴蓝遥测",
    from: { light: "#F2F6FC", dark: "#0F1826" },
    to: { light: "#E1ECF8", dark: "#17263B" },
    card: { light: "rgba(255,255,255,0.74)", dark: "rgba(255,255,255,0.08)" },
    cardStrong: { light: "rgba(255,255,255,0.92)", dark: "rgba(255,255,255,0.13)" },
    border: { light: "rgba(18,52,96,0.09)", dark: "rgba(180,214,255,0.14)" },
    ink: { light: "#102136", dark: "#EEF5FF" },
    muted: { light: "#435A75", dark: "#9DB6D4" },
    subtle: { light: "#69819E", dark: "#6F89A8" },
    track: { light: "rgba(16,33,54,0.10)", dark: "rgba(255,255,255,0.14)" },
    accent: { light: "#0B6BCB", dark: "#5CC4FF" },
    accentSoft: { light: "rgba(11,107,203,0.13)", dark: "rgba(92,196,255,0.18)" },
    secondary: { light: "#0C7D76", dark: "#5BE0CE" },
    ok: { light: "#147A42", dark: "#4CE08A" },
    warn: { light: "#B85E00", dark: "#FFB347" },
    bad: { light: "#C62839", dark: "#FF6B78" },
    swatch: "#0B6BCB",
  },
  tide: {
    id: "tide",
    name: "沧海",
    tagline: "清润海青与潮汐光感",
    from: { light: "#ECF8F6", dark: "#0C1F21" },
    to: { light: "#D7EFEA", dark: "#133135" },
    card: { light: "rgba(255,255,255,0.72)", dark: "rgba(255,255,255,0.08)" },
    cardStrong: { light: "rgba(255,255,255,0.90)", dark: "rgba(255,255,255,0.13)" },
    border: { light: "rgba(8,88,80,0.10)", dark: "rgba(120,235,220,0.14)" },
    ink: { light: "#0B2E2B", dark: "#E9FBF8" },
    muted: { light: "#35635E", dark: "#91CBC3" },
    subtle: { light: "#5D8A84", dark: "#649D96" },
    track: { light: "rgba(11,46,43,0.10)", dark: "rgba(255,255,255,0.14)" },
    accent: { light: "#097A70", dark: "#4CE0CE" },
    accentSoft: { light: "rgba(9,122,112,0.14)", dark: "rgba(76,224,206,0.18)" },
    secondary: { light: "#1B68B8", dark: "#76BAFF" },
    ok: { light: "#147A42", dark: "#52E396" },
    warn: { light: "#B55D00", dark: "#FFB54F" },
    bad: { light: "#C5293B", dark: "#FF6F7D" },
    swatch: "#097A70",
  },
  obsidian: {
    id: "obsidian",
    name: "曜石",
    tagline: "全天候深色精密仪表盘",
    from: { light: "#12151C", dark: "#0E1016" },
    to: { light: "#1C212E", dark: "#171B26" },
    card: { light: "rgba(255,255,255,0.08)", dark: "rgba(255,255,255,0.07)" },
    cardStrong: { light: "rgba(255,255,255,0.13)", dark: "rgba(255,255,255,0.12)" },
    border: { light: "rgba(255,255,255,0.12)", dark: "rgba(255,255,255,0.11)" },
    ink: { light: "#F2F5FA", dark: "#F2F5FA" },
    muted: { light: "#A3B0C2", dark: "#A3B0C2" },
    subtle: { light: "#738096", dark: "#738096" },
    track: { light: "rgba(255,255,255,0.14)", dark: "rgba(255,255,255,0.14)" },
    accent: { light: "#5CE0CE", dark: "#5CE0CE" },
    accentSoft: { light: "rgba(92,224,206,0.18)", dark: "rgba(92,224,206,0.18)" },
    secondary: { light: "#70B5FF", dark: "#70B5FF" },
    ok: { light: "#4CE08A", dark: "#4CE08A" },
    warn: { light: "#FFB347", dark: "#FFB347" },
    bad: { light: "#FF6B78", dark: "#FF6B78" },
    swatch: "#1C212E",
  },
  dawn: {
    id: "dawn",
    name: "晨岚",
    tagline: "暖纸质感与琥珀刻度",
    from: { light: "#FBF6EE", dark: "#231B14" },
    to: { light: "#F2E4D1", dark: "#31251B" },
    card: { light: "rgba(255,255,255,0.72)", dark: "rgba(255,255,255,0.08)" },
    cardStrong: { light: "rgba(255,255,255,0.92)", dark: "rgba(255,255,255,0.13)" },
    border: { light: "rgba(110,64,22,0.10)", dark: "rgba(255,205,155,0.14)" },
    ink: { light: "#301E10", dark: "#FDF2E6" },
    muted: { light: "#6E5038", dark: "#D8B99B" },
    subtle: { light: "#947458", dark: "#A6886D" },
    track: { light: "rgba(48,30,16,0.10)", dark: "rgba(255,255,255,0.14)" },
    accent: { light: "#B85318", dark: "#FFAC60" },
    accentSoft: { light: "rgba(184,83,24,0.13)", dark: "rgba(255,172,96,0.18)" },
    secondary: { light: "#1D736B", dark: "#5ED6C6" },
    ok: { light: "#1A7B40", dark: "#57DF8E" },
    warn: { light: "#B85C00", dark: "#FFC05C" },
    bad: { light: "#C42938", dark: "#FF707C" },
    swatch: "#B85318",
  },
  iris: {
    id: "iris",
    name: "鸢尾",
    tagline: "暮色靛蓝与星云微光",
    from: { light: "#F3F1FC", dark: "#161328" },
    to: { light: "#E5E0FA", dark: "#231E3E" },
    card: { light: "rgba(255,255,255,0.74)", dark: "rgba(255,255,255,0.08)" },
    cardStrong: { light: "rgba(255,255,255,0.92)", dark: "rgba(255,255,255,0.13)" },
    border: { light: "rgba(70,52,168,0.10)", dark: "rgba(182,172,255,0.15)" },
    ink: { light: "#1D1640", dark: "#F3F0FF" },
    muted: { light: "#50467A", dark: "#B6AEDB" },
    subtle: { light: "#776EA0", dark: "#847CAD" },
    track: { light: "rgba(29,22,64,0.10)", dark: "rgba(255,255,255,0.14)" },
    accent: { light: "#5B46E8", dark: "#A99BFF" },
    accentSoft: { light: "rgba(91,70,232,0.13)", dark: "rgba(169,155,255,0.20)" },
    secondary: { light: "#0D7D8C", dark: "#63DBEC" },
    ok: { light: "#167B43", dark: "#52DF8F" },
    warn: { light: "#B75E00", dark: "#FFB44E" },
    bad: { light: "#C52A44", dark: "#FF6E84" },
    swatch: "#5B46E8",
  },
  system: {
    id: "system",
    name: "素净",
    tagline: "贴合原生 iOS 的极简白黑",
    from: { light: "#F5F6F9", dark: "#17181C" },
    to: { light: "#ECEDF2", dark: "#1F2127" },
    card: { light: "rgba(255,255,255,0.88)", dark: "rgba(255,255,255,0.08)" },
    cardStrong: { light: "#FFFFFF", dark: "rgba(255,255,255,0.13)" },
    border: { light: "rgba(0,0,0,0.07)", dark: "rgba(255,255,255,0.11)" },
    ink: { light: "#18191C", dark: "#F4F5F7" },
    muted: { light: "#5C5F66", dark: "#A1A6B0" },
    subtle: { light: "#858992", dark: "#727782" },
    track: { light: "rgba(0,0,0,0.09)", dark: "rgba(255,255,255,0.15)" },
    accent: { light: "#007AFF", dark: "#4DA3FF" },
    accentSoft: { light: "rgba(0,122,255,0.12)", dark: "rgba(77,163,255,0.18)" },
    secondary: { light: "#0B8075", dark: "#55D6C7" },
    ok: { light: "#1A7F37", dark: "#30D158" },
    warn: { light: "#B25000", dark: "#FF9F0A" },
    bad: { light: "#C62839", dark: "#FF453A" },
    swatch: "#007AFF",
  },
}

export const THEME_LIST: ThemePreset[] = [
  THEME_PRESETS.glacier,
  THEME_PRESETS.tide,
  THEME_PRESETS.obsidian,
  THEME_PRESETS.dawn,
  THEME_PRESETS.iris,
  THEME_PRESETS.system,
]

export type ResolvedTheme = {
  id: ThemeId
  clear: boolean
  minimal: boolean
  from: ColorPair
  to: ColorPair
  card: Paint
  cardStrong: Paint
  border: Paint
  ink: Paint
  muted: Paint
  subtle: Paint
  track: Paint
  trackPair: ColorPair
  accent: Paint
  accentHex: ColorPair
  accentSoft: Paint
  secondary: Paint
  ok: Paint
  okHex: ColorPair
  warn: Paint
  warnHex: ColorPair
  bad: Paint
  badHex: ColorPair
  image?: { path: string; blur: number; dim: number }
  solidBg?: Color
}

export function luminance(color: string): number {
  let r = 0
  let g = 0
  let b = 0
  const hex = color.match(/^#([0-9a-f]{6}|[0-9a-f]{3})$/i)
  const rgb = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i)
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].split("").map((c) => c + c).join("") : hex[1]
    r = parseInt(h.slice(0, 2), 16)
    g = parseInt(h.slice(2, 4), 16)
    b = parseInt(h.slice(4, 6), 16)
  } else if (rgb) {
    r = Number(rgb[1])
    g = Number(rgb[2])
    b = Number(rgb[3])
  }
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255
}

export function withAlpha(color: string, alpha: number): string {
  const hex = color.match(/^#([0-9a-f]{6}|[0-9a-f]{3})$/i)
  const rgb = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i)
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].split("").map((c) => c + c).join("") : hex[1]
    return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${alpha})`
  }
  if (rgb) return `rgba(${Number(rgb[1])},${Number(rgb[2])},${Number(rgb[3])},${alpha})`
  return color
}

export function gradientFill(from: ColorPair, to: ColorPair): DynamicShapeStyle {
  const make = (scheme: "light" | "dark") => ({
    gradient: [
      { color: from[scheme], location: 0 },
      { color: to[scheme], location: 1 },
    ],
    startPoint: { x: 0, y: 0 },
    endPoint: { x: 1, y: 1 },
  })
  return { light: make("light"), dark: make("dark") } as unknown as DynamicShapeStyle
}

export function barFill(fill: ColorPair, track: ColorPair, ratio: number): DynamicShapeStyle {
  const p = Math.max(0, Math.min(1, ratio))
  const make = (scheme: "light" | "dark") => ({
    gradient: [
      { color: fill[scheme], location: 0 },
      { color: fill[scheme], location: p },
      { color: track[scheme], location: p },
      { color: track[scheme], location: 1 },
    ],
    startPoint: { x: 0, y: 0.5 },
    endPoint: { x: 1, y: 0.5 },
  })
  return { light: make("light"), dark: make("dark") } as unknown as DynamicShapeStyle
}

export function resolveTheme(look: Look, isClear = false): ResolvedTheme {
  const minimal = look.surface === "minimal"
  if (isClear) {
    const trackPair = { light: "rgba(120,120,128,0.22)", dark: "rgba(255,255,255,0.22)" }
    const accentHex = { light: "#0A84FF", dark: "#64D2FF" }
    const okHex = { light: "#30D158", dark: "#30D158" }
    const warnHex = { light: "#FF9F0A", dark: "#FF9F0A" }
    const badHex = { light: "#FF453A", dark: "#FF453A" }
    return {
      id: look.theme,
      clear: true,
      minimal,
      from: { light: "rgba(0,0,0,0)", dark: "rgba(0,0,0,0)" },
      to: { light: "rgba(0,0,0,0)", dark: "rgba(0,0,0,0)" },
      card: { light: "rgba(255,255,255,0.16)", dark: "rgba(255,255,255,0.12)" },
      cardStrong: { light: "rgba(255,255,255,0.24)", dark: "rgba(255,255,255,0.18)" },
      border: { light: "rgba(255,255,255,0.22)", dark: "rgba(255,255,255,0.18)" },
      ink: "label",
      muted: "secondaryLabel",
      subtle: "tertiaryLabel",
      track: trackPair,
      trackPair,
      accent: "accentColor",
      accentHex,
      accentSoft: { light: "rgba(10,132,255,0.18)", dark: "rgba(100,210,255,0.20)" },
      secondary: "systemTeal",
      ok: "systemGreen",
      okHex,
      warn: "systemOrange",
      warnHex,
      bad: "systemRed",
      badHex,
    }
  }

  if (look.theme === "custom") {
    const image = look.bgType === "image" && look.image ? { path: look.image, blur: look.blur, dim: look.dim } : undefined
    const lightInk = look.text === "light" ? true : look.text === "dark" ? false : Boolean(image) || luminance(look.color) < 0.54
    const inkHex = lightInk ? "#F5F7FA" : "#121720"
    const mutedHex = withAlpha(inkHex, lightInk ? 0.76 : 0.66)
    const subtleHex = withAlpha(inkHex, lightInk ? 0.54 : 0.48)
    const trackHex = lightInk ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.10)"
    const cardHex = minimal
      ? lightInk
        ? "rgba(255,255,255,0.06)"
        : "rgba(0,0,0,0.04)"
      : lightInk
        ? "rgba(255,255,255,0.13)"
        : "rgba(255,255,255,0.68)"
    const cardStrongHex = lightInk ? "rgba(255,255,255,0.19)" : "rgba(255,255,255,0.86)"
    const borderHex = lightInk ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.09)"
    const okHex = { light: lightInk ? "#52E396" : "#157A42", dark: lightInk ? "#52E396" : "#157A42" }
    const warnHex = { light: lightInk ? "#FFB54F" : "#B55D00", dark: lightInk ? "#FFB54F" : "#B55D00" }
    const badHex = { light: lightInk ? "#FF6F7D" : "#C62839", dark: lightInk ? "#FF6F7D" : "#C62839" }
    const accentHex = { light: look.accent, dark: look.accent }
    const bgHex = image ? "#0F131A" : look.color
    return {
      id: "custom",
      clear: false,
      minimal,
      from: { light: bgHex, dark: bgHex },
      to: { light: bgHex, dark: bgHex },
      card: cardHex,
      cardStrong: cardStrongHex,
      border: borderHex,
      ink: inkHex,
      muted: mutedHex,
      subtle: subtleHex,
      track: trackHex,
      trackPair: { light: trackHex, dark: trackHex },
      accent: look.accent,
      accentHex,
      accentSoft: withAlpha(look.accent, lightInk ? 0.24 : 0.14),
      secondary: look.accent,
      ok: okHex.light,
      okHex,
      warn: warnHex.light,
      warnHex,
      bad: badHex.light,
      badHex,
      image,
      solidBg: bgHex,
    }
  }

  const preset = THEME_PRESETS[look.theme] ?? THEME_PRESETS.glacier
  const card = minimal
    ? { light: "rgba(255,255,255,0.34)", dark: "rgba(255,255,255,0.04)" }
    : preset.card
  return {
    id: preset.id,
    clear: false,
    minimal,
    from: preset.from,
    to: preset.to,
    card,
    cardStrong: preset.cardStrong,
    border: preset.border,
    ink: preset.ink,
    muted: preset.muted,
    subtle: preset.subtle,
    track: preset.track,
    trackPair: preset.track,
    accent: preset.accent,
    accentHex: preset.accent,
    accentSoft: preset.accentSoft,
    secondary: preset.secondary,
    ok: preset.ok,
    okHex: preset.ok,
    warn: preset.warn,
    warnHex: preset.warn,
    bad: preset.bad,
    badHex: preset.bad,
  }
}

export function heroPaletteForMode(mode: number, stale: boolean, theme: ResolvedTheme): {
  from: ColorPair
  to: ColorPair
  ink: ColorPair
  muted: ColorPair
  badgeBg: ColorPair
  badgeFg: ColorPair
  watermark: string
} {
  if (stale || mode < 0) {
    return {
      from: { light: "#FCF2E3", dark: "#2C2114" },
      to: { light: "#F7DFC0", dark: "#3A2B18" },
      ink: { light: "#5C3100", dark: "#FFD494" },
      muted: { light: "#7C4C18", dark: "#E2BA84" },
      badgeBg: { light: "rgba(184,94,0,0.14)", dark: "rgba(255,179,71,0.20)" },
      badgeFg: { light: "#9E4F00", dark: "#FFC36D" },
      watermark: "exclamationmark.triangle.fill",
    }
  }
  if (mode === 0) {
    return {
      from: { light: "#E8F7EE", dark: "#11281D" },
      to: { light: "#D0EEDB", dark: "#193A2B" },
      ink: { light: "#0D5229", dark: "#79EAA4" },
      muted: { light: "#2B6A44", dark: "#A0D7B5" },
      badgeBg: { light: "rgba(20,122,66,0.14)", dark: "rgba(76,224,138,0.20)" },
      badgeFg: { light: "#116636", dark: "#6BE69D" },
      watermark: "paperplane.fill",
    }
  }
  if (mode === 2) {
    return {
      from: { light: "#EEF0FE", dark: "#171834" },
      to: { light: "#DCE0FD", dark: "#22244C" },
      ink: { light: "#252B7A", dark: "#B7C0FF" },
      muted: { light: "#474E96", dark: "#9AA4E6" },
      badgeBg: { light: "rgba(76,84,214,0.14)", dark: "rgba(147,158,255,0.22)" },
      badgeFg: { light: "#3C44BA", dark: "#AEB7FF" },
      watermark: "globe",
    }
  }
  return {
    from: theme.from,
    to: theme.to,
    ink: typeof theme.ink === "string" ? { light: theme.ink, dark: theme.ink } : (theme.ink as ColorPair),
    muted: typeof theme.muted === "string" ? { light: theme.muted, dark: theme.muted } : (theme.muted as ColorPair),
    badgeBg: typeof theme.accentSoft === "string" ? { light: theme.accentSoft, dark: theme.accentSoft } : (theme.accentSoft as ColorPair),
    badgeFg: theme.accentHex,
    watermark: "arrow.triangle.branch",
  }
}

export function latencyTone(ms: number | undefined, ok: boolean | undefined, theme: ResolvedTheme): { paint: Paint; pair: ColorPair } {
  if (ms === undefined || ok === undefined) return { paint: theme.subtle, pair: { light: "#7E8896", dark: "#7E8896" } }
  if (!ok || ms >= 650) return { paint: theme.bad, pair: theme.badHex }
  if (ms >= 260) return { paint: theme.warn, pair: theme.warnHex }
  return { paint: theme.ok, pair: theme.okHex }
}

export function usageTone(ratio: number, theme: ResolvedTheme): { paint: Paint; pair: ColorPair } {
  if (ratio >= 0.85) return { paint: theme.bad, pair: theme.badHex }
  if (ratio >= 0.6) return { paint: theme.warn, pair: theme.warnHex }
  return { paint: theme.ok, pair: theme.okHex }
}
