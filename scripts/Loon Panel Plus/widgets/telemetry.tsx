import { Capsule, HStack, Image, Rectangle, RoundedRectangle, Spacer, Text, VStack } from "scripting"
import { SwitchModeIntent, TestNodeIntent } from "../app_intents"
import { availability, healthSummary, measurable, MODE_META, modeLabel, paginateGroups } from "../loon"
import { chunk, cleanNodeName, fmtAgo, fmtBytes } from "../settings"
import { latencyTone, Paint, usageTone } from "../theme"
import { MeterBar, MetricReadout, SparkBars, StatusDot } from "../kit"
import {
  activeNodeDetail,
  deepLink,
  GlassTile,
  GroupTile,
  InlineGroupPicker,
  InteractiveTap,
  latencyLabel,
  ModeChip,
  PagerControl,
  syncStamp,
  WidgetCanvas,
  WidgetCtx,
  WidgetEmpty,
  WidgetHeader,
} from "./primitives"

function DualTrafficSplit({
  ctx,
  height = 44,
  valueSize = 23,
}: {
  ctx: WidgetCtx
  height?: number
  valueSize?: number
}) {
  const { theme, loon } = ctx
  return (
    <HStack spacing={10} frame={{ maxWidth: "infinity", minHeight: height, maxHeight: height }}>
      <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
        <HStack spacing={4}>
          <Image systemName="arrow.down.circle.fill" font={11} foregroundStyle={theme.ok} />
          <Text font={10.5} fontWeight="medium" foregroundStyle={theme.muted} lineLimit={1}>
            累计下行
          </Text>
        </HStack>
        <MetricReadout value={fmtBytes(loon?.download)} size={valueSize} color={theme.ink} accentable />
      </VStack>
      <Rectangle fill={theme.border} frame={{ width: 0.6, height: height - 10 }} />
      <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
        <HStack spacing={4}>
          <Image systemName="arrow.up.circle.fill" font={11} foregroundStyle={theme.warn} />
          <Text font={10.5} fontWeight="medium" foregroundStyle={theme.muted} lineLimit={1}>
            累计上行
          </Text>
        </HStack>
        <MetricReadout value={fmtBytes(loon?.upload)} size={valueSize} color={theme.ink} />
      </VStack>
    </HStack>
  )
}

function TelemetryChip({
  ctx,
  icon,
  label,
  value,
  color,
  children,
}: {
  ctx: WidgetCtx
  icon: string
  label: string
  value?: string
  color?: Paint
  children?: any
}) {
  const { theme } = ctx
  return (
    <GlassTile ctx={ctx} padding={{ horizontal: 7, vertical: 5 }} spacing={2} radius={10}>
      <HStack spacing={3}>
        <Image systemName={icon} font={9} fontWeight="semibold" foregroundStyle={theme.accent} />
        <Text font={9} foregroundStyle={theme.muted} lineLimit={1} minScaleFactor={0.8}>
          {label}
        </Text>
      </HStack>
      {value !== undefined ? (
        <Text
          font={12.5}
          fontWeight="bold"
          fontDesign="rounded"
          monospacedDigit
          foregroundStyle={color ?? theme.ink}
          lineLimit={1}
          minScaleFactor={0.62}
        >
          {value}
        </Text>
      ) : (
        children
      )}
    </GlassTile>
  )
}

// ────────────────────────────────────────────────────────────
// 1. 驾驶舱 (Medium Default) — Signature Loon Telemetry Cockpit
// ────────────────────────────────────────────────────────────
export function CockpitWidget({ ctx }: { ctx: WidgetCtx }) {
  const { theme, loon, plans, prefs, note } = ctx
  if (!loon) {
    return <WidgetEmpty ctx={ctx} icon="antenna.radiowaves.left.and.right" title="Loon 驾驶舱" message={ctx.loonErr || "打开面板连接本机 Loon MCP"} page="connection" />
  }
  const active = activeNodeDetail(ctx)
  const tone = latencyTone(active?.res?.ms, active?.res?.ok, theme)
  const plan = plans[0]
  const footerLeft = active ? `${active.group} · ${cleanNodeName(active.node)}` : `Loon ${loon.version || ""}`.trim()
  const footerRight = note
    ? note.text
    : plan && plan.total > 0
      ? `${plan.name} 剩 ${fmtBytes(plan.remain, true)}`
      : loon.version
        ? `Loon ${loon.version}`
        : syncStamp(ctx)

  return (
    <WidgetCanvas ctx={ctx} padding={12} spacing={5} watermark="antenna.radiowaves.left.and.right" url={deepLink({ page: "cockpit" })}>
      <WidgetHeader ctx={ctx} title="Loon" right={syncStamp(ctx)} trailing={<ModeChip ctx={ctx} compact />} />
      <DualTrafficSplit ctx={ctx} height={44} valueSize={23} />
      <HStack spacing={6} frame={{ maxWidth: "infinity" }}>
        <TelemetryChip ctx={ctx} icon="bolt.fill" label="节点延迟" value={latencyLabel(active?.res)} color={active?.res ? tone.paint : theme.muted} />
        <TelemetryChip
          ctx={ctx}
          icon="memorychip"
          label={loon.memoryRatio !== undefined ? `内存 ${Math.round(loon.memoryRatio * 100)}%` : "内存占用"}
          value={fmtBytes(loon.usedMemory, true)}
        />
        {prefs.monitor && loon.policy ? (
          <TelemetryChip ctx={ctx} icon="arrow.up.arrow.down" label={prefs.monitor} value={fmtBytes(loon.policy.bytes, true)} color={theme.accent} />
        ) : (
          <TelemetryChip ctx={ctx} icon="link" label="活跃连接" value={loon.activeConns !== undefined ? String(loon.activeConns) : "—"} />
        )}
        <TelemetryChip
          ctx={ctx}
          icon={plan && plan.total > 0 ? "chart.pie.fill" : "square.grid.2x2"}
          label={plan && plan.total > 0 ? "剩余额度" : "策略组"}
          value={plan && plan.total > 0 ? fmtBytes(plan.remain, true) : String(loon.groups.length)}
          color={plan && plan.total > 0 ? usageTone(plan.ratio, theme).paint : theme.ink}
        />
      </HStack>
      <HStack spacing={6} frame={{ height: 12 }}>
        <Text font={9.5} foregroundStyle={theme.muted} lineLimit={1} minScaleFactor={0.75}>
          {footerLeft}
        </Text>
        <Spacer minLength={4} />
        <Text font={9.5} fontWeight={note ? "semibold" : "regular"} foregroundStyle={note ? (note.ok ? theme.ok : theme.warn) : theme.subtle} lineLimit={1} minScaleFactor={0.7}>
          {footerRight}
        </Text>
      </HStack>
    </WidgetCanvas>
  )
}

// ────────────────────────────────────────────────────────────
// 2. 流量引擎 (Medium) — Pure Loon Engine Telemetry (no plans required)
// ────────────────────────────────────────────────────────────
export function TrafficEngineWidget({ ctx }: { ctx: WidgetCtx }) {
  const { theme, loon, prefs, note } = ctx
  if (!loon) {
    return <WidgetEmpty ctx={ctx} icon="cpu" title="流量引擎" message={ctx.loonErr || "打开面板连接本机 Loon MCP"} page="connection" />
  }
  const memPct = loon.memoryRatio !== undefined ? Math.round(loon.memoryRatio * 100) : undefined
  const memColor = memPct === undefined ? theme.ink : memPct >= 85 ? theme.bad : memPct >= 65 ? theme.warn : theme.ink
  return (
    <WidgetCanvas ctx={ctx} padding={12} spacing={5} watermark="cpu" url={deepLink({ page: "cockpit" })}>
      <WidgetHeader ctx={ctx} icon="cpu" title="Loon 引擎" right={syncStamp(ctx)} trailing={<ModeChip ctx={ctx} compact />} />
      <DualTrafficSplit ctx={ctx} height={44} valueSize={23} />
      <HStack spacing={6} frame={{ maxWidth: "infinity" }}>
        <TelemetryChip ctx={ctx} icon="memorychip" label={memPct !== undefined ? `内存 ${memPct}%` : "内存"} value={fmtBytes(loon.usedMemory, true)} color={memColor} />
        <TelemetryChip ctx={ctx} icon="link" label="活跃连接" value={loon.activeConns !== undefined ? String(loon.activeConns) : "—"} />
        {prefs.monitor && loon.policy ? (
          <TelemetryChip ctx={ctx} icon="scope" label={prefs.monitor} value={fmtBytes(loon.policy.bytes, true)} color={theme.accent} />
        ) : (
          <TelemetryChip ctx={ctx} icon="globe.badge.chevron.backward" label="记录域名" value={loon.domainCount !== undefined ? String(loon.domainCount) : "—"} />
        )}
        <TelemetryChip ctx={ctx} icon="square.stack.3d.up" label="策略组" value={String(loon.groups.length)} />
      </HStack>
      <HStack spacing={6} frame={{ height: 12 }}>
        <Text font={9.5} foregroundStyle={note && !note.ok ? theme.warn : theme.subtle} lineLimit={1} minScaleFactor={0.75}>
          {note ? note.text : loon.warnings[0] || "统计范围取决于 Loon 请求保留设置"}
        </Text>
        <Spacer minLength={4} />
        <Text font={9.5} foregroundStyle={theme.subtle} lineLimit={1}>
          {loon.version ? `Loon ${loon.version}` : ""}
        </Text>
      </HStack>
    </WidgetCanvas>
  )
}

// ────────────────────────────────────────────────────────────
// 3. 引擎四宫格 (Small Default) — 2x2 Atmospheric Bento
// ────────────────────────────────────────────────────────────
export function TelemetrySmallWidget({ ctx }: { ctx: WidgetCtx }) {
  const { theme, loon, prefs } = ctx
  if (!loon) {
    return <WidgetEmpty ctx={ctx} icon="square.grid.2x2" title="Loon" message={ctx.loonErr || "打开面板设置 MCP"} page="connection" />
  }
  const active = activeNodeDetail(ctx)
  const tone = latencyTone(active?.res?.ms, active?.res?.ok, theme)
  const tiles: { icon: string; label: string; value: string; color: Paint }[] = [
    { icon: "bolt.fill", label: "延迟", value: active?.res?.ok ? `${active.res.ms}ms` : latencyLabel(active?.res), color: active?.res ? tone.paint : theme.accent },
    { icon: "arrow.down.circle.fill", label: "下载", value: fmtBytes(loon.download, true), color: theme.ok },
    prefs.monitor && loon.policy
      ? { icon: "scope", label: prefs.monitor, value: fmtBytes(loon.policy.bytes, true), color: theme.accent }
      : { icon: "memorychip", label: "内存", value: fmtBytes(loon.usedMemory, true), color: theme.secondary },
    { icon: "link", label: "连接", value: loon.activeConns !== undefined ? String(loon.activeConns) : modeLabel(loon.mode, true), color: theme.ink },
  ]
  return (
    <WidgetCanvas ctx={ctx} padding={12} spacing={6} url={deepLink({ page: "cockpit" })}>
      <WidgetHeader ctx={ctx} title="Loon" compact trailing={<ModeChip ctx={ctx} compact />} showRefresh={false} />
      {chunk(tiles, 2).map((row, rIdx) => (
        <HStack key={rIdx} spacing={6} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
          {row.map((tile) => (
            <GlassTile key={tile.label} ctx={ctx} padding={{ horizontal: 8, vertical: 6 }} spacing={2} radius={11} fillMaxHeight>
              <HStack spacing={3}>
                <Image systemName={tile.icon} font={9} fontWeight="semibold" foregroundStyle={tile.color} />
                <Text font={9.5} foregroundStyle={theme.muted} lineLimit={1}>
                  {tile.label}
                </Text>
              </HStack>
              <Spacer minLength={0} />
              <MetricReadout value={tile.value} size={15.5} color={theme.ink} weight="bold" accentable={tile.label === "延迟"} />
            </GlassTile>
          ))}
        </HStack>
      ))}
    </WidgetCanvas>
  )
}

// ────────────────────────────────────────────────────────────
// 4. 线路脉搏 (Small) — Hero Active Route + Latency Sparkline
// ────────────────────────────────────────────────────────────
export function PulseSmallWidget({ ctx }: { ctx: WidgetCtx }) {
  const { theme, loon } = ctx
  if (!loon) {
    return <WidgetEmpty ctx={ctx} icon="waveform.path.ecg" title="线路脉搏" message={ctx.loonErr || "打开面板设置 MCP"} page="connection" />
  }
  const active = activeNodeDetail(ctx)
  const r = active?.res
  const tone = latencyTone(r?.ms, r?.ok, theme)
  const avail = availability(r)
  const canTest = !ctx.inApp && !loon.stale && !loon.demo && loon.canTest && active && measurable(active.node)

  return (
    <WidgetCanvas ctx={ctx} padding={12} spacing={4} watermark="waveform.path.ecg" url={deepLink({ page: "routes" })}>
      <WidgetHeader
        ctx={ctx}
        icon="waveform.path.ecg"
        title={active?.group || "主线路"}
        compact
        showRefresh={false}
        trailing={<ModeChip ctx={ctx} compact />}
      />
      <Spacer minLength={0} />
      <Text font={13.5} fontWeight="semibold" foregroundStyle={theme.ink} lineLimit={2} minScaleFactor={0.75}>
        {active ? cleanNodeName(active.node) : "未选择线路"}
      </Text>
      <HStack alignment="lastTextBaseline" spacing={3}>
        <MetricReadout value={r ? (r.ok ? r.ms : "超时") : "未测"} size={r?.ok ? 30 : 20} color={r ? tone.paint : theme.muted} accentable />
        {r?.ok ? (
          <Text font={11} fontWeight="medium" foregroundStyle={theme.subtle}>
            ms
          </Text>
        ) : null}
        <Spacer minLength={2} />
        {canTest ? (
          <InteractiveTap ctx={ctx} intent={TestNodeIntent({ node: active.node })}>
            <Image
              systemName="speedometer"
              font={12}
              fontWeight="semibold"
              foregroundStyle={theme.accent}
              padding={5}
              background={<Capsule fill={theme.accentSoft} />}
            />
          </InteractiveTap>
        ) : (
          <SparkBars points={r?.h} theme={theme} width={44} height={18} count={8} />
        )}
      </HStack>
      <Spacer minLength={0} />
      <HStack spacing={4}>
        <Text font={9.5} foregroundStyle={theme.muted} lineLimit={1}>
          {avail !== null ? `可用 ${Math.round(avail * 100)}%` : "点击测速记录趋势"}
        </Text>
        <Spacer minLength={2} />
        <Text font={9.5} foregroundStyle={theme.subtle} lineLimit={1}>
          {r ? fmtAgo(r.t) : syncStamp(ctx)}
        </Text>
      </HStack>
    </WidgetCanvas>
  )
}

// ────────────────────────────────────────────────────────────
// 5. 模式快切 (Small) — Interactive 3-Mode Deck
// ────────────────────────────────────────────────────────────
export function ModesSmallWidget({ ctx }: { ctx: WidgetCtx }) {
  const { theme, loon } = ctx
  const cur = loon?.mode ?? -1
  const active = activeNodeDetail(ctx)
  const canSwitch = Boolean(loon && !loon.stale && !loon.demo && loon.canMode)

  return (
    <WidgetCanvas ctx={ctx} padding={12} spacing={6} url={deepLink({ page: "cockpit" })}>
      <WidgetHeader ctx={ctx} icon="slider.horizontal.3" title="运行模式" compact showRefresh />
      <VStack spacing={5} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        {MODE_META.map((m) => {
          const on = m.id === cur
          const label = on && active?.res?.ok ? `${m.name} · ${active.res.ms}ms` : m.name
          return (
            <InteractiveTap key={m.id} ctx={ctx} intent={canSwitch && !on ? SwitchModeIntent({ mode: m.id }) : undefined}>
              <HStack
                spacing={6}
                padding={{ horizontal: 10, vertical: 7 }}
                frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "leading" }}
                background={<RoundedRectangle cornerRadius={11} style="continuous" fill={on ? theme.accent : theme.card} />}
              >
                <Image systemName={m.icon} font={11} fontWeight="bold" foregroundStyle={on ? "#FFFFFF" : theme.accent} />
                <Text font={12} fontWeight="semibold" foregroundStyle={on ? "#FFFFFF" : theme.ink} lineLimit={1} minScaleFactor={0.75}>
                  {label}
                </Text>
                <Spacer minLength={0} />
                {on ? <StatusDot color="#FFFFFF" size={5} /> : null}
              </HStack>
            </InteractiveTap>
          )
        })}
      </VStack>
    </WidgetCanvas>
  )
}

// ────────────────────────────────────────────────────────────
// 6. 全景中枢 (Large Default) — Flagship Command Center
// ────────────────────────────────────────────────────────────
export function CommandLargeWidget({ ctx }: { ctx: WidgetCtx }) {
  const inline = InlineGroupPicker({ ctx })
  if (inline) return inline

  const { theme, loon, plans, prefs, note } = ctx
  if (!loon) {
    return <WidgetEmpty ctx={ctx} icon="rectangle.3.group.fill" title="Loon 全景中枢" message={ctx.loonErr || "打开面板完成本机 MCP 连接"} page="connection" />
  }

  const shownPlans = plans.slice(0, 2)
  const groupSlots = shownPlans.length ? 4 : 6
  const { list: groups, page, pages } = paginateGroups(loon, prefs, groupSlots)
  const active = activeNodeDetail(ctx)
  const health = healthSummary(loon)
  const canSwitch = !ctx.inApp && !loon.stale && !loon.demo && loon.canMode
  const canTest = !ctx.inApp && !loon.stale && !loon.demo && loon.canTest && active && measurable(active.node)

  return (
    <WidgetCanvas ctx={ctx} padding={14} spacing={8} url={deepLink({ page: "cockpit" })}>
      <WidgetHeader
        ctx={ctx}
        icon="antenna.radiowaves.left.and.right"
        title="Loon 中枢"
        right={note ? note.text : syncStamp(ctx)}
        rightColor={note ? (note.ok ? theme.ok : theme.warn) : theme.subtle}
      />

      {/* Interactive Mode Deck + Benchmark button */}
      <HStack spacing={6}>
        {MODE_META.map((m) => {
          const on = m.id === loon.mode
          return (
            <InteractiveTap key={m.id} ctx={ctx} intent={canSwitch && !on ? SwitchModeIntent({ mode: m.id }) : undefined}>
              <HStack
                spacing={4}
                padding={{ vertical: 6 }}
                frame={{ maxWidth: "infinity" }}
                background={<Capsule fill={on ? theme.accent : theme.card} />}
              >
                <Image systemName={m.icon} font={10} fontWeight="bold" foregroundStyle={on ? "#FFFFFF" : theme.muted} />
                <Text font={11.5} fontWeight="semibold" foregroundStyle={on ? "#FFFFFF" : theme.ink} lineLimit={1}>
                  {m.short}
                </Text>
              </HStack>
            </InteractiveTap>
          )
        })}
        {canTest ? (
          <InteractiveTap ctx={ctx} intent={TestNodeIntent({ node: active.node })}>
            <Image
              systemName="speedometer"
              font={12}
              fontWeight="semibold"
              foregroundStyle={theme.accent}
              padding={{ horizontal: 10, vertical: 6 }}
              background={<Capsule fill={theme.accentSoft} />}
            />
          </InteractiveTap>
        ) : null}
      </HStack>

      {/* Telemetry Strip */}
      <HStack spacing={6}>
        <TelemetryChip ctx={ctx} icon="arrow.down.circle.fill" label="下载" value={fmtBytes(loon.download, true)} color={theme.ok} />
        <TelemetryChip ctx={ctx} icon="arrow.up.circle.fill" label="上传" value={fmtBytes(loon.upload, true)} color={theme.warn} />
        <TelemetryChip ctx={ctx} icon="memorychip" label="内存" value={fmtBytes(loon.usedMemory, true)} />
        {prefs.monitor && loon.policy ? (
          <TelemetryChip ctx={ctx} icon="scope" label={prefs.monitor} value={fmtBytes(loon.policy.bytes, true)} color={theme.accent} />
        ) : (
          <TelemetryChip ctx={ctx} icon="link" label="连接" value={loon.activeConns !== undefined ? String(loon.activeConns) : "—"} />
        )}
      </HStack>

      {/* Subscriptions (when configured) */}
      {shownPlans.length ? (
        <VStack spacing={5}>
          <HStack spacing={6}>
            <Text font={10} fontWeight="semibold" foregroundStyle={theme.subtle}>
              订阅用量
            </Text>
            <Rectangle fill={theme.border} frame={{ maxWidth: "infinity", height: 0.5 }} />
            {plans.length > 2 ? (
              <Text font={10} foregroundStyle={theme.subtle}>
                {`共 ${plans.length} 个`}
              </Text>
            ) : null}
          </HStack>
          {shownPlans.map((p) => {
            const tone = usageTone(p.ratio, theme)
            return (
              <HStack key={p.id} spacing={8}>
                <Text font={11.5} fontWeight="semibold" foregroundStyle={theme.ink} lineLimit={1} frame={{ width: 64, alignment: "leading" }}>
                  {p.name}
                </Text>
                <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity" }}>
                  <HStack>
                    <Text font={9.5} monospacedDigit foregroundStyle={theme.muted} lineLimit={1}>
                      {p.total > 0 ? `${fmtBytes(p.used, true)} / ${fmtBytes(p.total, true)}` : `已用 ${fmtBytes(p.used, true)}`}
                    </Text>
                    <Spacer minLength={2} />
                    <Text font={9.5} foregroundStyle={theme.subtle} lineLimit={1}>
                      {p.forecast.short}
                    </Text>
                  </HStack>
                  <MeterBar ratio={p.ratio} fill={tone.pair} track={theme.trackPair} height={4} />
                </VStack>
                <Text font={11} fontWeight="bold" fontDesign="rounded" monospacedDigit foregroundStyle={tone.paint} frame={{ width: 34, alignment: "trailing" }}>
                  {p.total > 0 ? `${Math.round(p.ratio * 100)}%` : "∞"}
                </Text>
              </HStack>
            )
          })}
        </VStack>
      ) : null}

      {/* Pinned Policy Groups */}
      <HStack spacing={6}>
        <Text font={10} fontWeight="semibold" foregroundStyle={theme.subtle}>
          常用策略
        </Text>
        <Rectangle fill={theme.border} frame={{ maxWidth: "infinity", height: 0.5 }} />
        {health.total ? (
          <Text font={10} foregroundStyle={theme.subtle}>
            {`${health.ok}/${health.total} 已测`}
          </Text>
        ) : null}
        <PagerControl ctx={ctx} page={page} pages={pages} op="groupPage" />
      </HStack>
      <VStack spacing={6}>
        {chunk(groups, 2).map((row, rIdx) => (
          <HStack key={rIdx} spacing={6}>
            {row.map((g) => (
              <GroupTile key={g.name} ctx={ctx} group={g} />
            ))}
            {row.length < 2 ? <VStack frame={{ maxWidth: "infinity" }} /> : null}
          </HStack>
        ))}
      </VStack>

      <Spacer minLength={0} />

      {/* Active Node Latency Footer */}
      {active ? (
        <GlassTile ctx={ctx} padding={{ horizontal: 10, vertical: 7 }} spacing={3}>
          <HStack spacing={8}>
            <MetricReadout value={latencyLabel(active.res)} size={18} color={latencyTone(active.res?.ms, active.res?.ok, theme).paint} accentable />
            <VStack alignment="leading" spacing={0}>
              <Text font={11} fontWeight="semibold" foregroundStyle={theme.ink} lineLimit={1}>
                {cleanNodeName(active.node)}
              </Text>
              <Text font={9.5} foregroundStyle={theme.subtle} lineLimit={1}>
                {`${active.group}${loon.version ? ` · Loon ${loon.version}` : ""}`}
              </Text>
            </VStack>
            <Spacer minLength={4} />
            <SparkBars points={active.res?.h} theme={theme} width={86} height={18} count={12} monoAccent />
          </HStack>
        </GlassTile>
      ) : null}
    </WidgetCanvas>
  )
}
