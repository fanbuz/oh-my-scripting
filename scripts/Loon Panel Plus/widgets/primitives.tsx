import { Button, Capsule, HStack, Image, Link, Rectangle, RoundedRectangle, Script, Spacer, Text, VStack, Widget, ZStack } from "scripting"
import { RefreshPanelIntent, SwitchModeIntent, SwitchRouteIntent, WidgetNavIntent } from "../app_intents"
import {
  ActionNote,
  activeGroup,
  getPickerPage,
  getWidgetFocus,
  Group,
  LoonData,
  modeInfo,
  modeLabel,
  NodeResult,
} from "../loon"
import { PlanView, PlansOverview } from "../plans"
import { chunk, cleanNodeName, Family, fmtTime, Look, Prefs } from "../settings"
import { gradientFill, latencyTone, Paint, ResolvedTheme } from "../theme"
import { SparkBars, StatusDot } from "../kit"

export type WidgetSize = "s" | "m" | "l"

export type WidgetCtx = {
  theme: ResolvedTheme
  look: Look
  family: Family
  size: WidgetSize
  inApp: boolean
  loon: LoonData | null
  loonErr: string
  plans: PlanView[]
  overview: PlansOverview
  prefs: Prefs
  note: ActionNote | null
}

const DEFAULT_PAD: Record<WidgetSize, number> = { s: 12, m: 13, l: 14 }

export function deepLink(params?: Record<string, string>): string {
  return Script.createRunURLScheme(Script.name, params)
}

export function activeNodeDetail(ctx: WidgetCtx): { group: string; node: string; res?: NodeResult } | undefined {
  const d = ctx.loon
  if (!d) return undefined
  if (d.mode === 0) return { group: "直连模式", node: "DIRECT" }
  const g = activeGroup(d, ctx.prefs)
  if (!g) return undefined
  return { group: g.name, node: g.leaf, res: g.gone ? undefined : d.nodes[g.leaf] }
}

export function latencyLabel(r?: NodeResult): string {
  if (!r) return "未测"
  return r.ok ? `${r.ms}ms` : "超时"
}

export function syncStamp(ctx: WidgetCtx): string {
  const d = ctx.loon
  if (!d) return "未连接"
  if (d.demo) return `演示 ${fmtTime(d.t)}`
  return d.stale ? `缓存 ${fmtTime(d.t)}` : fmtTime(d.t)
}

export function InteractiveTap({
  ctx,
  intent,
  children,
}: {
  ctx: WidgetCtx
  intent?: any
  children?: any
}) {
  if (ctx.inApp || !intent) return children
  return (
    <Button intent={intent} buttonStyle="plain">
      {children}
    </Button>
  )
}

function Backdrop({ ctx }: { ctx: WidgetCtx }) {
  const { theme, inApp } = ctx
  const fill = theme.solidBg ?? gradientFill(theme.from, theme.to)
  return (
    <ZStack
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      ignoresSafeArea={!inApp}
      background={inApp ? fill : undefined}
      widgetBackground={inApp ? undefined : fill}
      clipped
    >
      {theme.image ? <Image filePath={theme.image.path} resizable scaleToFill blur={theme.image.blur} /> : null}
      {theme.image && theme.image.dim > 0 ? <Rectangle fill={`rgba(0,0,0,${theme.image.dim})`} /> : null}
    </ZStack>
  )
}

export function WidgetCanvas({
  ctx,
  padding,
  spacing = 7,
  watermark,
  url,
  children,
}: {
  ctx: WidgetCtx
  padding?: number
  spacing?: number
  watermark?: string
  url?: string
  children?: any
}) {
  const { theme, inApp, size } = ctx
  const paintBackdrop = inApp || (!theme.clear && !Widget.isTransparentMode && !Widget.isBlurMode && !Widget.isTransparentBackground)
  const backdrop = paintBackdrop ? <Backdrop ctx={ctx} /> : undefined
  const pad = padding ?? DEFAULT_PAD[size]

  const content = (
    <ZStack alignment="bottomTrailing" frame={{ maxWidth: "infinity", maxHeight: "infinity" }} clipped>
      {watermark ? (
        <Image
          systemName={watermark}
          resizable
          scaleToFit
          frame={{ width: size === "s" ? 64 : 84, height: size === "s" ? 64 : 84 }}
          foregroundStyle={theme.accent}
          opacity={theme.clear ? 0.08 : 0.09}
          offset={{ x: 10, y: 12 }}
          accessibilityHidden
        />
      ) : null}
      <VStack
        alignment="leading"
        spacing={spacing}
        padding={pad}
        frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}
        widgetURL={inApp ? undefined : url}
      >
        {children}
      </VStack>
    </ZStack>
  )

  if (inApp) {
    return (
      <ZStack
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        background={backdrop}
        clipShape={{ type: "rect", cornerRadius: 22 }}
        overlay={<RoundedRectangle cornerRadius={22} stroke={{ shapeStyle: theme.border, strokeStyle: { lineWidth: 0.6 } }} />}
      >
        {content}
      </ZStack>
    )
  }
  return (
    <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }} background={backdrop}>
      {content}
    </ZStack>
  )
}

export function GlassTile({
  ctx,
  padding = { horizontal: 9, vertical: 6 },
  spacing = 2,
  radius = 12,
  fill,
  fillMaxHeight = false,
  children,
}: {
  ctx: WidgetCtx
  padding?: number | { horizontal?: number; vertical?: number }
  spacing?: number
  radius?: number
  fill?: Paint
  fillMaxHeight?: boolean
  children?: any
}) {
  const { theme } = ctx
  return (
    <VStack
      alignment="leading"
      spacing={spacing}
      padding={padding}
      frame={
        fillMaxHeight
          ? { maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }
          : { maxWidth: "infinity", alignment: "leading" }
      }
      background={<RoundedRectangle cornerRadius={radius} style="continuous" fill={fill ?? theme.card} />}
      overlay={
        theme.clear ? undefined : <RoundedRectangle cornerRadius={radius} style="continuous" stroke={{ shapeStyle: theme.border, strokeStyle: { lineWidth: 0.5 } }} />
      }
    >
      {children}
    </VStack>
  )
}

export function WidgetHeader({
  ctx,
  icon = "antenna.radiowaves.left.and.right",
  title,
  right,
  rightColor,
  trailing,
  showRefresh = true,
  compact = false,
}: {
  ctx: WidgetCtx
  icon?: string
  title: string
  right?: string
  rightColor?: Paint
  trailing?: any
  showRefresh?: boolean
  compact?: boolean
}) {
  const { theme, loon } = ctx
  const badgeSize = compact ? 18 : 20
  const dotColor = !loon ? theme.subtle : loon.stale ? theme.warn : theme.ok
  return (
    <HStack spacing={5} frame={{ height: badgeSize }}>
      <ZStack
        frame={{ width: badgeSize, height: badgeSize }}
        background={<RoundedRectangle cornerRadius={6} style="continuous" fill={theme.accentSoft} />}
      >
        <Image systemName={icon} font={compact ? 9 : 10} fontWeight="bold" foregroundStyle={theme.accent} widgetAccentable />
      </ZStack>
      <Text font={compact ? 12 : 13} fontWeight="bold" foregroundStyle={theme.ink} lineLimit={1} minScaleFactor={0.8}>
        {title}
      </Text>
      {loon && !compact ? <StatusDot color={dotColor} size={5} /> : null}
      <Spacer minLength={2} />
      {right ? (
        <Text font={10} foregroundStyle={rightColor ?? theme.subtle} monospacedDigit lineLimit={1} minScaleFactor={0.75}>
          {right}
        </Text>
      ) : null}
      {trailing}
      {showRefresh && !ctx.inApp ? (
        <Button intent={RefreshPanelIntent(undefined)} buttonStyle="plain">
          <ZStack frame={{ width: 20, height: 20 }} background={<Capsule fill={theme.card} />}>
            <Image systemName="arrow.clockwise" font={9} fontWeight="semibold" foregroundStyle={theme.muted} />
          </ZStack>
        </Button>
      ) : null}
    </HStack>
  )
}

export function ModeChip({ ctx, compact = false }: { ctx: WidgetCtx; compact?: boolean }) {
  const { theme, loon } = ctx
  if (!loon) return null
  const info = modeInfo(loon.mode)
  const canSwitch = !ctx.inApp && !loon.stale && !loon.demo && loon.canMode && loon.mode >= 0 && loon.mode <= 2
  const pill = (
    <HStack spacing={3} padding={{ horizontal: compact ? 6 : 7, vertical: 3 }} background={<Capsule fill={theme.accentSoft} />}>
      {info ? <Image systemName={info.icon} font={8} fontWeight="bold" foregroundStyle={theme.accent} /> : null}
      <Text font={compact ? 9.5 : 10} fontWeight="semibold" foregroundStyle={theme.accent} lineLimit={1}>
        {modeLabel(loon.mode, true)}
      </Text>
    </HStack>
  )
  return (
    <InteractiveTap ctx={ctx} intent={canSwitch ? SwitchModeIntent({ mode: (loon.mode + 1) % 3 }) : undefined}>
      {pill}
    </InteractiveTap>
  )
}

export function PagerControl({
  ctx,
  page,
  pages,
  op,
}: {
  ctx: WidgetCtx
  page: number
  pages: number
  op: "groupPage" | "pickPage"
}) {
  if (pages < 2) return null
  const { theme } = ctx
  return (
    <HStack spacing={1}>
      <InteractiveTap ctx={ctx} intent={WidgetNavIntent({ op, step: -1 })}>
        <Image systemName="chevron.left" font={10} fontWeight="bold" foregroundStyle={theme.accent} padding={{ horizontal: 4, vertical: 2 }} />
      </InteractiveTap>
      <Text font={10} monospacedDigit fontWeight="medium" foregroundStyle={theme.muted} lineLimit={1}>
        {`${page + 1}/${pages}`}
      </Text>
      <InteractiveTap ctx={ctx} intent={WidgetNavIntent({ op, step: 1 })}>
        <Image systemName="chevron.right" font={10} fontWeight="bold" foregroundStyle={theme.accent} padding={{ horizontal: 4, vertical: 2 }} />
      </InteractiveTap>
    </HStack>
  )
}

export function GroupTile({ ctx, group }: { ctx: WidgetCtx; group: Group }) {
  const { theme, loon } = ctx
  const direct = group.leaf === "DIRECT"
  const res = group.gone || direct ? undefined : loon?.nodes[group.leaf]
  const tone = direct ? { paint: theme.ok } : latencyTone(res?.ms, res?.ok, theme)
  const canOpenInline = Boolean(loon && !loon.stale && !loon.demo && group.selectable && loon.canSelect && group.subs.length)

  const card = (
    <GlassTile ctx={ctx} padding={{ horizontal: 8, vertical: 6 }} spacing={1.5}>
      <HStack spacing={3}>
        <Text font={10} fontWeight="medium" foregroundStyle={theme.muted} lineLimit={1} minScaleFactor={0.8}>
          {group.name}
        </Text>
        <Spacer minLength={0} />
        {group.selectable ? <StatusDot color={theme.accent} size={4} /> : null}
      </HStack>
      <Text
        font={13}
        fontWeight="bold"
        fontDesign="rounded"
        monospacedDigit
        foregroundStyle={direct ? theme.ok : res ? tone.paint : theme.ink}
        lineLimit={1}
        minScaleFactor={0.7}
      >
        {direct ? "直连" : res ? latencyLabel(res) : cleanNodeName(group.leaf)}
      </Text>
      <Text font={9.5} foregroundStyle={group.gone ? theme.warn : theme.subtle} lineLimit={1} minScaleFactor={0.75}>
        {group.gone ? "节点失效" : direct ? "不经代理" : res ? cleanNodeName(group.leaf) : group.type || "已选"}
      </Text>
    </GlassTile>
  )

  if (canOpenInline) {
    return (
      <InteractiveTap ctx={ctx} intent={WidgetNavIntent({ op: "open", group: group.name, size: ctx.size })}>
        {card}
      </InteractiveTap>
    )
  }
  if (!ctx.inApp) {
    return <Link url={deepLink({ page: "routes", group: group.name })}>{card}</Link>
  }
  return card
}

export function InlineGroupPicker({ ctx }: { ctx: WidgetCtx }) {
  const { theme, loon, size } = ctx
  const focus = ctx.inApp ? null : getWidgetFocus(size)
  if (!loon || !focus) return null
  const groupName = focus.stack[focus.stack.length - 1]
  const group = loon.groups.find((g) => g.name === groupName)
  if (!group) return null

  const perPage = size === "l" ? 12 : 6
  const total = group.subs.length
  const pages = Math.max(1, Math.ceil(total / perPage))
  const page = ((getPickerPage() % pages) + pages) % pages
  const slice = group.subs.slice(page * perPage, (page + 1) * perPage)
  const cols = total <= 4 ? 2 : 3
  const rows = chunk(slice, cols)
  const currentRes = loon.nodes[group.leaf]
  const parentStack = focus.stack.slice(0, -1)

  const viaHops = parentStack.map((parentName, idx) => ({
    group: parentName,
    node: focus.stack[idx + 1],
  }))

  return (
    <WidgetCanvas ctx={ctx} spacing={6}>
      <WidgetHeader
        ctx={ctx}
        icon="point.3.connected.trianglepath.dotted"
        title={group.name}
        showRefresh={false}
        trailing={
          <HStack spacing={6}>
            <InteractiveTap ctx={ctx} intent={WidgetNavIntent({ op: parentStack.length ? "leave" : "close", size })}>
              <Text font={11} fontWeight="semibold" foregroundStyle={theme.accent}>
                返回
              </Text>
            </InteractiveTap>
            <PagerControl ctx={ctx} page={page} pages={pages} op="pickPage" />
          </HStack>
        }
      />
      {size === "l" ? (
        <GlassTile ctx={ctx} padding={{ horizontal: 11, vertical: 8 }} spacing={4}>
          <HStack spacing={6}>
            <Text font={10} foregroundStyle={theme.muted}>
              当前生效
            </Text>
            <Text font={12} fontWeight="semibold" foregroundStyle={theme.ink} lineLimit={1}>
              {cleanNodeName(group.leaf)}
            </Text>
            <Spacer />
            <Text font={12} fontWeight="bold" fontDesign="rounded" monospacedDigit foregroundStyle={latencyTone(currentRes?.ms, currentRes?.ok, theme).paint}>
              {latencyLabel(currentRes)}
            </Text>
          </HStack>
          {currentRes?.h?.length ? <SparkBars points={currentRes.h} theme={theme} height={26} count={18} monoAccent /> : null}
        </GlassTile>
      ) : null}
      <VStack spacing={5} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "top" }}>
        {rows.map((row, rIdx) => (
          <HStack key={rIdx} spacing={5} frame={{ maxWidth: "infinity", maxHeight: size === "l" ? undefined : "infinity" }}>
            {row.map((member) => {
              const subGroup = loon.groups.find((x) => x.name === member)
              const leaf = subGroup?.leaf ?? member
              const r = loon.nodes[leaf]
              const active = member === group.now
              const direct = member === "DIRECT"
              const intent =
                subGroup && subGroup.selectable
                  ? WidgetNavIntent({ op: "enter", group: subGroup.name, size })
                  : !active && loon.canSelect && group.selectable
                    ? SwitchRouteIntent({
                        group: group.name,
                        node: member,
                        via: viaHops.length ? JSON.stringify(viaHops) : undefined,
                      })
                    : undefined
              return (
                <InteractiveTap key={member} ctx={ctx} intent={intent}>
                  <VStack
                    alignment="leading"
                    spacing={2}
                    padding={{ horizontal: 8, vertical: 6 }}
                    frame={{ maxWidth: "infinity", maxHeight: "infinity", minHeight: 44, alignment: "leading" }}
                    background={<RoundedRectangle cornerRadius={11} style="continuous" fill={active ? theme.accent : theme.card} />}
                  >
                    <Text font={10.5} fontWeight="semibold" foregroundStyle={active ? "#FFFFFF" : theme.ink} lineLimit={1} minScaleFactor={0.7}>
                      {subGroup ? `${member} ›` : cleanNodeName(member)}
                    </Text>
                    <Text
                      font={11.5}
                      fontWeight="bold"
                      fontDesign="rounded"
                      monospacedDigit
                      foregroundStyle={active ? "rgba(255,255,255,0.88)" : direct ? theme.ok : latencyTone(r?.ms, r?.ok, theme).paint}
                      lineLimit={1}
                    >
                      {direct ? "直连" : latencyLabel(r)}
                    </Text>
                  </VStack>
                </InteractiveTap>
              )
            })}
            {row.length < cols ? Array.from({ length: cols - row.length }, (_, k) => <VStack key={`p-${k}`} frame={{ maxWidth: "infinity" }} />) : null}
          </HStack>
        ))}
      </VStack>
    </WidgetCanvas>
  )
}

export function WidgetEmpty({
  ctx,
  icon,
  title,
  message,
  page = "studio",
}: {
  ctx: WidgetCtx
  icon: string
  title: string
  message: string
  page?: string
}) {
  const { theme } = ctx
  return (
    <WidgetCanvas ctx={ctx} url={deepLink({ page })} spacing={6}>
      <WidgetHeader ctx={ctx} title={title} compact={ctx.size === "s"} />
      <VStack spacing={6} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <Image systemName={icon} font={ctx.size === "s" ? 22 : 26} foregroundStyle={theme.subtle} />
        <Text font={11.5} foregroundStyle={theme.muted} multilineTextAlignment="center" lineLimit={3}>
          {message}
        </Text>
      </VStack>
    </WidgetCanvas>
  )
}
