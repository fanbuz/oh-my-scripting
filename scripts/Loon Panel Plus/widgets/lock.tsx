import { AccessoryWidgetBackground, Gauge, HStack, RoundedRectangle, Spacer, Text, VStack, ZStack } from "scripting"
import { modeLabel } from "../loon"
import { cleanNodeName, fmtBytes } from "../settings"
import { activeNodeDetail, deepLink, latencyLabel, WidgetCtx } from "./primitives"

function LockFrame({ ctx, radius, children }: { ctx: WidgetCtx; radius: number; children?: any }) {
  if (!ctx.inApp) return children
  return (
    <ZStack
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      background={<RoundedRectangle cornerRadius={radius} style="continuous" fill="#2C2C2E" />}
      clipShape={{ type: "rect", cornerRadius: radius }}
    >
      {children}
    </ZStack>
  )
}

// ────────────────────────────────────────────────────────────
// Lock 1: 订阅与主线路 (Default Lock)
// ────────────────────────────────────────────────────────────
export function LockQuotaCircular({ ctx }: { ctx: WidgetCtx }) {
  const plan = ctx.plans[0]
  const active = activeNodeDetail(ctx)
  const hasQuota = Boolean(plan && plan.total > 0)
  return (
    <LockFrame ctx={ctx} radius={38}>
      <ZStack widgetURL={ctx.inApp ? undefined : deepLink({ page: plan ? "plans" : "cockpit" })}>
        <AccessoryWidgetBackground />
        {hasQuota ? (
          <Gauge
            value={plan!.ratio}
            min={0}
            max={1}
            label={<Text>流量</Text>}
            currentValueLabel={
              <Text fontDesign="rounded" monospacedDigit>
                {`${Math.round(plan!.ratio * 100)}`}
              </Text>
            }
            gaugeStyle="accessoryCircularCapacity"
          />
        ) : (
          <VStack spacing={0}>
            <Text font={17} fontWeight="bold" fontDesign="rounded" monospacedDigit lineLimit={1} minScaleFactor={0.55} foregroundStyle={ctx.inApp ? "#FFFFFF" : undefined}>
              {active?.res?.ok ? String(active.res.ms) : ctx.loon ? modeLabel(ctx.loon.mode, true) : "—"}
            </Text>
            <Text font={9} foregroundStyle={ctx.inApp ? "rgba(255,255,255,0.75)" : undefined}>
              {active?.res?.ok ? "ms" : "Loon"}
            </Text>
          </VStack>
        )}
      </ZStack>
    </LockFrame>
  )
}

export function LockQuotaRect({ ctx }: { ctx: WidgetCtx }) {
  const plan = ctx.plans[0]
  const active = activeNodeDetail(ctx)
  const fg = ctx.inApp ? "#FFFFFF" : undefined
  const dim = ctx.inApp ? "rgba(255,255,255,0.76)" : undefined
  return (
    <LockFrame ctx={ctx} radius={14}>
      <VStack
        alignment="leading"
        spacing={2}
        frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "leading" }}
        padding={ctx.inApp ? { horizontal: 10, vertical: 6 } : 0}
        widgetURL={ctx.inApp ? undefined : deepLink({ page: plan ? "plans" : "cockpit" })}
      >
        <HStack spacing={4}>
          <Text font={11} lineLimit={1} foregroundStyle={dim}>
            {plan ? `${plan.name} · ${plan.total > 0 ? "剩余" : "已用"}` : active?.group || "Loon 面板"}
          </Text>
          <Spacer minLength={2} />
          <Text font={11} monospacedDigit lineLimit={1} foregroundStyle={dim}>
            {active ? latencyLabel(active.res) : ""}
          </Text>
        </HStack>
        <Text font={19} fontWeight="bold" fontDesign="rounded" monospacedDigit lineLimit={1} minScaleFactor={0.6} foregroundStyle={fg} widgetAccentable>
          {plan ? fmtBytes(plan.total > 0 ? plan.remain : plan.used, true) : active ? cleanNodeName(active.node) : "检查 MCP"}
        </Text>
        {plan && plan.total > 0 ? (
          <Gauge value={plan.ratio} min={0} max={1} label={<Text>已用</Text>} gaugeStyle="accessoryLinearCapacity" />
        ) : (
          <Text font={10.5} lineLimit={1} foregroundStyle={dim}>
            {ctx.loon ? `${modeLabel(ctx.loon.mode)} · ↓ ${fmtBytes(ctx.loon.download, true)}` : "打开面板配置连接"}
          </Text>
        )}
      </VStack>
    </LockFrame>
  )
}

export function LockQuotaInline({ ctx }: { ctx: WidgetCtx }) {
  const plan = ctx.plans[0]
  const active = activeNodeDetail(ctx)
  const parts = [
    plan ? (plan.total > 0 ? `剩 ${fmtBytes(plan.remain, true)}` : `已用 ${fmtBytes(plan.used, true)}`) : "",
    active ? (active.res?.ok ? `${active.res.ms}ms` : cleanNodeName(active.node)) : "",
  ].filter(Boolean)
  const text = parts.join(" · ") || "Loon 面板"
  return (
    <Text
      lineLimit={1}
      foregroundStyle={ctx.inApp ? "#FFFFFF" : undefined}
      padding={ctx.inApp ? { horizontal: 10, vertical: 6 } : 0}
      background={ctx.inApp ? <RoundedRectangle cornerRadius={10} fill="#2C2C2E" /> : undefined}
      widgetURL={ctx.inApp ? undefined : deepLink({ page: plan ? "plans" : "cockpit" })}
    >
      {text}
    </Text>
  )
}

// ────────────────────────────────────────────────────────────
// Lock 2: 节点延迟
// ────────────────────────────────────────────────────────────
export function LockLatencyCircular({ ctx }: { ctx: WidgetCtx }) {
  const active = activeNodeDetail(ctx)
  const r = active?.res
  return (
    <LockFrame ctx={ctx} radius={38}>
      <ZStack widgetURL={ctx.inApp ? undefined : deepLink({ page: "routes" })}>
        <AccessoryWidgetBackground />
        <VStack spacing={0}>
          <Text font={18} fontWeight="bold" fontDesign="rounded" monospacedDigit lineLimit={1} minScaleFactor={0.55} foregroundStyle={ctx.inApp ? "#FFFFFF" : undefined} widgetAccentable>
            {r?.ok ? String(r.ms) : r ? "超时" : "—"}
          </Text>
          <Text font={9.5} foregroundStyle={ctx.inApp ? "rgba(255,255,255,0.75)" : undefined}>
            {r?.ok ? "ms" : "延迟"}
          </Text>
        </VStack>
      </ZStack>
    </LockFrame>
  )
}

export function LockLatencyRect({ ctx }: { ctx: WidgetCtx }) {
  const active = activeNodeDetail(ctx)
  const fg = ctx.inApp ? "#FFFFFF" : undefined
  const dim = ctx.inApp ? "rgba(255,255,255,0.76)" : undefined
  return (
    <LockFrame ctx={ctx} radius={14}>
      <VStack
        alignment="leading"
        spacing={2}
        frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "leading" }}
        padding={ctx.inApp ? { horizontal: 10, vertical: 6 } : 0}
        widgetURL={ctx.inApp ? undefined : deepLink({ page: "routes" })}
      >
        <HStack spacing={4}>
          <Text font={11} lineLimit={1} foregroundStyle={dim}>
            {active?.group || "主线路"}
          </Text>
          <Spacer minLength={2} />
          <Text font={11} lineLimit={1} foregroundStyle={dim}>
            {ctx.loon ? modeLabel(ctx.loon.mode, true) : "离线"}
          </Text>
        </HStack>
        <Text font={17} fontWeight="bold" lineLimit={1} minScaleFactor={0.65} foregroundStyle={fg} widgetAccentable>
          {active ? cleanNodeName(active.node) : "未连接 Loon"}
        </Text>
        <Text font={11} monospacedDigit lineLimit={1} foregroundStyle={dim}>
          {active?.res ? `延迟 ${latencyLabel(active.res)}` : "打开面板可手动测速"}
        </Text>
      </VStack>
    </LockFrame>
  )
}

// ────────────────────────────────────────────────────────────
// Lock 3: 引擎流量
// ────────────────────────────────────────────────────────────
export function LockTrafficCircular({ ctx }: { ctx: WidgetCtx }) {
  const mem = ctx.loon?.memoryRatio
  return (
    <LockFrame ctx={ctx} radius={38}>
      <ZStack widgetURL={ctx.inApp ? undefined : deepLink({ page: "cockpit" })}>
        <AccessoryWidgetBackground />
        {mem !== undefined ? (
          <Gauge
            value={mem}
            min={0}
            max={1}
            label={<Text>内存</Text>}
            currentValueLabel={
              <Text fontDesign="rounded" monospacedDigit>
                {`${Math.round(mem * 100)}`}
              </Text>
            }
            gaugeStyle="accessoryCircularCapacity"
          />
        ) : (
          <VStack spacing={0}>
            <Text font={13} fontWeight="bold" fontDesign="rounded" monospacedDigit lineLimit={1} minScaleFactor={0.5} foregroundStyle={ctx.inApp ? "#FFFFFF" : undefined}>
              {fmtBytes(ctx.loon?.download, true)}
            </Text>
            <Text font={9} foregroundStyle={ctx.inApp ? "rgba(255,255,255,0.75)" : undefined}>
              下载
            </Text>
          </VStack>
        )}
      </ZStack>
    </LockFrame>
  )
}

export function LockTrafficRect({ ctx }: { ctx: WidgetCtx }) {
  const d = ctx.loon
  const fg = ctx.inApp ? "#FFFFFF" : undefined
  const dim = ctx.inApp ? "rgba(255,255,255,0.76)" : undefined
  return (
    <LockFrame ctx={ctx} radius={14}>
      <VStack
        alignment="leading"
        spacing={2}
        frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "leading" }}
        padding={ctx.inApp ? { horizontal: 10, vertical: 6 } : 0}
        widgetURL={ctx.inApp ? undefined : deepLink({ page: "cockpit" })}
      >
        <HStack spacing={4}>
          <Text font={11} lineLimit={1} foregroundStyle={dim}>
            {d ? `Loon · ${modeLabel(d.mode, true)}` : "Loon 流量"}
          </Text>
          <Spacer minLength={2} />
          <Text font={11} monospacedDigit lineLimit={1} foregroundStyle={dim}>
            {d?.usedMemory !== undefined ? fmtBytes(d.usedMemory, true) : ""}
          </Text>
        </HStack>
        <Text font={18} fontWeight="bold" fontDesign="rounded" monospacedDigit lineLimit={1} minScaleFactor={0.6} foregroundStyle={fg} widgetAccentable>
          {`↓ ${fmtBytes(d?.download, true)}`}
        </Text>
        <Text font={11} monospacedDigit lineLimit={1} foregroundStyle={dim}>
          {`↑ ${fmtBytes(d?.upload, true)}${d?.activeConns !== undefined ? ` · ${d.activeConns} 连接` : ""}`}
        </Text>
      </VStack>
    </LockFrame>
  )
}

export function LockTrafficInline({ ctx }: { ctx: WidgetCtx }) {
  const d = ctx.loon
  const text = d ? `${modeLabel(d.mode, true)} · ↓ ${fmtBytes(d.download, true)}` : "Loon 面板"
  return (
    <Text
      lineLimit={1}
      foregroundStyle={ctx.inApp ? "#FFFFFF" : undefined}
      padding={ctx.inApp ? { horizontal: 10, vertical: 6 } : 0}
      background={ctx.inApp ? <RoundedRectangle cornerRadius={10} fill="#2C2C2E" /> : undefined}
      widgetURL={ctx.inApp ? undefined : deepLink({ page: "cockpit" })}
    >
      {text}
    </Text>
  )
}
