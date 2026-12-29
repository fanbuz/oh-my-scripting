import { HStack, RoundedRectangle, Spacer, Text, VStack, ZStack } from "scripting"
import { expiryLabel, formatMonthDay } from "../plans"
import { chunk, fmtBytes } from "../settings"
import { usageTone, withAlpha } from "../theme"
import { ArcGauge, DailyChart, MeterBar, MetricReadout, StatusDot } from "../kit"
import { deepLink, GlassTile, WidgetCanvas, WidgetCtx, WidgetEmpty, WidgetHeader } from "./primitives"

const NO_PLAN_MSG = "在「用量」页添加订阅链接或手动登记"

// ────────────────────────────────────────────────────────────
// 10. 用量环 (Small) — Precision Circular Quota Ring
// ────────────────────────────────────────────────────────────
export function RingSmallWidget({ ctx }: { ctx: WidgetCtx }) {
  const { theme, plans } = ctx
  const plan = plans[0]
  if (!plan) return <WidgetEmpty ctx={ctx} icon="chart.pie.fill" title="用量环" message={NO_PLAN_MSG} page="plans" />
  const unlimited = plan.total <= 0
  const tone = usageTone(plan.ratio, theme)

  return (
    <WidgetCanvas ctx={ctx} padding={12} spacing={5} url={deepLink({ page: "plans" })}>
      <WidgetHeader ctx={ctx} icon="chart.pie.fill" title={plan.name} compact showRefresh={false} />
      <HStack frame={{ maxWidth: "infinity" }}>
        <Spacer minLength={0} />
        <ArcGauge ratio={unlimited ? 0 : plan.ratio} size={68} line={8} stroke={tone.paint} track={theme.track}>
          <VStack spacing={0}>
            <MetricReadout value={unlimited ? fmtBytes(plan.used, true) : `${Math.round(plan.ratio * 100)}%`} size={unlimited ? 14 : 19} color={theme.ink} accentable />
            <Text font={9} foregroundStyle={theme.subtle}>
              已用
            </Text>
          </VStack>
        </ArcGauge>
        <Spacer minLength={0} />
      </HStack>
      <Spacer minLength={0} />
      <Text font={11} fontWeight="semibold" monospacedDigit foregroundStyle={theme.ink} lineLimit={1} minScaleFactor={0.75}>
        {unlimited ? "不限流量" : `剩 ${fmtBytes(plan.remain, true)} / ${fmtBytes(plan.total, true)}`}
      </Text>
      <Text font={9.5} foregroundStyle={plan.forecast.kind === "runout" ? theme.warn : theme.muted} lineLimit={1} minScaleFactor={0.75}>
        {plan.forecast.text}
      </Text>
    </WidgetCanvas>
  )
}

// ────────────────────────────────────────────────────────────
// 11. 周期倒计时 (Small) — Days Until Reset / Expiry
// ────────────────────────────────────────────────────────────
export function CountdownSmallWidget({ ctx }: { ctx: WidgetCtx }) {
  const { theme, plans } = ctx
  const plan = plans[0]
  if (!plan) return <WidgetEmpty ctx={ctx} icon="calendar" title="周期倒计时" message={NO_PLAN_MSG} page="plans" />
  if (!plan.deadline) {
    return <WidgetEmpty ctx={ctx} icon="infinity" title={plan.name} message={"尚未设置到期日\n可在订阅详情设置每月重置日"} page="plans" />
  }
  const days = Math.max(0, Math.ceil((plan.deadline - Date.now()) / 86_400_000))
  const shortRunout = plan.forecast.kind === "runout"
  const runoutDays = plan.forecast.date ? Math.max(0, Math.floor((plan.forecast.date - Date.now()) / 86_400_000)) : 0

  return (
    <WidgetCanvas ctx={ctx} padding={12} spacing={3} watermark="calendar" url={deepLink({ page: "plans" })}>
      <WidgetHeader ctx={ctx} icon="calendar" title={plan.name} compact showRefresh={false} />
      <Spacer minLength={0} />
      <HStack alignment="lastTextBaseline" spacing={4}>
        <MetricReadout value={days} size={38} color={theme.ink} accentable />
        <Text font={13} fontWeight="medium" foregroundStyle={theme.muted}>
          天
        </Text>
      </HStack>
      <Text font={11} foregroundStyle={theme.muted} lineLimit={1}>
        {`${formatMonthDay(plan.deadline)} ${plan.deadlineWord}`}
      </Text>
      <Spacer minLength={0} />
      <Text
        font={10.5}
        fontWeight="semibold"
        foregroundStyle={shortRunout ? theme.warn : plan.forecast.kind === "out" ? theme.bad : theme.ok}
        lineLimit={1}
        minScaleFactor={0.75}
      >
        {shortRunout ? `预计撑 ${runoutDays} 天` : plan.forecast.kind === "out" ? "额度已耗尽" : `剩 ${fmtBytes(plan.remain, true)} · 够用`}
      </Text>
    </WidgetCanvas>
  )
}

// ────────────────────────────────────────────────────────────
// 12. 今日流速 (Small) — Today's Aggregate Usage + 24h Bars
// ────────────────────────────────────────────────────────────
export function TodaySmallWidget({ ctx }: { ctx: WidgetCtx }) {
  const { theme, plans, overview } = ctx
  if (!plans.length) return <WidgetEmpty ctx={ctx} icon="flame.fill" title="今日流速" message={NO_PLAN_MSG} page="plans" />
  const rateText = overview.recent ? `近 1h ${fmtBytes(overview.recent.bytes, true)} · ≈${overview.recent.mbps.toFixed(1)}Mbps` : `${plans.length} 个订阅累计`
  return (
    <WidgetCanvas ctx={ctx} padding={12} spacing={4} url={deepLink({ page: "plans" })}>
      <WidgetHeader ctx={ctx} icon="flame.fill" title="今日用量" compact showRefresh={false} />
      <MetricReadout value={fmtBytes(overview.today, true)} size={26} color={theme.ink} accentable />
      <Text font={9.5} foregroundStyle={theme.muted} lineLimit={1} minScaleFactor={0.72}>
        {rateText}
      </Text>
      <Spacer minLength={0} />
      <DailyChart values={overview.hourly} theme={theme} height={42} spacing={2} highlightPeak />
    </WidgetCanvas>
  )
}

// ────────────────────────────────────────────────────────────
// 13. 用量趋势 (Medium) — Primary Plan + 14-Day Trend Bars
// ────────────────────────────────────────────────────────────
export function TrendMediumWidget({ ctx }: { ctx: WidgetCtx }) {
  const { theme, plans } = ctx
  const plan = plans[0]
  if (!plan) return <WidgetEmpty ctx={ctx} icon="chart.bar.fill" title="用量趋势" message={NO_PLAN_MSG} page="plans" />
  const days = plan.daily.slice(-14)
  const known = days.filter((v): v is number => v !== null)
  const avg = plan.forecast.avg || (known.length ? known.reduce((a, b) => a + b, 0) / known.length : 0)
  const tone = usageTone(plan.ratio, theme)

  return (
    <WidgetCanvas ctx={ctx} padding={13} spacing={7} url={deepLink({ page: "plans" })}>
      <WidgetHeader ctx={ctx} icon="chart.bar.fill" title={plan.name} right={expiryLabel(plan)} showRefresh={false} />
      <HStack spacing={14} alignment="top" frame={{ maxHeight: "infinity" }}>
        <VStack alignment="leading" spacing={4} frame={{ width: 112, alignment: "leading" }}>
          <HStack alignment="lastTextBaseline" spacing={3}>
            <MetricReadout value={plan.total > 0 ? `${Math.round(plan.ratio * 100)}%` : fmtBytes(plan.used, true)} size={26} color={theme.ink} accentable />
            <Text font={10.5} foregroundStyle={theme.subtle}>
              已用
            </Text>
          </HStack>
          <Text font={10.5} monospacedDigit foregroundStyle={theme.muted} lineLimit={1} minScaleFactor={0.7}>
            {plan.total > 0 ? `${fmtBytes(plan.used, true)} / ${fmtBytes(plan.total, true)}` : `已用 ${fmtBytes(plan.used, true)}`}
          </Text>
          <MeterBar ratio={plan.ratio} fill={tone.pair} track={theme.trackPair} height={5} />
          <Spacer minLength={0} />
          <Text font={10.5} fontWeight="semibold" foregroundStyle={plan.forecast.kind === "runout" ? theme.warn : theme.muted} lineLimit={1} minScaleFactor={0.7}>
            {plan.forecast.text}
          </Text>
          {plan.budget ? (
            <Text font={9.5} foregroundStyle={theme.subtle} lineLimit={1} minScaleFactor={0.75}>
              {`日均可用 ${fmtBytes(plan.budget.today, true)}`}
            </Text>
          ) : null}
        </VStack>
        <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
          <HStack>
            <Text font={9.5} foregroundStyle={theme.subtle}>
              近 14 天
            </Text>
            <Spacer minLength={2} />
            <Text font={9.5} monospacedDigit foregroundStyle={theme.subtle} lineLimit={1}>
              {known.length ? `今日 ${fmtBytes(plan.today, true)} · 均 ${fmtBytes(avg, true)}` : "持续采样中"}
            </Text>
          </HStack>
          {known.length ? (
            <DailyChart values={days} theme={theme} height={60} spacing={3} avg={avg} />
          ) : (
            <ZStack frame={{ maxWidth: "infinity", height: 60 }} background={<RoundedRectangle cornerRadius={10} fill={theme.card} />}>
              <Text font={10.5} foregroundStyle={theme.muted} multilineTextAlignment="center">
                {"刷新后记录每日增量\n次日起呈现 14 天趋势"}
              </Text>
            </ZStack>
          )}
          <HStack>
            <Text font={8.5} foregroundStyle={theme.subtle}>
              14 天前
            </Text>
            <Spacer />
            <Text font={8.5} foregroundStyle={theme.subtle}>
              今日
            </Text>
          </HStack>
        </VStack>
      </HStack>
    </WidgetCanvas>
  )
}

// ────────────────────────────────────────────────────────────
// 14. 多订阅对比 (Small & Medium)
// ────────────────────────────────────────────────────────────
export function MultiPlansSmallWidget({ ctx }: { ctx: WidgetCtx }) {
  const { theme, plans } = ctx
  if (!plans.length) return <WidgetEmpty ctx={ctx} icon="square.stack.3d.up.fill" title="多订阅" message={NO_PLAN_MSG} page="plans" />
  const earliest = plans.filter((p) => p.forecast.kind === "runout").sort((a, b) => (a.forecast.date ?? 0) - (b.forecast.date ?? 0))[0]
  return (
    <WidgetCanvas ctx={ctx} padding={12} spacing={5} url={deepLink({ page: "plans" })}>
      <WidgetHeader ctx={ctx} icon="square.stack.3d.up.fill" title="订阅剩余" compact showRefresh={false} />
      <VStack spacing={6} frame={{ maxWidth: "infinity" }}>
        {plans.slice(0, 3).map((p) => {
          const tone = usageTone(p.ratio, theme)
          return (
            <VStack key={p.id} alignment="leading" spacing={2}>
              <HStack spacing={4}>
                <Text font={10.5} fontWeight="medium" foregroundStyle={theme.ink} lineLimit={1}>
                  {p.name}
                </Text>
                <Spacer minLength={2} />
                <Text font={10.5} fontWeight="bold" monospacedDigit foregroundStyle={tone.paint} lineLimit={1}>
                  {p.total > 0 ? fmtBytes(p.remain, true) : "不限量"}
                </Text>
              </HStack>
              <MeterBar ratio={p.ratio} fill={tone.pair} track={theme.trackPair} height={4} />
            </VStack>
          )
        })}
      </VStack>
      <Spacer minLength={0} />
      <Text font={9.5} foregroundStyle={earliest ? theme.warn : theme.subtle} lineLimit={1} minScaleFactor={0.75}>
        {earliest ? `优先关注: ${earliest.name}` : "全部订阅余量正常"}
      </Text>
    </WidgetCanvas>
  )
}

export function MultiPlansMediumWidget({ ctx }: { ctx: WidgetCtx }) {
  const { theme, plans, overview } = ctx
  if (!plans.length) return <WidgetEmpty ctx={ctx} icon="square.stack.3d.up.fill" title="多订阅对比" message={NO_PLAN_MSG} page="plans" />
  return (
    <WidgetCanvas ctx={ctx} padding={13} spacing={7} url={deepLink({ page: "plans" })}>
      <WidgetHeader ctx={ctx} icon="square.stack.3d.up.fill" title="多订阅对比" right={`共 ${plans.length} 个`} showRefresh={false} />
      <HStack spacing={7} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        {plans.slice(0, 3).map((p) => {
          const tone = usageTone(p.ratio, theme)
          return (
            <GlassTile key={p.id} ctx={ctx} padding={{ horizontal: 9, vertical: 7 }} spacing={4} fillMaxHeight>
              <Text font={10.5} fontWeight="semibold" foregroundStyle={theme.muted} lineLimit={1}>
                {p.name}
              </Text>
              <MetricReadout value={p.total > 0 ? fmtBytes(p.remain, true) : "∞"} size={18} color={theme.ink} />
              <MeterBar ratio={p.ratio} fill={tone.pair} track={theme.trackPair} height={4} />
              <Spacer minLength={0} />
              <Text font={9.5} foregroundStyle={p.forecast.kind === "runout" ? theme.warn : theme.subtle} lineLimit={1} minScaleFactor={0.75}>
                {p.forecast.short}
              </Text>
            </GlassTile>
          )
        })}
      </HStack>
      <HStack>
        <Text font={10} foregroundStyle={theme.subtle} monospacedDigit lineLimit={1}>
          {`今日合计 ${fmtBytes(overview.today, true)} · 本月 ${fmtBytes(overview.month.total, true)}`}
        </Text>
        <Spacer />
        <Text font={10} foregroundStyle={theme.subtle} monospacedDigit lineLimit={1}>
          {overview.totalQuota > 0 ? `总剩 ${fmtBytes(overview.totalRemain, true)}` : ""}
        </Text>
      </HStack>
    </WidgetCanvas>
  )
}

// ────────────────────────────────────────────────────────────
// 15. 月度热力 (Large) — Monthly Calendar Usage Heatmap
// ────────────────────────────────────────────────────────────
export function CalendarLargeWidget({ ctx }: { ctx: WidgetCtx }) {
  const { theme, plans, overview } = ctx
  if (!plans.length) return <WidgetEmpty ctx={ctx} icon="calendar" title="月度热力" message={NO_PLAN_MSG} page="plans" />
  const m = overview.month
  const first = m.days[0]?.d ?? ""
  const lead = first ? (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7 : 0
  const cells: ({ d: string; v: number | null } | null)[] = [...Array(lead).fill(null), ...m.days]
  const peak = Math.max(1, ...m.days.map((x) => x.v ?? 0))
  const totalDown = plans.reduce((a, p) => a + p.down, 0)
  const totalUp = plans.reduce((a, p) => a + p.up, 0)
  const change = m.change

  return (
    <WidgetCanvas ctx={ctx} padding={14} spacing={8} url={deepLink({ page: "plans" })}>
      <WidgetHeader ctx={ctx} icon="calendar" title={`${m.label}用量热力`} right={`${plans.length} 个订阅合计`} showRefresh={false} />
      <HStack spacing={7}>
        <GlassTile ctx={ctx} padding={{ horizontal: 9, vertical: 6 }} spacing={2}>
          <Text font={9.5} foregroundStyle={theme.subtle}>
            本月合计
          </Text>
          <MetricReadout value={fmtBytes(m.total, true)} size={16} color={theme.ink} accentable />
        </GlassTile>
        <GlassTile ctx={ctx} padding={{ horizontal: 9, vertical: 6 }} spacing={2}>
          <Text font={9.5} foregroundStyle={theme.subtle}>
            日均消耗
          </Text>
          <MetricReadout value={fmtBytes(m.avg, true)} size={16} color={theme.ink} />
        </GlassTile>
        <GlassTile ctx={ctx} padding={{ horizontal: 9, vertical: 6 }} spacing={2}>
          <Text font={9.5} foregroundStyle={theme.subtle}>
            环比上月
          </Text>
          <MetricReadout
            value={change === null ? "记录中" : `${change >= 0 ? "+" : ""}${Math.round(change * 100)}%`}
            size={15}
            color={change === null ? theme.subtle : change > 0 ? theme.warn : theme.ok}
          />
        </GlassTile>
      </HStack>

      <HStack spacing={4}>
        {["一", "二", "三", "四", "五", "六", "日"].map((w) => (
          <Text key={w} font={9} foregroundStyle={theme.subtle} frame={{ maxWidth: "infinity" }}>
            {w}
          </Text>
        ))}
      </HStack>

      <VStack spacing={4} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "top" }}>
        {chunk(cells, 7).map((row, rIdx) => (
          <HStack key={rIdx} spacing={4} frame={{ maxHeight: "infinity" }}>
            {Array.from({ length: 7 }, (_, cIdx) => {
              const cell = row[cIdx]
              if (!cell) return <VStack key={cIdx} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} />
              const intensity = cell.v === null ? 0 : Math.min(1, cell.v / peak)
              const fill = cell.v === null ? theme.track : { light: withAlpha(theme.accentHex.light, 0.16 + 0.78 * intensity), dark: withAlpha(theme.accentHex.dark, 0.18 + 0.76 * intensity) }
              return (
                <ZStack key={cell.d} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
                  <RoundedRectangle cornerRadius={6} style="continuous" fill={fill} />
                  <Text font={9.5} fontWeight={intensity > 0.45 ? "bold" : "medium"} monospacedDigit foregroundStyle={intensity > 0.55 ? "#FFFFFF" : theme.muted}>
                    {String(Number(cell.d.slice(8)))}
                  </Text>
                </ZStack>
              )
            })}
          </HStack>
        ))}
      </VStack>

      <HStack spacing={6}>
        <StatusDot color={theme.accent} size={6} />
        <Text font={10} monospacedDigit foregroundStyle={theme.muted} lineLimit={1}>
          {`↓ ${fmtBytes(totalDown, true)}  ↑ ${fmtBytes(totalUp, true)}`}
        </Text>
        <Spacer minLength={4} />
        <Text font={10} foregroundStyle={theme.subtle} lineLimit={1}>
          {m.max ? `峰值 ${Number(m.max.d.slice(5, 7))}/${Number(m.max.d.slice(8))} · ${fmtBytes(m.max.v, true)}` : "刷新累计历史"}
        </Text>
      </HStack>
    </WidgetCanvas>
  )
}
