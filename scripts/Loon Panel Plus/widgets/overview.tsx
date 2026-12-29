import { Capsule, HStack, Image, Rectangle, RoundedRectangle, Spacer, Text, VStack } from "scripting"
import { RefreshPanelIntent, SwitchModeIntent, TestNodeIntent } from "../app_intents"
import { loonIcon } from "../icon"
import { LoonData, measurable, MODE_META } from "../loon"
import { fmtBytes, fmtTime } from "../settings"
import { latencyPaint, Paint } from "../theme"
import { latencyText, planAmount, planAmountLabel, PlanMeter } from "../kit"
import { Canvas, currentRoute, groupsInUse, isLive, nodeName, NotConnected, Tap, WidgetCtx } from "./frame"
import { GroupGrid, GroupRow, MemberPicker } from "./policies"
import { NO_ROUTE } from "./route"

function Logo({ ctx, size }: { ctx: WidgetCtx; size: number }) {
  const path = loonIcon()
  if (!path) return <Image systemName="balloon.fill" font={size * 0.8} foregroundStyle={ctx.palette.brand} frame={{ width: size, height: size }} widgetAccentable accessibilityHidden />
  return (
    <Image
      filePath={path}
      resizable
      scaleToFit
      widgetAccentedRenderingMode="fullColor"
      frame={{ width: size, height: size }}
      clipShape={{ type: "rect", cornerRadius: size * 0.225, style: "continuous" }}
      accessibilityHidden
    />
  )
}

/** Tapping it moves on to the next mode. */
function ModePill({ ctx, loon }: { ctx: WidgetCtx; loon: LoonData }) {
  const { palette } = ctx
  const mode = MODE_META.find((item) => item.id === loon.mode)
  if (!mode) return null
  return (
    <Tap ctx={ctx} intent={isLive(ctx) && loon.canMode ? SwitchModeIntent({ mode: (mode.id + 1) % MODE_META.length }) : undefined}>
      <HStack spacing={4} padding={{ horizontal: 10 }} frame={{ height: 24 }} background={<Capsule fill={palette.brandFill} />} fixedSize={{ horizontal: true, vertical: false }} accessibilityElement="combine">
        <Image systemName={mode.icon} font="caption" fontWeight="semibold" foregroundStyle={palette.brand} accessibilityHidden />
        <Text font="footnote" fontWeight="semibold" foregroundStyle={palette.brand} lineLimit={1}>
          {mode.short}
        </Text>
      </HStack>
    </Tap>
  )
}

function Header({ ctx, loon }: { ctx: WidgetCtx; loon: LoonData }) {
  const { palette, note, family } = ctx
  const isSmall = family === "systemSmall"
  const status = note ? note.text : loon.stale ? `${fmtTime(loon.t, Date.now() - loon.t > 12 * 3_600_000)} 的数据` : fmtTime(loon.t)
  return (
    <HStack spacing={isSmall ? 6 : 8} frame={{ height: 24 }}>
      <Logo ctx={ctx} size={24} />
      <Text font={isSmall ? "headline" : "title3"} fontWeight="bold" foregroundStyle={palette.brand} lineLimit={1} widgetAccentable layoutPriority={1}>
        Loon
      </Text>
      <Spacer minLength={4} />
      {isSmall ? null : (
        <Text font="footnote" foregroundStyle={loon.stale || (note && !note.ok) ? palette.warning : palette.secondary} monospacedDigit lineLimit={1} minScaleFactor={0.8}>
          {status}
        </Text>
      )}
      <Tap ctx={ctx} intent={RefreshPanelIntent(undefined)}>
        <Image systemName="arrow.clockwise" font="footnote" fontWeight="bold" foregroundStyle={loon.stale && isSmall ? palette.warning : palette.brand} frame={{ width: 24, height: 26 }} contentShape="rect" accessibilityLabel="刷新" />
      </Tap>
      {isSmall ? null : <ModePill ctx={ctx} loon={loon} />}
    </HStack>
  )
}

const amount = (bytes?: number) => (bytes === undefined ? "--" : fmtBytes(bytes))

function Amount({ ctx, isUpload, value, size }: { ctx: WidgetCtx; isUpload?: boolean; value: string; size: number }) {
  const { palette } = ctx
  return (
    <HStack alignment="firstTextBaseline" spacing={5} accessibilityElement="combine" accessibilityLabel={`${isUpload ? "上传" : "下载"} ${value}`}>
      <Image systemName={isUpload ? "arrow.up" : "arrow.down"} font={Math.round(size * 0.5)} fontWeight="bold" foregroundStyle={isUpload ? palette.upload : palette.brand} widgetAccentable={!isUpload} accessibilityHidden />
      <Text font={size} fontWeight="bold" monospacedDigit foregroundStyle={palette.primary} lineLimit={1} minScaleFactor={0.6}>
        {value}
      </Text>
    </HStack>
  )
}

/** A ruler of ticks, shared out between what came down and what went up, in the colors of their arrows. */
function Balance({ ctx, loon, count }: { ctx: WidgetCtx; loon: LoonData; count: number }) {
  const { palette } = ctx
  const { download = 0, upload = 0 } = loon
  const total = download + upload
  // Both sides stay visible, however uneven they are.
  const down = total ? Math.max(1, Math.min(count - 1, Math.round((download / total) * count))) : 0
  return (
    <HStack alignment="bottom" spacing={3} frame={{ maxWidth: "infinity", minHeight: 10, maxHeight: 10 }} accessibilityHidden>
      {Array.from({ length: count }, (_, index) => (
        <RoundedRectangle
          key={index}
          cornerRadius={1}
          fill={!total ? palette.track : index < down ? palette.brand : palette.upload}
          frame={{ maxWidth: "infinity", minHeight: 0, maxHeight: index % 6 ? 7 : 10 }}
          widgetAccentable={index < down}
        />
      ))}
    </HStack>
  )
}

function Flows({ ctx, loon, size }: { ctx: WidgetCtx; loon: LoonData; size: number }) {
  return (
    <VStack spacing={5}>
      <HStack spacing={12}>
        <Amount ctx={ctx} value={amount(loon.download)} size={size} />
        <Spacer minLength={0} />
        <Amount ctx={ctx} isUpload value={amount(loon.upload)} size={size} />
      </HStack>
      <Balance ctx={ctx} loon={loon} count={49} />
    </VStack>
  )
}

type Reading = { label: string; value: string; color?: Paint; intent?: any }

function readings(ctx: WidgetCtx, loon: LoonData): Reading[] {
  const { palette, prefs } = ctx
  const route = currentRoute(ctx) ?? NO_ROUTE
  const canTest = isLive(ctx) && loon.canTest && measurable(route.node)
  return [
    {
      label: route === NO_ROUTE ? "延迟" : nodeName(route.node),
      value: route.isDirect ? "" : latencyText(route.result),
      color: latencyPaint(route.result, palette),
      intent: canTest ? TestNodeIntent({ node: route.node }) : undefined,
    },
    { label: "连接", value: loon.activeConns === undefined ? "--" : String(loon.activeConns) },
    prefs.monitor && loon.policy?.bytes !== undefined ? { label: prefs.monitor, value: amount(loon.policy.bytes) } : { label: "内存", value: amount(loon.usedMemory) },
  ]
}

/** The node and its latency come first. Tapping them tests it again. */
function ReadingLine({ ctx, loon }: { ctx: WidgetCtx; loon: LoonData }) {
  const { palette } = ctx
  return (
    <HStack spacing={0}>
      {readings(ctx, loon).flatMap(({ label, value, color, intent }, index) => [
        index ? <Spacer key={`space-${index}`} minLength={8} /> : null,
        <Tap key={label} ctx={ctx} intent={intent}>
          <HStack font="footnote" spacing={5} contentShape="rect" accessibilityElement="combine">
            <Text foregroundStyle={palette.secondary} lineLimit={1}>
              {label}
            </Text>
            <Text fontWeight="semibold" monospacedDigit foregroundStyle={color ?? palette.primary} lineLimit={1} fixedSize={{ horizontal: true, vertical: false }}>
              {value}
            </Text>
          </HStack>
        </Tap>,
      ])}
    </HStack>
  )
}

export function OverviewSmall({ ctx }: { ctx: WidgetCtx }) {
  const { loon, palette } = ctx
  if (!loon) return <NotConnected ctx={ctx} />
  const route = currentRoute(ctx) ?? NO_ROUTE
  return (
    <Canvas ctx={ctx} page="home">
      <Header ctx={ctx} loon={loon} />
      <Spacer minLength={0} />
      <VStack alignment="leading" spacing={0} frame={{ maxWidth: "infinity", alignment: "leading" }}>
        <Amount ctx={ctx} value={amount(loon.download)} size={25} />
        <Amount ctx={ctx} isUpload value={amount(loon.upload)} size={25} />
      </VStack>
      <Spacer minLength={0} />
      <Balance ctx={ctx} loon={loon} count={25} />
      <Spacer minLength={0} />
      <HStack font="caption" spacing={6}>
        <Text foregroundStyle={palette.secondary} lineLimit={1}>
          {nodeName(route.node)}
        </Text>
        <Spacer minLength={0} />
        <Text fontWeight="semibold" monospacedDigit foregroundStyle={latencyPaint(route.result, palette)} lineLimit={1} layoutPriority={1}>
          {route.isDirect ? "" : latencyText(route.result)}
        </Text>
      </HStack>
    </Canvas>
  )
}

export function OverviewMedium({ ctx }: { ctx: WidgetCtx }) {
  const { loon } = ctx
  if (!loon) return <NotConnected ctx={ctx} />
  const picker = MemberPicker({ ctx })
  if (picker) return picker
  const groups = groupsInUse(ctx, 4)
  return (
    <Canvas ctx={ctx} page="home">
      <Header ctx={ctx} loon={loon} />
      <Spacer minLength={0} />
      <Flows ctx={ctx} loon={loon} size={groups.length ? 25 : 32} />
      <Spacer minLength={0} />
      <ReadingLine ctx={ctx} loon={loon} />
      {groups.length ? <Spacer minLength={0} /> : null}
      {groups.length ? <GroupRow ctx={ctx} loon={loon} groups={groups} /> : null}
    </Canvas>
  )
}

export function OverviewLarge({ ctx }: { ctx: WidgetCtx }) {
  const { loon, plans, palette } = ctx
  if (!loon) return <NotConnected ctx={ctx} />
  const picker = MemberPicker({ ctx })
  if (picker) return picker
  const plan = plans[0]
  const rows = plan ? 3 : 4
  const groups = groupsInUse(ctx, rows * 2)
  return (
    <Canvas ctx={ctx} page="home">
      <Header ctx={ctx} loon={loon} />
      <Spacer minLength={0} />
      <Flows ctx={ctx} loon={loon} size={32} />
      <Spacer minLength={0} />
      <ReadingLine ctx={ctx} loon={loon} />
      {groups.length || plan ? <Spacer minLength={0} /> : null}
      {groups.length || plan ? <Rectangle fill={palette.divider} frame={{ maxWidth: "infinity", minHeight: 0.5, maxHeight: 0.5 }} /> : null}
      <Spacer minLength={0} />
      <GroupGrid ctx={ctx} loon={loon} rows={rows} groups={groups} />
      {plan ? <Spacer minLength={0} /> : null}
      {plan ? (
        <VStack spacing={5}>
          <HStack font="caption">
            <Text foregroundStyle={palette.secondary} lineLimit={1}>
              {plan.name}
            </Text>
            <Spacer minLength={0} />
            <Text fontWeight="semibold" monospacedDigit foregroundStyle={palette.primary} lineLimit={1}>
              {`${planAmountLabel(plan)} ${planAmount(plan)}`}
            </Text>
          </HStack>
          <PlanMeter plan={plan} palette={{ ...palette, accent: palette.brand }} height={7} count={49} />
        </VStack>
      ) : null}
    </Canvas>
  )
}
