import { Capsule, HStack, Spacer, Text, VStack } from "scripting"
import { SwitchRouteIntent } from "../app_intents"
import { activeGroup, availability, healthSummary, paginateGroups, pathToNode, rankedNodes } from "../loon"
import { chunk, cleanNodeName, fmtAgo } from "../settings"
import { latencyTone } from "../theme"
import { MetricReadout, UptimeStrip } from "../kit"
import {
  activeNodeDetail,
  deepLink,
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

// ────────────────────────────────────────────────────────────
// 7. 策略矩阵 (Medium) — Left Active Node Rail + Right 2x2 Interactive Groups
// ────────────────────────────────────────────────────────────
export function RoutesMatrixWidget({ ctx }: { ctx: WidgetCtx }) {
  const inline = InlineGroupPicker({ ctx })
  if (inline) return inline

  const { theme, loon, prefs } = ctx
  if (!loon) {
    return <WidgetEmpty ctx={ctx} icon="point.3.connected.trianglepath.dotted" title="策略矩阵" message={ctx.loonErr || "打开面板设置本机 MCP"} page="connection" />
  }
  const active = activeNodeDetail(ctx)
  const { list: groups, page, pages } = paginateGroups(loon, prefs, 4)
  const avail = availability(active?.res)
  const health = healthSummary(loon)

  return (
    <WidgetCanvas ctx={ctx} padding={12} spacing={6} url={deepLink({ page: "routes" })}>
      <WidgetHeader
        ctx={ctx}
        icon="point.3.connected.trianglepath.dotted"
        title="策略矩阵"
        trailing={
          <HStack spacing={6}>
            <PagerControl ctx={ctx} page={page} pages={pages} op="groupPage" />
            <ModeChip ctx={ctx} compact />
          </HStack>
        }
      />
      <HStack spacing={8} alignment="top" frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <VStack alignment="leading" spacing={3} frame={{ width: 104, maxHeight: "infinity", alignment: "topLeading" }}>
          <Text font={10.5} foregroundStyle={theme.muted} lineLimit={1}>
            {active?.group || "主策略"}
          </Text>
          <MetricReadout value={latencyLabel(active?.res)} size={24} color={latencyTone(active?.res?.ms, active?.res?.ok, theme).paint} accentable />
          <Text font={11} fontWeight="semibold" foregroundStyle={theme.ink} lineLimit={1} minScaleFactor={0.75}>
            {active ? cleanNodeName(active.node) : "—"}
          </Text>
          <Spacer minLength={2} />
          <UptimeStrip points={active?.res?.h} theme={theme} height={4} count={10} />
          <Text font={9.5} foregroundStyle={theme.subtle} lineLimit={1} minScaleFactor={0.75}>
            {avail !== null ? `可用 ${Math.round(avail * 100)}%` : health.total ? `${health.ok}/${health.total} 已测` : syncStamp(ctx)}
          </Text>
        </VStack>
        <VStack spacing={6} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
          {chunk(groups, 2).map((row, rIdx) => (
            <HStack key={rIdx} spacing={6} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
              {row.map((g) => (
                <GroupTile key={g.name} ctx={ctx} group={g} />
              ))}
              {row.length < 2 ? <VStack frame={{ maxWidth: "infinity" }} /> : null}
            </HStack>
          ))}
        </VStack>
      </HStack>
    </WidgetCanvas>
  )
}

// ────────────────────────────────────────────────────────────
// 8. 快速切组 (Medium 3x2 / Large 3x5) — Interactive Policy Switcher
// ────────────────────────────────────────────────────────────
export function SwitcherMatrixWidget({ ctx }: { ctx: WidgetCtx }) {
  const inline = InlineGroupPicker({ ctx })
  if (inline) return inline

  const { loon, prefs, size } = ctx
  if (!loon) {
    return <WidgetEmpty ctx={ctx} icon="square.grid.2x2.fill" title="快速切组" message={ctx.loonErr || "打开面板设置本机 MCP"} page="connection" />
  }
  const perPage = size === "l" ? 15 : 6
  const { list: groups, page, pages } = paginateGroups(loon, prefs, perPage)

  return (
    <WidgetCanvas ctx={ctx} padding={12} spacing={6} url={deepLink({ page: "routes" })}>
      <WidgetHeader
        ctx={ctx}
        icon="square.grid.2x2.fill"
        title="快速切组"
        trailing={
          <HStack spacing={6}>
            <PagerControl ctx={ctx} page={page} pages={pages} op="groupPage" />
            <ModeChip ctx={ctx} compact />
          </HStack>
        }
      />
      <VStack spacing={6} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "top" }}>
        {chunk(groups, 3).map((row, rIdx) => (
          <HStack key={rIdx} spacing={6} frame={{ maxWidth: "infinity" }}>
            {row.map((g) => (
              <GroupTile key={g.name} ctx={ctx} group={g} />
            ))}
            {row.length < 3 ? Array.from({ length: 3 - row.length }, (_, k) => <VStack key={`pad-${k}`} frame={{ maxWidth: "infinity" }} />) : null}
          </HStack>
        ))}
      </VStack>
    </WidgetCanvas>
  )
}

// ────────────────────────────────────────────────────────────
// 9. 延迟排行 (Medium) — Fastest 5 Benchmarked Nodes with Tap-to-Switch
// ────────────────────────────────────────────────────────────
export function RanksMediumWidget({ ctx }: { ctx: WidgetCtx }) {
  const { theme, loon, prefs } = ctx
  if (!loon) {
    return <WidgetEmpty ctx={ctx} icon="trophy.fill" title="延迟排行" message={ctx.loonErr || "打开面板设置本机 MCP"} page="connection" />
  }
  const ranked = rankedNodes(loon, prefs)
    .filter((x) => x.r.ok)
    .sort((a, b) => a.r.ms - b.r.ms)
    .slice(0, 5)
  if (!ranked.length) {
    return <WidgetEmpty ctx={ctx} icon="speedometer" title="延迟排行" message={"尚无节点测速记录\n在「线路」页轻点测速即可生成排行"} page="routes" />
  }
  const maxMs = Math.max(1, ...ranked.map((x) => x.r.ms))
  const main = activeGroup(loon, prefs)
  const latestTest = Math.max(...ranked.map((x) => x.r.t))

  return (
    <WidgetCanvas ctx={ctx} padding={12} spacing={5} url={deepLink({ page: "routes" })}>
      <WidgetHeader ctx={ctx} icon="trophy.fill" title="延迟排行" right={`最近 ${fmtAgo(latestTest)}`} />
      <VStack spacing={5} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "top" }}>
        {ranked.map((item, idx) => {
          const tone = latencyTone(item.r.ms, item.r.ok, theme)
          const hops = main ? pathToNode(loon, main.name, item.name) : null
          const owner = !hops ? loon.groups.find((g) => g.selectable && g.subs.includes(item.name) && g.now !== item.name) : undefined
          const chain = hops ?? (owner ? [{ group: owner.name, node: item.name }] : [])
          const tail = chain[chain.length - 1]
          const movable = Boolean(tail && !loon.stale && !loon.demo && loon.canSelect && chain.some((h) => loon.groups.find((g) => g.name === h.group)?.now !== h.node))
          return (
            <InteractiveTap
              key={item.name}
              ctx={ctx}
              intent={
                movable
                  ? SwitchRouteIntent({
                      group: tail.group,
                      node: tail.node,
                      via: chain.length > 1 ? JSON.stringify(chain.slice(0, -1)) : undefined,
                    })
                  : undefined
              }
            >
              <HStack spacing={6}>
                <Text font={10} fontWeight="bold" monospacedDigit foregroundStyle={idx === 0 ? theme.accent : theme.subtle} frame={{ width: 12 }}>
                  {String(idx + 1)}
                </Text>
                <Text font={11.5} fontWeight={item.current ? "bold" : "medium"} foregroundStyle={item.current ? theme.accent : theme.ink} lineLimit={1}>
                  {cleanNodeName(item.name)}
                </Text>
                <Spacer minLength={4} />
                <Capsule fill={tone.paint} frame={{ width: Math.max(6, Math.round((item.r.ms / maxMs) * 66)), height: 4 }} />
                <Text font={11.5} fontWeight="bold" fontDesign="rounded" monospacedDigit foregroundStyle={tone.paint} frame={{ width: 44, alignment: "trailing" }}>
                  {`${item.r.ms}ms`}
                </Text>
              </HStack>
            </InteractiveTap>
          )
        })}
      </VStack>
    </WidgetCanvas>
  )
}
