import { Button, Divider, HStack, Image, Link, ProgressView, Rectangle, Script, Spacer, Text, VStack } from "scripting"
import { PanelAction } from "./app_intents"
import { currentNode, LoonData, measurable, modes, shownGroups } from "./loon"
import { expiry, Plan } from "./plans"
import { bytes, getPrefs, Style, styles, time } from "./settings"

export const ink = { light: "#096B63", dark: "#69E4CA" } as const
const blue = { light: "#325DB0", dark: "#A3C2FF" } as const
export const surface = { light: "#EEF6F4", dark: "#112723" } as const
type Size = "small" | "medium" | "large"
type BoardProps = {
  data: LoonData | null
  plan?: Plan
  style: Style
  size: Size
  preview?: boolean
  error?: string
}
const wide = { maxWidth: "infinity", alignment: "leading" } as const
const heading = (s: string) => (
  <Text font={11} fontWeight="semibold" lineLimit={1} foregroundStyle={ink}>
    {s}
  </Text>
)

export function Bars({ points, height = 22 }: { points: number[]; height?: number }) {
  const peak = Math.max(1, ...points)
  return (
    <HStack alignment="bottom" spacing={3} frame={{ height }}>
      {points.map((v, i) => (
        <Rectangle
          key={i}
          fill={v < 0 ? "systemOrange" : ink}
          opacity={i === points.length - 1 ? 1 : 0.56}
          frame={{ width: 5, height: v < 0 ? 4 : Math.max(2, Math.round((height * v) / peak)) }}
        />
      ))}
    </HStack>
  )
}

function Metric({ title, value, up }: { title: string; value: string; up?: boolean }) {
  return (
    <VStack alignment="leading" spacing={2} frame={wide}>
      <Text font={10} foregroundStyle="secondaryLabel" lineLimit={1}>
        {title}
      </Text>
      <Text font={15} fontWeight="semibold" foregroundStyle={up ? blue : ink} lineLimit={1} minScaleFactor={0.64}>
        {value}
      </Text>
    </VStack>
  )
}
function Traffic({ d, small }: { d: LoonData; small: boolean }) {
  return (
    <HStack spacing={8}>
      <Metric title="↓ 下载" value={bytes(d.download)} />
      <Metric title="↑ 上传" value={bytes(d.upload)} up />
      {!small ? <Metric title="活跃连接" value={String(d.activeConns ?? "—")} /> : null}
    </HStack>
  )
}
function Lines({ d, limit, interactive }: { d: LoonData; limit: number; interactive: boolean }) {
  const groups = shownGroups(d, getPrefs()).slice(0, limit)
  if (!groups.length) return <Text font="caption">请在策略页选择常用线路</Text>
  return (
    <VStack spacing={6}>
      {groups.map((g) => {
        const row = (
          <HStack spacing={6}>
            <Text font={11} lineLimit={1} foregroundStyle="secondaryLabel" frame={wide}>
              {g.name}
            </Text>
            <Text font={12} lineLimit={1} minScaleFactor={0.75} fontWeight="medium">
              {g.leaf}
            </Text>
            {interactive ? <Image systemName="chevron.right" font={9} foregroundStyle={ink} /> : null}
          </HStack>
        )
        return interactive ? (
          <Link key={g.name} url={Script.createRunURLScheme(Script.name, { group: g.name })}>
            {row}
          </Link>
        ) : (
          <VStack key={g.name}>{row}</VStack>
        )
      })}
    </VStack>
  )
}
function Quota({ plan, large }: { plan: Plan; large: boolean }) {
  const remain = Math.max(0, plan.total - plan.used)
  const percent = Math.round((plan.used / plan.total) * 100)
  return (
    <VStack alignment="leading" spacing={6} frame={wide}>
      <HStack>
        <Text font={13} lineLimit={1}>
          {plan.name}
        </Text>
        <Spacer minLength={0} />
        {heading(percent + "%")}
      </HStack>
      <ProgressView value={Math.min(plan.used, plan.total)} total={plan.total} progressViewStyle="linear" tint={ink} />
      <Text font={17} fontWeight="bold" lineLimit={1} minScaleFactor={0.68}>
        {"剩余 " + bytes(remain)}
      </Text>
      <Text font={11} foregroundStyle="secondaryLabel">
        {expiry(plan)}
      </Text>
      {large ? (
        <VStack alignment="leading" spacing={8}>
          <Divider />
          {heading("用量采样 · 最近 " + plan.history.length + " 天")}
          <Bars points={plan.history.map((h) => h.used)} height={48} />
          <Text font="caption">{"已用 " + bytes(plan.used) + " / " + bytes(plan.total)}</Text>
        </VStack>
      ) : null}
    </VStack>
  )
}
export function Board({ data: d, plan, style, size, preview, error }: BoardProps) {
  const small = size === "small",
    large = size === "large",
    quota = style === "plan"
  const node = d ? currentNode(d) : "—"
  const delay = d?.nodes[node]
  const t = quota ? plan?.t : d?.t
  const stale = !quota && d?.stale
  const label = quota ? styles.plan : style === "overview" ? "Loon" : styles[style]
  const open = Script.createRunURLScheme(Script.name, { page: quota ? "订阅" : style === "lines" ? "策略" : "面板" })
  const tracked = style === "lines" && getPrefs().monitor
  const report = quota ? undefined : error || d?.warnings[0]
  const icon = (
    <HStack spacing={5}>
      <Image systemName={quota ? "chart.pie.fill" : "network"} font={14} foregroundStyle={ink} />
      <Text font={13} fontWeight="bold" lineLimit={1}>
        {label}
      </Text>
    </HStack>
  )
  return (
    <VStack
      alignment="leading"
      spacing={small ? 5 : 7}
      padding={small ? 12 : 15}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetURL={preview ? undefined : open}
    >
      <HStack spacing={5}>
        {!preview && !small && style === "lines" ? <Link url={open}>{icon}</Link> : icon}
        <Spacer minLength={0} />
        {stale ? (
          <Text font={10} foregroundStyle="systemOrange">
            缓存
          </Text>
        ) : null}
        {t && !(small && stale) ? (
          <Text font={10} lineLimit={1} foregroundStyle="secondaryLabel">
            {time(t, !small && (quota || !!stale))}
          </Text>
        ) : null}
        {!preview && !quota ? (
          <Button intent={PanelAction({ action: "refresh" })} buttonStyle="plain">
            <Image systemName="arrow.clockwise" font={13} frame={{ width: 21, height: 21 }} foregroundStyle={ink} />
          </Button>
        ) : null}
      </HStack>
      <Spacer minLength={0} />
      {quota ? (
        plan ? (
          <Quota plan={plan} large={large} />
        ) : (
          <Text font="caption">在订阅页添加用量来源</Text>
        )
      ) : !d ? (
        <Text font="caption" lineLimit={4}>
          {error || "打开面板，设置 Loon 本机 MCP"}
        </Text>
      ) : style === "lines" ? (
        <VStack spacing={7}>
          <Lines d={d} limit={large ? 8 : (small ? 3 : 4) - (tracked ? 1 : 0)} interactive={!small && !preview} />
          {tracked ? (
            <HStack spacing={6}>
              <Image systemName="arrow.up.arrow.down" font={10} foregroundStyle={ink} />
              {heading(tracked)}
              <Spacer minLength={0} />
              <Text font={12} fontWeight="semibold" lineLimit={1} minScaleFactor={0.7} foregroundStyle={ink}>
                {bytes(d.policy?.bytes)}
              </Text>
            </HStack>
          ) : null}
        </VStack>
      ) : style === "traffic" ? (
        <VStack alignment="leading" spacing={9}>
          <Traffic d={d} small={small} />
          <HStack>
            <Metric title="内存" value={bytes(d.usedMemory)} />
            {d.policy ? (
              <Metric title={d.policy.name} value={bytes(d.policy.bytes)} up />
            ) : (
              <Metric title={small ? "连接" : "模式"} value={small ? String(d.activeConns ?? "—") : modes[d.mode] || "—"} up />
            )}
          </HStack>
        </VStack>
      ) : (
        <VStack alignment="leading" spacing={5}>
          <HStack spacing={5}>
            {heading(modes[d.mode] || "模式未知")}
            <Spacer minLength={0} />
            {delay ? (
              <Text font={11} foregroundStyle="secondaryLabel">
                {delay.ok ? delay.ms + " ms" : "超时"}
              </Text>
            ) : null}
            {!preview && d.canTest && measurable(node) ? (
              <Button intent={PanelAction({ action: "test" })} buttonStyle="plain">
                <Image systemName="speedometer" font={14} foregroundStyle={blue} frame={{ width: 22, height: 18 }} />
              </Button>
            ) : null}
          </HStack>
          <Text font={small ? 15 : 19} fontWeight="bold" lineLimit={1} minScaleFactor={0.66}>
            {node === "—" && d.mode !== 0 ? "请选择主策略组" : node}
          </Text>
          <Traffic d={d} small={small} />
        </VStack>
      )}
      {large && d && !quota && style !== "lines" ? (
        <VStack alignment="leading" spacing={9}>
          <Divider />
          {heading("常用线路")}
          <Lines d={d} limit={4} interactive={!preview} />
          {delay && style === "overview" ? <Bars points={delay.h} height={20} /> : null}
        </VStack>
      ) : null}
      <Spacer minLength={0} />
      {report && d && !small ? (
        <Text font={10} lineLimit={1} foregroundStyle="systemOrange">
          {report}
        </Text>
      ) : null}
    </VStack>
  )
}
