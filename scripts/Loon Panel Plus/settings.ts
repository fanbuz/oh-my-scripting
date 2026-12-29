export const styles = {
  overview: "总览",
  lines: "常用线路",
  traffic: "请求统计",
  plan: "订阅用量",
}
export type Style = keyof typeof styles
export type Prefs = {
  port: number
  main: string
  groups: string[]
  monitor: string
  style: Style
  refresh: number
}
const defaults: Prefs = {
  port: 9270,
  main: "",
  groups: [],
  monitor: "",
  style: "overview",
  refresh: 30,
}
const secret = "loonplus.mcp"
export function getPrefs(): Prefs {
  const saved = Storage.get<Prefs>("loonplus.prefs")
  if (!saved) savePrefs(defaults)
  return { ...defaults, ...saved }
}
export function savePrefs(p: Prefs) {
  Storage.set("loonplus.prefs", p)
}
export const getApiUrl = () => "http://127.0.0.1:" + getPrefs().port + "/mcp"
export const getApiSecret = () => Keychain.get(secret) || ""
export function saveSecret(value: string) {
  if (!value) {
    if (getApiSecret() && !Keychain.remove(secret)) throw new Error("无法移除密钥")
  } else if (!Keychain.set(secret, value)) throw new Error("无法保存到钥匙串")
}
export function widgetStyle(param?: string): Style {
  const name = param?.trim().toLowerCase()
  return name && Object.prototype.hasOwnProperty.call(styles, name) ? (name as Style) : getPrefs().style
}
export function bytes(value?: number) {
  if (value == null) return "—"
  const units = ["B", "KB", "MB", "GB", "TB", "PB"]
  let n = value,
    i = 0
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024
    i++
  }
  return n.toFixed(n < 10 && i ? 1 : 0) + " " + units[i]
}
export function time(t: number, date = false) {
  const d = new Date(t)
  const pad = (v: number) => String(v).padStart(2, "0")
  return (date ? d.getMonth() + 1 + "/" + d.getDate() + " " : "") + pad(d.getHours()) + ":" + pad(d.getMinutes())
}
