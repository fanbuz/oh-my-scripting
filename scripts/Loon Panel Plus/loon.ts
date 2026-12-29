import { getPrefs, Prefs } from "./settings"
import { details, discover, forgetTools, mcp, modeArgument, selection, Tools } from "./mcp"

type Group = { name: string; now: string; leaf: string; subs: string[]; type: string; selectable: boolean; gone: boolean }
type NodeResult = { ms: number; ok: boolean; t: number; h: number[] }
export type LoonData = {
  t: number
  version: string
  mode: number
  final: string
  global: string
  groups: Group[]
  nodes: Record<string, NodeResult>
  warnings: string[]
  usedMemory?: number
  activeConns?: number
  download?: number
  upload?: number
  policy?: { name: string; bytes?: number; active?: number }
  canMode: boolean
  canSelect: boolean
  canTest: boolean
  stale?: boolean
}
const CACHE_KEY = "loonplus.snapshot"
const HISTORY_KEY = "loonplus.history"
export const modes = ["全局直连", "自动分流", "全局代理"]
export function activeGroup(d: LoonData, p: Prefs) {
  if (d.mode === 0) return
  const name = d.mode === 2 ? d.global : p.main || d.final
  if (name) return d.groups.find((g) => g.name === name)
  if (d.mode !== 2) return d.groups.find((g) => /^(final|match|(?:最终)?兜底(?:策略)?|漏网之鱼)$/i.test(g.name))
}
export function currentNode(d: LoonData) {
  if (d.mode === 0) return "DIRECT"
  const group = activeGroup(d, getPrefs())
  if (group) return group.gone ? "—" : group.leaf
  if (d.mode === 2) return d.global || "—"
  return getPrefs().main ? "—" : d.final || "—"
}
export function shownGroups(d: LoonData, p: Prefs) {
  const pinned = p.groups.flatMap((name) => d.groups.filter((g) => g.name === name))
  if (pinned.length) return pinned
  const manual = d.groups.filter((g) => g.selectable)
  return manual.length ? manual : d.groups
}
export function measurable(name: string) {
  return !!name && !/^(DIRECT|REJECT.*|—|PROXY)$/i.test(name)
}

const num = (n: unknown) => ((typeof n === "number" || (typeof n === "string" && n.trim() !== "")) && Number.isFinite(+n) && +n >= 0 ? +n : undefined)
const label = (n: any): string => (typeof n === "string" ? n : typeof n?.name === "string" ? n.name : "")
export function parseMode(x: any) {
  const key = String(x?.flowMode ?? x?.mode ?? x?.runningMode ?? "").toLowerCase()
  if (["0", "direct"].includes(key)) return 0
  if (["1", "rule", "auto"].includes(key)) return 1
  if (["2", "global", "proxy"].includes(key)) return 2
  return -1
}
function groupOf(x: any, prior?: Group): Group {
  const name = label(x) || prior?.name || ""
  const members = x.members ?? x.policies ?? x.children ?? x.options ?? x.subPolicies ?? x.nodes ?? x.all
  const subs: string[] = Array.isArray(members) ? [...new Set<string>(members.map(label).filter(Boolean))] : (prior?.subs ?? [])
  const now = label(x.selected ?? x.selectedPolicy ?? x.current ?? x.now) || prior?.now || ""
  const kind = String(x.type ?? x.policyType ?? prior?.type ?? "")
  const manual = x.manual ?? x.isManual ?? x.selectable
  const selectable = /url.?test|fallback|load.?balance|auto|ssid/i.test(kind)
    ? false
    : typeof manual === "boolean"
      ? manual
      : kind
        ? /^(select|selector|manual)$/i.test(kind)
        : (prior?.selectable ?? false)
  return { name, now, subs, leaf: now, type: kind || (selectable ? "manual" : ""), selectable, gone: !!(now && subs.length && !subs.includes(now)) }
}
export function resolveGroups(groups: Group[]) {
  const by = new Map(groups.map((g) => [g.name, g]))
  for (const group of groups) {
    let leaf = group.now
    const seen = new Set([group.name])
    while (leaf && by.has(leaf)) {
      if (seen.has(leaf)) {
        leaf = ""
        break
      }
      seen.add(leaf)
      leaf = by.get(leaf)!.now
    }
    group.leaf = leaf || "—"
  }
  return groups
}
type ReadOptions = { full?: boolean; detailMain?: boolean; group?: string; probe?: boolean }
async function readGroups() {
  const list: Group[] = []
  let offset = 0
  for (let page = 0; page < 12; page++) {
    const data = await mcp("loon_policy_list", offset ? { limit: 100, offset } : { limit: 100 })
    const items = data.items ?? data.groups ?? data.policies ?? (Array.isArray(data) ? data : null)
    if (!Array.isArray(items)) throw new Error("策略组数据格式未知")
    for (const item of items) if (label(item) && !list.some((g) => g.name === label(item))) list.push(groupOf(item))
    const next = num(data.nextOffset)
    if (!items.length || next === undefined || next <= offset) break
    offset = next
  }
  return resolveGroups(list)
}
async function enrich(groups: Group[], tools: Tools, key: string) {
  const group = groups.find((g) => g.name === key)
  if (!group || (group.subs.length && group.now && group.type)) return
  const action = tools.listed ? details(tools, key) : { name: "loon_policy_get", args: { group: key } }
  if (!action) return
  const r = await mcp(action.name, action.args)
  const x = r.group && typeof r.group === "object" ? r.group : r
  if (label(x) && label(x) !== key) throw new Error("策略组名称不一致")
  Object.assign(group, groupOf(x, group))
  resolveGroups(groups)
}
const available = (tools: Tools, name: string) => !tools.listed || tools.list.some((t) => t.name === name)
const history = () => Storage.get<Record<string, NodeResult>>(HISTORY_KEY) || {}
export const cachedLoon = (): LoonData | null => {
  const d = Storage.get<LoonData>(CACHE_KEY)
  return d ? { ...d, stale: true, canMode: false, canSelect: false, canTest: false } : null
}
export function clearLoonCache() {
  for (const k of [CACHE_KEY, HISTORY_KEY, "loonplus.note", "loonplus.force"]) Storage.remove(k)
  forgetTools()
}
function validStatus(s: any) {
  return (
    s &&
    typeof s === "object" &&
    [
      "flowMode",
      "mode",
      "runningMode",
      "vpnStatus",
      "version",
      "appVersion",
      "running",
      "activeProfile",
      "status",
      "connected",
      "isRunning",
      "build",
    ].some((k) => k in s)
  )
}
async function snapshot(options: ReadOptions): Promise<LoonData> {
  const status = await mcp("loon_status")
  if (!validStatus(status)) throw new Error("未识别到 Loon 状态，请检查 MCP 版本和权限")
  const tools = await discover(options.probe)
  const warnings: string[] = []
  const optional = async (tool: string, args: Record<string, string | number> = {}) => {
    if (!available(tools, tool)) return
    try {
      return await mcp(tool, args)
    } catch (e) {
      const message = (e as Error).message
      if (!warnings.includes(message)) warnings.push(message)
    }
  }
  const full = options.full !== false
  if (!tools.listed) warnings.push("未取得 MCP 工具清单，切换功能暂不可用")
  if (full && !available(tools, "loon_request_stats")) warnings.push("未开放请求统计，流量显示为 —")
  const prefs = getPrefs()
  const statsTool = tools.list.find((t) => t.name === "loon_request_stats")
  const supportsPolicy = !tools.listed || !!statsTool?.inputSchema?.properties?.policy
  if (full && prefs.monitor && statsTool && !supportsPolicy) warnings.push("当前版本未提供按策略统计")
  const [groups, stats, mem, ts, modeInfo] = await Promise.all([
    readGroups().catch((e) => {
      warnings.push(e.message)
      return [] as Group[]
    }),
    full ? optional("loon_request_stats") : undefined,
    full ? optional("loon_memory") : undefined,
    full && prefs.monitor && supportsPolicy ? optional("loon_request_stats", { policy: prefs.monitor }) : undefined,
    parseMode(status) < 0 && available(tools, "loon_mode_status") ? optional("loon_mode_status") : undefined,
  ])
  const mode = parseMode(modeInfo ?? status)
  if (mode < 0) warnings.push("当前未返回分流模式")
  const nodes = history()
  const download = num(stats?.downloadBytes),
    upload = num(stats?.uploadBytes)
  const td = num(ts?.downloadBytes),
    tu = num(ts?.uploadBytes)
  const d: LoonData = {
    t: Date.now(),
    version: label(status.appVersion ?? status.version),
    mode,
    final: label(status.finalPolicy ?? status.finalGroup),
    global: label(status.globalPolicy ?? status.globalGroup ?? status.globalProxy),
    groups,
    nodes,
    download,
    upload,
    usedMemory: num(mem?.usedBytes),
    activeConns: num(stats?.statuses?.active ?? stats?.active),
    policy: ts
      ? { name: prefs.monitor, bytes: td === undefined && tu === undefined ? undefined : (td ?? 0) + (tu ?? 0), active: num(ts.statuses?.active) }
      : undefined,
    canMode: mode >= 0 && [0, 1, 2].every((i) => modeArgument(tools, i)),
    canSelect: !!selection(tools, "", ""),
    canTest: available(tools, "loon_benchmark_node"),
    warnings,
  }
  const targets = new Set<string>()
  if (options.group) targets.add(options.group)
  const main = activeGroup(d, prefs)
  if (main && (options.detailMain || !main.now)) targets.add(main.name)
  if (full) for (const g of shownGroups(d, prefs).slice(0, 8)) if (!g.now || g.leaf === "—") targets.add(g.name)
  const fill = async (name: string) => {
    try {
      await enrich(groups, tools, name)
    } catch {
      if (!warnings.includes("部分策略组详情不可用")) warnings.push("部分策略组详情不可用")
    }
  }
  await Promise.all([...targets].map(fill))
  // Some Loon builds return names only in the list. Resolve nested selections
  // without walking unrelated groups or repeating a request in a cycle.
  let frontier = new Set(targets)
  if (main) frontier.add(main.name)
  const visited = new Set(frontier)
  for (let i = 0; i < 5 && frontier.size; i++) {
    const next = new Set<string>()
    for (const name of frontier) {
      const selected = groups.find((x) => x.name === name)?.now
      if (selected && !visited.has(selected) && groups.some((x) => x.name === selected)) {
        next.add(selected)
        visited.add(selected)
      }
    }
    await Promise.all([...next].filter((name) => !groups.find((x) => x.name === name)?.now).map(fill))
    frontier = next
  }
  if (full) Storage.set(CACHE_KEY, d)
  return d
}
export async function loadLoon(options: ReadOptions = {}) {
  try {
    const data = await snapshot(options)
    return { data, error: "" }
  } catch (e) {
    return { data: cachedLoon(), error: e instanceof Error ? e.message : "本机 MCP 不可用" }
  }
}
export function delayOf(raw: any): number | undefined {
  const v = raw?.delay ?? raw?.latency ?? raw?.ms ?? raw
  const parsed = typeof v === "string" ? v.match(/^\s*(\d+(?:\.\d+)?)\s*(?:ms|毫秒)?\s*$/i)?.[1] : v
  const n = num(parsed)
  return n !== undefined && n > 0 ? Math.round(n) : undefined
}
export async function testNode(name: string): Promise<LoonData> {
  if (!measurable(name)) throw new Error("当前没有可测速节点")
  const tools = await discover()
  if (!available(tools, "loon_benchmark_node")) throw new Error("请在 Loon 开放节点测速权限")
  const result = await mcp("loon_benchmark_node", { node: name }, 10)
  const raw = result.results?.[name] ?? result.result ?? result.delay ?? result.ms
  const ms = delayOf(raw)
  if (!ms && !/timeout|超时|failed|失败|^(-1|0)$/i.test(String(raw))) throw new Error("未返回该节点的延迟")
  const cache = Object.assign(Object.create(null) as Record<string, NodeResult>, history())
  const old = cache[name]
  cache[name] = { ok: !!ms, t: Date.now(), ms: ms || 0, h: [...(old?.h || []), ms || -1].slice(-24) }
  const sorted = Object.entries(cache)
    .sort((a, b) => b[1].t - a[1].t)
    .slice(0, 250)
  Storage.set(HISTORY_KEY, Object.fromEntries(sorted))
  return snapshot({})
}

export async function switchMember(name: string, node: string) {
  const tools = await discover(true)
  const groups = await readGroups()
  await enrich(groups, tools, name)
  const g = groups.find((x) => x.name === name)
  const action = selection(tools, name, node)
  if (!action || !g?.selectable) throw new Error("此组为自动策略，或未开放切换权限")
  if (!node || !g.subs.includes(node)) throw new Error("成员已变化，请刷新")
  if (g.now !== node) await mcp(action.name, action.args)
  const d = await snapshot({ group: name })
  if (d.groups.find((x) => x.name === name)?.now !== node) throw new Error("未确认切换结果，请在 Loon 核对")
  return d
}
export async function switchMode(mode: number) {
  const action = modeArgument(await discover(true), mode)
  if (!action) throw new Error("未开放兼容的模式切换接口")
  await mcp(action.name, action.args)
  const d = await snapshot({})
  if (d.mode !== mode) throw new Error("未确认模式变化，请在 Loon 核对")
  return d
}
export async function testCurrent() {
  const d = await snapshot({ full: false, detailMain: true })
  return testNode(currentNode(d))
}
