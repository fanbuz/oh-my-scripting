import { Script, Text, VStack, Widget } from "scripting"
import { Board, surface } from "./board"
import { cachedLoon, currentNode, loadLoon, LoonData, modes, shownGroups } from "./loon"
import { Plan, plans } from "./plans"
import { bytes, getPrefs, Style, widgetStyle } from "./settings"

function Lock({ style, data: d, plan }: { style: Style; data: LoonData | null; plan?: Plan }) {
  const url = Script.createRunURLScheme(Script.name, { page: style === "plan" ? "订阅" : "面板" })
  const quota = style === "plan"
  const first = d && shownGroups(d, getPrefs())[0]
  const title = quota ? "剩余额度" : d?.stale ? "上次记录" : modes[d?.mode ?? -1] || "Loon"
  const value = quota
    ? plan
      ? bytes(Math.max(0, plan.total - plan.used))
      : "请添加订阅"
    : !d
      ? "检查 MCP"
      : style === "traffic"
        ? "↓ " + bytes(d.download)
        : style === "lines" && first
          ? first.leaf
          : currentNode(d)
  if (Widget.family === "accessoryInline") return <Text widgetURL={url}>{title + " · " + value}</Text>
  if (Widget.family === "accessoryCircular")
    return (
      <Text font="caption" minScaleFactor={0.5} lineLimit={2} widgetURL={url}>
        {quota && plan ? Math.round((plan.used * 100) / plan.total) + "%" : d?.stale ? "缓存" : quota || style === "traffic" ? value : title}
      </Text>
    )
  return (
    <VStack alignment="leading" spacing={2} widgetURL={url}>
      <Text font="caption">{title}</Text>
      <Text font="headline" lineLimit={1} minScaleFactor={0.6}>
        {value}
      </Text>
    </VStack>
  )
}
async function run() {
  const style = widgetStyle(Widget.parameter)
  const size = Widget.family === "systemSmall" ? "small" : Widget.family === "systemMedium" ? "medium" : "large"
  const plan = plans()[0]
  let data: LoonData | null = null,
    error = ""
  if (style !== "plan") {
    const recent = Storage.get<LoonData>("loonplus.snapshot")
    if (recent && Date.now() - recent.t < 60000 && !Storage.get("loonplus.force")) {
      data = recent
    } else {
      Storage.remove("loonplus.force")
      const result = await Promise.race([loadLoon(), new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 9500))])
      data = result ? result.data : cachedLoon()
      error = result ? result.error : "读取超时"
    }
    const note = Storage.get<{ t: number; text: string }>("loonplus.note")
    if (note && Date.now() - note.t < 60000) error = note.text
  }
  const view = Widget.family.startsWith("accessory") ? (
    <Lock style={style} data={data} plan={plan} />
  ) : (
    <VStack widgetBackground={surface} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <Board style={style} size={size} data={data} plan={plan} error={error} />
    </VStack>
  )
  Widget.present(view, { policy: "after", date: new Date(Date.now() + getPrefs().refresh * 60000) })
}
run()
