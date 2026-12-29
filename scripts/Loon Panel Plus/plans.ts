import { fetch } from "scripting"

type Usage = { used: number; total: number; expires?: number }
export type Plan = Usage & {
  id: string
  name: string
  t: number
  history: { date: string; used: number }[]
}
const key = "loonplus.plans"
const address = (id: string) => key + "." + id
export const plans = () => Storage.get<Plan[]>(key) ?? []

export function parseUsage(header?: string | null): Usage {
  const values: Record<string, number> = {}
  for (const part of (header || "").split(/[;,]/)) {
    const pair = /^\s*(upload|download|total|expire)\s*=\s*(\d+)\s*$/i.exec(part)
    if (pair && Number.isSafeInteger(+pair[2])) values[pair[1].toLowerCase()] = +pair[2]
  }
  const { upload, download, total, expire } = values
  if (!total || upload == null || download == null) throw new Error("未收到完整的 Subscription-Userinfo 用量和额度")
  return { used: upload + download, total, expires: expire ? expire * 1000 : undefined }
}
async function query(url: string) {
  if (!/^https:\/\/[^/\s?#@]+(?:[/?][^\s]*)?$/i.test(url)) throw new Error("请填写完整的 HTTPS 订阅地址")
  let res
  try {
    res = await fetch(url, { timeout: 10, handleRedirect: async () => null })
  } catch {
    throw new Error("订阅连接失败，请检查地址及网络")
  }
  if (!res.ok) throw new Error("订阅服务返回 HTTP " + res.status)
  return parseUsage(res.headers.get("subscription-userinfo"))
}
function record(id: string, name: string, usage: Usage) {
  const list = plans()
  const history = list.find((p) => p.id === id)?.history ?? []
  const d = new Date()
  const date = [d.getFullYear(), d.getMonth() + 1, d.getDate()].join("/")
  const next = { id, name, ...usage, t: Date.now(), history: [...history.filter((h) => h.date !== date), { date, used: usage.used }].slice(-30) }
  Storage.set(key, [next, ...list.filter((p) => p.id !== id)])
}
export async function addPlan(name: string, url: string) {
  if (!name || /https?:\/\/|[?&].*=/i.test(name)) throw new Error("请使用简短的显示名称")
  if (plans().some((p) => p.name === name)) throw new Error("订阅名称已存在")
  const usage = await query(url)
  const id = String(Date.now())
  if (!Keychain.set(address(id), url)) throw new Error("无法保存订阅地址到钥匙串")
  record(id, name, usage)
}
export async function refreshPlan(p: Plan) {
  const url = Keychain.get(address(p.id))
  if (!url) throw new Error("地址不可用，请重新添加订阅")
  const usage = await query(url)
  if (plans().some((it) => it.id === p.id)) record(p.id, p.name, usage)
}
export function removePlan(id: string) {
  if (Keychain.get(address(id)) && !Keychain.remove(address(id))) throw new Error("无法从钥匙串移除地址")
  Storage.set(
    key,
    plans().filter((p) => p.id !== id),
  )
}
export function expiry(p: Plan) {
  if (!p.expires) return "未提供到期日"
  const d = new Date(p.expires)
  return p.expires < Date.now() ? "已过期" : d.getMonth() + 1 + " 月 " + d.getDate() + " 日到期"
}
