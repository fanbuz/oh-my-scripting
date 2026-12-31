// Node 24+. Install typescript locally to include the TSX page renders.
import { after, test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { createRequire, registerHooks } from "node:module"
import * as runtime from "./runtime.mjs"

after(() => fs.rmSync(runtime.root, { recursive: true, force: true }))
const require = createRequire(import.meta.url)
let ts
try { ts = require("typescript") } catch (error) {
  if (error.code !== "MODULE_NOT_FOUND") throw error
}

// Render only, without running effects (network, permissions, timers).
let rootView, refs, index
const scripting = {
  ...runtime,
  Device: { ...runtime.Device, systemVersion: "27", screen: { width: 402 } },
  Script: { ...runtime.Script, metadata: { version: "1.3.0" }, exit() {} },
  Navigation: { present({ element }) { rootView = element }, useDismiss: () => () => {} },
  useEffect() {},
  useMemo: init => init(),
  useState(init) {
    const cell = refs[index++] ??= { value: typeof init === "function" ? init() : init }
    return [cell.value, next => { cell.value = typeof next === "function" ? next(cell.value) : next }]
  },
  useRef: current => refs[index++] ??= { current },
  useObservable: value => ({ value }),
}
const native = `Button Capsule ContentUnavailableView DisclosureGroup EmptyView EnvironmentValuesReader
  Group HStack Image Label List Markdown Menu NavigationStack ProgressView Rectangle RoundedRectangle
  ScrollView Section Spacer Tab TabView Text TextField VStack ZStack`
for (const name of native.split(/\s+/)) scripting[name] = name
// The Home tab only uses this when it is a function, as it is on the phone.
scripting.ScrollViewReader = function ScrollViewReader({ children }) { return children({ scrollTo() {} }) }
// Scripting's own readers call their children. Anywhere else, a function reaches the renderer
// in place of a view and the whole page fails with "undefined is not an object (evaluating 't.__type__')".
const readers = new Set(["ScrollViewReader", "EnvironmentValuesReader"])
globalThis.__views = scripting
globalThis.jsx = (type, props, ...children) => {
  props = { ...props }
  if (children.length) props.children = children.length === 1 ? children[0] : children
  return { type, props }
}
globalThis.Fragment = "Fragment"
const hub = new URL("../../scripts/Script Hub/", import.meta.url)
registerHooks({
  resolve(name, context, next) {
    if (name === "scripting") return {
      shortCircuit: true,
      url: "data:text/javascript,export const {" + Object.keys(scripting).join(",") + "} = globalThis.__views",
    }
    if (context.parentURL?.startsWith(hub.href) && name.startsWith(".")) {
      return next(name + (fs.existsSync(new URL(name + ".ts", context.parentURL)) ? ".ts" : ".tsx"), context)
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (!url.startsWith(hub.href) || !url.endsWith(".tsx")) return next(url, context)
    const result = ts.transpileModule(fs.readFileSync(new URL(url), "utf8"), {
      fileName: url, reportDiagnostics: true, compilerOptions: {
        target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
        jsx: ts.JsxEmit.React, jsxFactory: "jsx", jsxFragmentFactory: "Fragment",
      },
    })
    assert.deepEqual(result.diagnostics, [])
    return { shortCircuit: true, format: "module", source: result.outputText }
  },
})

const { normalizeEntry, OFFICIAL_ID } = await import(new URL("registry.ts", hub))
const { useHub, prepareHub } = await import(new URL("hub.ts", hub))
const notes = "Release notes and compatibility details. ".repeat(15)
const entries = Array.from({ length: 188 }, (_, i) => normalizeEntry({
  name: "Script " + i, slug: "script-" + i, repo: "author" + i + "/demo", path: ".",
  author: { github: "author" + i }, summary: { en: "Demo widget " + i }, trust: "official",
  version: "2.0.0", versionUpdatedAt: "2026-12-01", downloadCount: 1000 - i, stars: 10,
  capabilities: ["widget"], tags: ["demo", "widget"], permissions: ["fileSystem"],
  changelog: notes, releaseNotes: notes,
  releaseHistory: Array.from({ length: 5 }, (_, j) => ({ tag: "v" + j, downloads: j, notes })),
}, OFFICIAL_ID))
const scripts = entries.slice(0, 100).map(({ name, author, localizedNames }, i) => ({
  name, author, localizedNames, version: i % 5 ? "2.0.0" : "1.0.0", versionStatus: "available",
}))
const now = Date.now()
Storage.set("script-hub.settings", {
  fileAccessEnabled: true, access: "enabled",
  bindings: Object.fromEntries(entries.slice(0, 99).map(e => [e.name, e.canonicalId])),
})
Storage.set("script-hub.installed", { savedAt: now, scripts })
Storage.set("script-hub.index", { savedAt: now, snapshots: { [OFFICIAL_ID]: { entries, refreshedAt: now } } })
const startup = await prepareHub()

// Count each object once per component, including arrays and collection contents.
// Long strings are leaves. Functions never expose their closures.
function nodes(value, seen = new Set()) {
  if (typeof value === "function") return 0
  if (!value || typeof value !== "object") return 1
  if (seen.has(value)) return 0
  seen.add(value)
  let count = 1
  for (const child of Object.values(value)) count += nodes(child, seen)
  if (value instanceof Map) for (const [k, v] of value) count += nodes(k, seen) + nodes(v, seen)
  if (value instanceof Set) for (const item of value) count += nodes(item, seen)
  return count
}

function render(view, slots = []) {
  refs = slots
  index = 0
  return view.type(view.props)
}

test("the Hub keeps the registry out of enumerable props", t => {
  const slots = []
  const app = render(jsx(useHub, { startup }), slots)
  assert.equal(app.activity.value, startup.data)
  assert.equal(app.channels.catalog.value.entries.length, 188)
  assert.equal(app.channels.installed.value.matches.length, 100)
  assert.ok(app.activity.value.entries[0].releaseHistory[0].notes.length >= 500)
  const close = () => {}
  assert.equal(render(jsx(useHub, { startup, close }), slots), app)
  assert.equal(app.close, close)
  t.diagnostic("Hub " + nodes(app))
  assert.equal(nodes(app), 1)
  for (const key of Reflect.ownKeys(app)) assert.equal(Object.getOwnPropertyDescriptor(app, key).enumerable, false)
  // Startup is handed over once. Keep it a plain object that survives being copied.
  assert.deepEqual(Object.keys(startup).sort(), ["clearedAt", "data"])
})

test("enumerable props stay bounded on each rendered page", { skip: !ts && "requires typescript" }, async t => {
  const { HomeHub } = await import(new URL("home.tsx", hub))
  const { t: labels } = await import(new URL("i18n.ts", hub))
  await import(new URL("index.tsx", hub))
  const { CatalogPage } = await import(new URL("pages/catalog.tsx", hub))
  const { DetailPage } = await import(new URL("pages/detail.tsx", hub))
  const { InstalledPage } = await import(new URL("pages/installed.tsx", hub))
  const { SourcesPage } = await import(new URL("pages/sources.tsx", hub))
  const peaks = {}
  function page(label, root, slots) {
    const views = [], seen = new Set()
    function visit(value) {
      if (!value || typeof value !== "object" || seen.has(value)) return
      seen.add(value)
      const children = [value.props?.children].flat(Infinity)
      if (children.some(child => typeof child === "function")) {
        assert.ok(readers.has(value.type.name ?? value.type), (value.type.name ?? value.type) + " got a function as a child")
      }
      if (value.type === "Button") views.push(value)
      if (typeof value.type === "function" && value.props) {
        const name = value.type.name
        const size = nodes(value.props)
        if (!peaks[name] || size > peaks[name].size) peaks[name] = { label, size }
        views.push(value)
        visit(render(value, value === root ? slots : undefined))
      } else if (value.type === "EnvironmentValuesReader") {
        visit(value.props.children({ dynamicTypeSize: "large" }))
      } else {
        for (const child of Object.values(value)) visit(child)
      }
    }
    visit(root)
    return name => views.filter(view => (view.type.name ?? view.type) === name)
  }
  for (const root of [jsx(HomeHub), rootView]) {
    const ready = render(root).props.content(startup)
    const home = page(ready.type.name, ready)
    assert.equal(home("ShelfRow").length, 36)
  }
  const app = render(jsx(useHub, { startup }))
  const catalog = jsx(CatalogPage, { app, initialSort: "downloads" })
  const slots = []
  for (let start = 0; start < entries.length; start += 20) {
    const count = Math.min(start + 20, entries.length)
    const rows = page("downloads " + count, catalog, slots)("CatalogRow")
    assert.equal(rows.length, count)
    if (count < entries.length) rows.at(-1).props.onAppear()
  }
  const installed = page("installed", jsx(InstalledPage, { app }))
  assert.equal(installed("MatchedRow").length, 99)
  assert.equal(installed("WeakRow").length, 1)
  const detail = jsx(DetailPage, { app, entry: startup.data.entries[0] })
  const settings = jsx(SourcesPage, { app })
  for (const [root, label, title, sheet] of [
    [detail, "detail", labels.readReadme, "ReadmeSheet"],
    [detail, "detail", labels.versionHistory, "VersionHistorySheet"],
    [settings, "settings", labels.addSource, "AddSource"],
  ]) {
    const slots = []
    const views = page(label, root, slots)
    if (root === detail) assert.equal(views("FavoriteButton").length, 1)
    views("Button").find(button => button.props.title === title).props.action()
    assert.equal(page(sheet, root, slots)(sheet).length, 1)
  }
  t.diagnostic(Object.entries(peaks).map(([name, { size }]) => name + " " + size).join(", "))
  // Allow the nine entries in a shelf, but never a full batch of 20. The one navigation container
  // of a page (and the reader inside it) holds the visible list itself, about 100 nodes per row.
  // ReadyHome and ReadyApp receive the startup data a single time.
  const containers = new Set(["DestinationHost", "ScrollViewReader", "ReadyHome", "ReadyApp"])
  assert.deepEqual(Object.entries(peaks).filter(([name, { size }]) => size >= (containers.has(name) ? 25_000 : 1500)), [])
})

test("damaged saved data never keeps either entry from opening", { skip: !ts && "requires typescript" }, async t => {
  const { HomeHub } = await import(new URL("home.tsx", hub))
  await import(new URL("index.tsx", hub))
  const good = structuredClone(Object.fromEntries(runtime.store))
  t.after(() => { for (const [key, value] of Object.entries(good)) Storage.set(key, value) })
  const index = change => {
    const value = structuredClone(good["script-hub.index"])
    change(value.snapshots[OFFICIAL_ID].entries[3])
    return { "script-hub.index": value }
  }
  const settings = patch => ({ "script-hub.settings": { ...good["script-hub.settings"], ...patch } })
  const locals = scripts => ({ "script-hub.installed": { savedAt: now, scripts } })
  const cases = {
    summary: index(entry => { entry.summary.zh = 1 }),
    names: index(entry => { entry.localizedNames.en = {} }),
    author: index(entry => { entry.author.name = [] }),
    favorites: settings({ favorites: {} }), sources: settings({ sources: null }),
    pending: settings({ pending: "x" }), bindings: settings({ bindings: null }),
    locals: locals(null), local: locals([null, { name: 1 }, scripts[0]]),
  }
  function visit(value, seen = new Set()) {
    if (!value || typeof value !== "object" || seen.has(value)) return 0
    seen.add(value)
    if (typeof value.type === "function" && value.props) return (value.type.name === "ShelfRow") + visit(render(value), seen)
    return Object.values(value).reduce((count, child) => count + visit(child, seen), 0)
  }
  for (const [name, damaged] of Object.entries(cases)) {
    for (const [key, value] of Object.entries({ ...good, ...damaged })) Storage.set(key, value)
    const loaded = await prepareHub()
    for (const root of [jsx(HomeHub), rootView]) {
      // The runtime may keep a copy of the state it is given.
      const rows = visit(render(root).props.content({ ...loaded }))
      // Only a damaged index has to be fetched again. Everything else still shows the list.
      assert.equal(rows, "script-hub.index" in damaged ? 0 : 36, name)
    }
    if (name === "local") assert.equal(loaded.data.locals.length, 1)
  }
})
