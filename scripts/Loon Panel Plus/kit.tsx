import {
  Button,
  Capsule,
  Circle,
  Device,
  HStack,
  Image,
  NavigationLink,
  Picker,
  Rectangle,
  RoundedRectangle,
  ScrollView,
  Spacer,
  Text,
  Toggle,
  VStack,
  ZStack,
} from "scripting"
import type { Color } from "scripting"
import { barFill, ColorPair, Paint, ResolvedTheme, withAlpha } from "./theme"

const MAJOR_IOS = Number(((Device as { systemVersion?: string })?.systemVersion || "18").split(".")[0]) || 18
export const HAS_LIQUID_GLASS = MAJOR_IOS >= 26
export const CARD_RADIUS = HAS_LIQUID_GLASS ? 22 : 16
export const PAGE_MARGIN = HAS_LIQUID_GLASS ? 18 : 16

const APP_BG: Color = "systemGroupedBackground"
const APP_CARD: Color = "secondarySystemGroupedBackground"
const APP_SEP: Color = "separator"

// ────────────────────────────────────────────────────────────
// Telemetry visual primitives (shared by App & Widgets)
// ────────────────────────────────────────────────────────────
export function MetricReadout({
  value,
  size,
  color,
  weight = "bold",
  accentable = false,
}: {
  value: string | number
  size: number
  color?: Paint
  weight?: "medium" | "semibold" | "bold"
  accentable?: boolean
}) {
  return (
    <Text
      font={size}
      fontWeight={weight}
      fontDesign="rounded"
      monospacedDigit
      lineLimit={1}
      minScaleFactor={0.55}
      foregroundStyle={color}
      widgetAccentable={accentable || undefined}
    >
      {String(value)}
    </Text>
  )
}

export function StatusDot({ color, size = 6 }: { color: Paint; size?: number }) {
  return <Circle fill={color} frame={{ width: size, height: size }} />
}

export function StatusPill({
  text,
  icon,
  fg,
  bg,
  font = 10,
}: {
  text: string
  icon?: string
  fg: Paint
  bg: Paint
  font?: number
}) {
  return (
    <HStack spacing={3} padding={{ horizontal: 7, vertical: 3 }} background={<Capsule fill={bg} />}>
      {icon ? <Image systemName={icon} font={Math.max(8, font - 1)} fontWeight="semibold" foregroundStyle={fg} /> : null}
      <Text font={font} fontWeight="semibold" foregroundStyle={fg} lineLimit={1} minScaleFactor={0.75}>
        {text}
      </Text>
    </HStack>
  )
}

export function MeterBar({
  ratio,
  fill,
  track,
  height = 5,
}: {
  ratio: number
  fill: ColorPair
  track: ColorPair
  height?: number
}) {
  return <Capsule fill={barFill(fill, track, ratio)} frame={{ maxWidth: "infinity", height }} />
}

export function ArcGauge({
  ratio,
  size,
  line,
  stroke,
  track,
  children,
}: {
  ratio: number
  size: number
  line: number
  stroke: Paint
  track: Paint
  children?: any
}) {
  const clamped = Math.max(0, Math.min(1, ratio))
  return (
    <ZStack frame={{ width: size + line, height: size + line }}>
      <Circle stroke={{ shapeStyle: track, strokeStyle: { lineWidth: line } }} frame={{ width: size, height: size }} />
      {clamped > 0 ? (
        <Circle
          trim={{ from: 0, to: clamped }}
          stroke={{ shapeStyle: stroke, strokeStyle: { lineWidth: line, lineCap: "round" } }}
          rotationEffect={-90}
          frame={{ width: size, height: size }}
        />
      ) : null}
      {children}
    </ZStack>
  )
}

export function SparkBars({
  points,
  theme,
  height = 20,
  width,
  count = 14,
  monoAccent = false,
}: {
  points?: number[]
  theme: ResolvedTheme
  height?: number
  width?: number
  count?: number
  monoAccent?: boolean
}) {
  const raw = (points ?? []).slice(-count)
  const valid = raw.filter((v) => v > 0)
  const peak = Math.max(1, ...valid)
  const slots: (number | null)[] = width ? raw : [...Array(Math.max(0, count - raw.length)).fill(null), ...raw]
  return (
    <HStack
      alignment="bottom"
      spacing={2}
      frame={width ? { width, height, alignment: "bottomTrailing" } : { maxWidth: "infinity", height, alignment: "bottomTrailing" }}
    >
      {slots.map((v, idx) => {
        if (v === null) {
          return <RoundedRectangle key={idx} cornerRadius={1.5} fill={theme.track} frame={{ maxWidth: "infinity", height: 2 }} />
        }
        const fail = v < 0
        const barColor = fail ? theme.bad : monoAccent ? theme.accent : v >= 650 ? theme.bad : v >= 260 ? theme.warn : theme.ok
        const barH = fail ? height : Math.max(3, Math.round((v / peak) * height))
        return (
          <RoundedRectangle
            key={idx}
            cornerRadius={2}
            fill={barColor}
            opacity={idx === slots.length - 1 || fail ? 1 : 0.72}
            frame={{ maxWidth: "infinity", height: barH }}
          />
        )
      })}
    </HStack>
  )
}

export function UptimeStrip({
  points,
  theme,
  height = 5,
  count = 14,
}: {
  points?: number[]
  theme: ResolvedTheme
  height?: number
  count?: number
}) {
  const list = (points ?? []).slice(-count)
  const slots: (number | null)[] = [...Array(Math.max(0, count - list.length)).fill(null), ...list]
  return (
    <HStack spacing={2} frame={{ maxWidth: "infinity", height }}>
      {slots.map((v, i) => (
        <RoundedRectangle
          key={i}
          cornerRadius={1.5}
          fill={v === null ? theme.track : v < 0 ? theme.bad : v >= 650 ? theme.bad : v >= 260 ? theme.warn : theme.ok}
          frame={{ maxWidth: "infinity", height }}
        />
      ))}
    </HStack>
  )
}

export function DailyChart({
  values,
  theme,
  height = 56,
  spacing = 3,
  avg,
  highlightPeak = false,
}: {
  values: (number | null)[]
  theme: ResolvedTheme
  height?: number
  spacing?: number
  avg?: number
  highlightPeak?: boolean
}) {
  const max = Math.max(1, ...values.map((v) => v ?? 0))
  let highlightIndex = values.length - 1
  if (highlightPeak) {
    let best = -1
    values.forEach((v, idx) => {
      if ((v ?? -1) > best) {
        best = v ?? -1
        highlightIndex = idx
      }
    })
  }
  const bars = (
    <HStack alignment="bottom" spacing={spacing} frame={{ maxWidth: "infinity", height, alignment: "bottom" }}>
      {values.map((v, idx) => (
        <RoundedRectangle
          key={idx}
          cornerRadius={2}
          fill={v === null ? theme.track : idx === highlightIndex ? theme.accent : theme.secondary}
          opacity={v === null ? 1 : idx === highlightIndex ? 1 : 0.48}
          frame={{ maxWidth: "infinity", height: v === null ? 2 : Math.max(3, Math.round((v / max) * height)) }}
        />
      ))}
    </HStack>
  )
  if (!avg || avg <= 0) return bars
  const offset = Math.min(height - 2, Math.max(2, Math.round((avg / max) * height)))
  return (
    <ZStack frame={{ maxWidth: "infinity", height }}>
      {bars}
      <VStack spacing={0} frame={{ maxWidth: "infinity", height }}>
        <Spacer minLength={0} />
        <Rectangle fill={theme.subtle} opacity={0.55} frame={{ maxWidth: "infinity", height: 0.5 }} />
        <VStack frame={{ height: offset }} />
      </VStack>
    </ZStack>
  )
}

// ────────────────────────────────────────────────────────────
// App-level editorial iOS layout kit
// ────────────────────────────────────────────────────────────
export function AppPage({
  title,
  large = false,
  toolbar,
  toast,
  onToastDismiss,
  refreshable,
  sheet,
  children,
}: {
  title: string
  large?: boolean
  toolbar?: any
  toast?: string
  onToastDismiss?: () => void
  refreshable?: () => Promise<void>
  sheet?: { isPresented: boolean; onChanged: (v: boolean) => void; content: any }
  children?: any
}) {
  return (
    <ScrollView
      navigationTitle={title}
      navigationBarTitleDisplayMode={large ? "large" : "inline"}
      toolbar={toolbar}
      refreshable={refreshable}
      toast={toast ? { isPresented: true, onChanged: (v: boolean) => !v && onToastDismiss?.(), message: toast } : undefined}
      sheet={sheet}
      background={<Rectangle fill={APP_BG} ignoresSafeArea />}
    >
      <VStack alignment="leading" spacing={18} padding={{ horizontal: PAGE_MARGIN, vertical: 12 }}>
        {children}
      </VStack>
    </ScrollView>
  )
}

export function SurfaceCard({
  padding = 14,
  radius = CARD_RADIUS,
  minHeight,
  fill = APP_CARD,
  border,
  children,
}: {
  padding?: number | { horizontal?: number; vertical?: number; top?: number; bottom?: number; leading?: number; trailing?: number }
  radius?: number
  minHeight?: number
  fill?: Paint
  border?: Paint
  children?: any
}) {
  return (
    <VStack
      alignment="leading"
      spacing={0}
      padding={padding}
      frame={{ maxWidth: "infinity", minHeight, alignment: "topLeading" }}
      background={<RoundedRectangle cornerRadius={radius} style="continuous" fill={fill} />}
      overlay={border ? <RoundedRectangle cornerRadius={radius} style="continuous" stroke={{ shapeStyle: border, strokeStyle: { lineWidth: 0.5 } }} /> : undefined}
    >
      {children}
    </VStack>
  )
}

export function SectionHeader({ title, trailing }: { title: string; trailing?: any }) {
  return (
    <HStack alignment="firstTextBaseline" padding={{ horizontal: 4 }}>
      <Text font={13} fontWeight="semibold" foregroundStyle="secondaryLabel">
        {title}
      </Text>
      <Spacer />
      {trailing}
    </HStack>
  )
}

export function SectionBlock({ title, note, trailing, children }: { title?: string; note?: string; trailing?: any; children?: any }) {
  return (
    <VStack alignment="leading" spacing={8}>
      {title ? <SectionHeader title={title} trailing={trailing} /> : null}
      {children}
      {note ? (
        <Text font={12} foregroundStyle="secondaryLabel" padding={{ horizontal: 6 }}>
          {note}
        </Text>
      ) : null}
    </VStack>
  )
}

export function BentoGrid({ columns = 2, spacing = 10, children }: { columns?: number; spacing?: number; children?: any }) {
  const flat = (Array.isArray(children) ? children : [children]).flat().filter(Boolean)
  const rows: any[][] = []
  for (let i = 0; i < flat.length; i += columns) rows.push(flat.slice(i, i + columns))
  return (
    <VStack spacing={spacing}>
      {rows.map((row, rIdx) => (
        <HStack key={rIdx} spacing={spacing} alignment="top">
          {row.map((cell, cIdx) => (
            <VStack key={cIdx} frame={{ maxWidth: "infinity" }}>
              {cell}
            </VStack>
          ))}
          {row.length < columns
            ? Array.from({ length: columns - row.length }, (_, k) => <VStack key={`pad-${k}`} frame={{ maxWidth: "infinity" }} />)
            : null}
        </HStack>
      ))}
    </VStack>
  )
}

export function IconBadge({
  icon,
  color = "#0B6BCB",
  size = 30,
}: {
  icon: string
  color?: string
  size?: number
}) {
  return (
    <ZStack
      frame={{ width: size, height: size }}
      background={<RoundedRectangle cornerRadius={size * 0.28} style="continuous" fill={withAlpha(color, 0.14)} />}
    >
      <Image systemName={icon} font={Math.round(size * 0.48)} fontWeight="semibold" foregroundStyle={color} />
    </ZStack>
  )
}

export function CardGroup({ title, note, trailing, children }: { title?: string; note?: string; trailing?: any; children?: any }) {
  const rows = (Array.isArray(children) ? children : [children]).flat().filter(Boolean)
  if (!rows.length) return null
  return (
    <SectionBlock title={title} note={note} trailing={trailing}>
      <SurfaceCard padding={0}>
        {rows.flatMap((row, idx) =>
          idx ? [<Rectangle key={`sep-${idx}`} fill={APP_SEP} frame={{ height: 0.5 }} padding={{ leading: 56 }} />, row] : [row],
        )}
      </SurfaceCard>
    </SectionBlock>
  )
}

type RowBase = { icon: string; color?: string; title: string; subtitle?: string }

function RowShell({ icon, color, title, subtitle, children }: RowBase & { children?: any }) {
  return (
    <HStack spacing={12} padding={{ horizontal: 14, vertical: 11 }} frame={{ maxWidth: "infinity", minHeight: 48 }} contentShape="rect">
      <IconBadge icon={icon} color={color} />
      <VStack alignment="leading" spacing={2}>
        <Text font={15} fontWeight="medium" foregroundStyle="label" lineLimit={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text font={12} foregroundStyle="secondaryLabel" lineLimit={2}>
            {subtitle}
          </Text>
        ) : null}
      </VStack>
      <Spacer minLength={8} />
      {children}
    </HStack>
  )
}

export function InfoRow({ value, valueColor, ...base }: RowBase & { value?: string; valueColor?: Paint }) {
  return (
    <RowShell {...base}>
      {value ? (
        <Text font={14} foregroundStyle={valueColor ?? "secondaryLabel"} monospacedDigit lineLimit={1} minScaleFactor={0.75}>
          {value}
        </Text>
      ) : null}
    </RowShell>
  )
}

export function ActionRow({
  value,
  valueColor,
  action,
  disabled,
  chevron = false,
  ...base
}: RowBase & { value?: string; valueColor?: Paint; action: () => void; disabled?: boolean; chevron?: boolean }) {
  return (
    <Button action={action} buttonStyle="plain" disabled={disabled}>
      <RowShell {...base}>
        {value ? (
          <Text font={14} foregroundStyle={valueColor ?? "secondaryLabel"} monospacedDigit lineLimit={1} minScaleFactor={0.75}>
            {value}
          </Text>
        ) : null}
        {chevron ? <Image systemName="chevron.right" font={12} fontWeight="semibold" foregroundStyle="tertiaryLabel" /> : null}
      </RowShell>
    </Button>
  )
}

export function NavRow({
  value,
  valueColor,
  destination,
  ...base
}: RowBase & { value?: string; valueColor?: Paint; destination: any }) {
  return (
    <NavigationLink destination={destination} buttonStyle="plain">
      <RowShell {...base}>
        {value ? (
          <Text font={14} foregroundStyle={valueColor ?? "secondaryLabel"} monospacedDigit lineLimit={1} minScaleFactor={0.75}>
            {value}
          </Text>
        ) : null}
        <Image systemName="chevron.right" font={12} fontWeight="semibold" foregroundStyle="tertiaryLabel" />
      </RowShell>
    </NavigationLink>
  )
}

export function ToggleRow({
  value,
  onChanged,
  disabled,
  ...base
}: RowBase & { value: boolean; onChanged: (v: boolean) => void; disabled?: boolean }) {
  return (
    <RowShell {...base}>
      <Toggle title={base.title} labelsHidden value={value} onChanged={onChanged} disabled={disabled} />
    </RowShell>
  )
}

export function PickerRow<T extends string | number>({
  value,
  options,
  onChanged,
  disabled,
  ...base
}: RowBase & { value: T; options: [T, string][]; onChanged: (v: T) => void; disabled?: boolean }) {
  return (
    <RowShell {...base}>
      <Picker
        title={base.title}
        labelsHidden
        pickerStyle="menu"
        value={value}
        disabled={disabled}
        onChanged={(v: any) => onChanged(v as T)}
      >
        {options.map(([opt, text]) => (
          <Text key={String(opt)} tag={opt}>
            {text}
          </Text>
        ))}
      </Picker>
    </RowShell>
  )
}

export function QuickActionPill({
  icon,
  title,
  color = "#0B6BCB",
  action,
  disabled = false,
}: {
  icon: string
  title: string
  color?: string
  action: () => void
  disabled?: boolean
}) {
  return (
    <Button action={action} buttonStyle="plain" disabled={disabled} frame={{ maxWidth: "infinity" }}>
      <VStack
        spacing={6}
        padding={{ vertical: 11, horizontal: 6 }}
        frame={{ maxWidth: "infinity" }}
        background={<RoundedRectangle cornerRadius={16} style="continuous" fill={APP_CARD} />}
        opacity={disabled ? 0.45 : 1}
      >
        <IconBadge icon={icon} color={color} size={32} />
        <Text font={12} fontWeight="medium" foregroundStyle="label" lineLimit={1} minScaleFactor={0.8}>
          {title}
        </Text>
      </VStack>
    </Button>
  )
}

export function StatBentoTile({
  icon,
  label,
  value,
  sub,
  color = "#0B6BCB",
}: {
  icon: string
  label: string
  value: string
  sub?: string
  color?: string
}) {
  return (
    <SurfaceCard padding={13} minHeight={86}>
      <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity", alignment: "leading" }}>
        <HStack spacing={6}>
          <Image systemName={icon} font={11} fontWeight="semibold" foregroundStyle={color} />
          <Text font={12} foregroundStyle="secondaryLabel" lineLimit={1}>
            {label}
          </Text>
        </HStack>
        <MetricReadout value={value} size={20} color="label" weight="bold" />
        {sub ? (
          <Text font={11} foregroundStyle="secondaryLabel" lineLimit={1} minScaleFactor={0.8}>
            {sub}
          </Text>
        ) : null}
      </VStack>
    </SurfaceCard>
  )
}
