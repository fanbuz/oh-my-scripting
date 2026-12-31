// Stateful React-hook harness tests for Script Hub fine-grained subscriptions.
// Run from repository root: node --test tools/script-hub-tests/hooks.test.mjs
import { test, beforeEach, after } from "node:test"
import assert from "node:assert/strict"
import { registerHooks } from "node:module"
import fs from "node:fs"
import path from "node:path"
import os from "node:os"

// Minimal React-like stateful hook runtime that mirrors Scripting's useObservable root re-render semantics.
const instances = new Map()
let currentInstance = null

function createComponent(name, renderFn) {
  const inst = {
    name,
    renderFn,
    hooks: [],
    hookIndex: 0,
    effects: [],
    renders: 0,
    lastProps: undefined,
    lastResult: undefined,
    mounted: true,
    render(props = inst.lastProps) {
      if (!inst.mounted) return
      inst.lastProps = props
      inst.hookIndex = 0
      inst.pendingEffects = []
      const prev = currentInstance
      currentInstance = inst
      try {
        inst.renders++
        inst.lastResult = inst.renderFn(props)
      } finally {
        currentInstance = prev
      }
      for (const eff of inst.pendingEffects) {
        if (typeof eff.cleanup === "function") eff.cleanup()
        eff.cleanup = eff.setup()
      }
      return inst.lastResult
    },
    unmount() {
      inst.mounted = false
      for (const hook of inst.hooks) {
        if (hook && hook.__isEffect && typeof hook.cleanup === "function") hook.cleanup()
      }
    },
  }
  instances.set(name, inst)
  return inst
}

function nextHook(init) {
  const inst = currentInstance
  if (!inst) return init()
  const idx = inst.hookIndex++
  if (idx >= inst.hooks.length) inst.hooks.push(init())
  return inst.hooks[idx]
}

function depsChanged(prev, next) {
  if (!prev || !next || prev.length !== next.length) return true
  for (let i = 0; i < prev.length; i++) if (!Object.is(prev[i], next[i])) return true
  return false
}

const root = fs.mkdtempSync(path.join(os.tmpdir(), "script-hub-hooks-"))
for (const name of ["scripts", "tmp", "docs"]) fs.mkdirSync(path.join(root, name))
const store = new Map()

globalThis.Storage = {
  get: key => structuredClone(store.get(key)),
  set: (key, value) => { store.set(key, structuredClone(value)); return true },
  remove: key => store.delete(key),
}
globalThis.FileManager = {
  scriptsDirectory: path.join(root, "scripts"),
  temporaryDirectory: path.join(root, "tmp"),
  documentsDirectory: path.join(root, "docs"),
  appGroupDocumentsDirectory: root,
  isiCloudEnabled: false,
  isFileStoredIniCloud: () => false,
  existsSync: fs.existsSync,
  readAsStringSync: file => fs.readFileSync(file, "utf8"),
  writeAsStringSync: (file, data) => fs.writeFileSync(file, data),
}
globalThis.Dialog = { alert: async () => {}, confirm: async () => true, actionSheet: async () => 0 }
globalThis.HapticFeedback = { selection() {}, notificationSuccess() {}, notificationWarning() {} }

const scriptingExports = {
  Path: path,
  Script: { name: "Script Hub", metadata: { version: "1.3.0" } },
  Widget: { reloadAll() {} },
  Device: { systemLanguageCode: "zh" },
  fetch: async () => { throw new Error("unexpected network") },
  useRef(initial) {
    return nextHook(() => ({ current: initial }))
  },
  useState(initial) {
    const inst = currentInstance
    const cell = nextHook(() => ({
      value: typeof initial === "function" ? initial() : initial,
    }))
    const setState = (update) => {
      const next = typeof update === "function" ? update(cell.value) : update
      if (!Object.is(cell.value, next)) {
        cell.value = next
        if (inst && inst.mounted) inst.render()
      }
    }
    return [cell.value, setState]
  },
  useEffect(setup, deps) {
    const inst = currentInstance
    const cell = nextHook(() => ({ __isEffect: true, deps: undefined, cleanup: undefined, setup }))
    if (deps === undefined || depsChanged(cell.deps, deps)) {
      cell.deps = deps
      cell.setup = setup
      if (inst) inst.pendingEffects.push(cell)
      else cell.cleanup = setup()
    }
  },
  // Mirrors Scripting's real useObservable: calling setValue re-renders the owning component!
  useObservable(init) {
    const inst = currentInstance
    return nextHook(() => {
      const listeners = new Set()
      const obs = {
        value: typeof init === "function" ? init() : init,
        setValue(next) {
          obs.value = next
          listeners.forEach((fn) => fn(next))
          if (inst && inst.mounted) inst.render()
        },
        subscribe(fn) { listeners.add(fn) },
        unsubscribe(fn) { listeners.delete(fn) },
      }
      return obs
    })
  },
}

globalThis.__HOOK_TEST_EXPORTS__ = scriptingExports
const hub = new URL("../../scripts/Script Hub/", import.meta.url)
registerHooks({
  resolve(name, context, next) {
    if (name === "scripting") return { shortCircuit: true, url: "data:text/javascript,export const { Path, Script, Widget, Device, fetch, useRef, useState, useEffect, useObservable } = globalThis.__HOOK_TEST_EXPORTS__" }
    if (context.parentURL?.startsWith(hub.href) && name.startsWith(".")) return next(name + ".ts", context)
    return next(name, context)
  },
})

const { useHub, useChannel, useSelector, createChannel, emitChannel, sameInstallProgress } = await import(new URL("hub.ts", hub))
const { unfinishedNotices } = await import(new URL("installer.ts", hub))
const { normalizeEntry, OFFICIAL_ID } = await import(new URL("registry.ts", hub))

beforeEach(() => {
  store.clear()
  for (const inst of instances.values()) inst.unmount()
  instances.clear()
})

after(() => fs.rmSync(root, { recursive: true, force: true }))

test("P0-2: useSelector returns fresh value across A -> B -> A filter switches", () => {
  const favorites = createChannel(new Set(["alpha"]))
  const EMPTY = new Set()
  const catalog = createComponent("Catalog", ({ filter }) =>
    useSelector(favorites, (set) => filter === "favorites" ? set : EMPTY, Object.is, [filter]),
  )

  // Step 1: Enter favorites -> sees alpha
  assert.deepEqual([...catalog.render({ filter: "favorites" })], ["alpha"])

  // Step 2: Switch to all -> mutate favorites (remove alpha, add beta)
  assert.equal(catalog.render({ filter: "all" }).size, 0)
  emitChannel(favorites, new Set(["beta"]))
  // Catalog must NOT re-render while on "all" filter
  assert.equal(catalog.renders, 2)

  // Step 3: Switch back to favorites -> MUST see beta, NOT stale alpha!
  assert.deepEqual([...catalog.render({ filter: "favorites" })], ["beta"])
})

test("P1-1 & P1-5: favorite and full install stages trigger 0 root, discover, background-installed, and unrelated-button re-renders", () => {
  const entries = Array.from({ length: 40 }, (_, i) =>
    normalizeEntry({ name: `Script ${i}`, slug: `script-${i}`, version: "1.0.0" }, OFFICIAL_ID),
  )
  const now = Date.now()
  Storage.set("script-hub.settings", { fileAccessEnabled: false })
  Storage.set("script-hub.index", { savedAt: now, snapshots: { [OFFICIAL_ID]: { entries, refreshedAt: now } } })

  const rootComp = createComponent("ReadyApp", () => useHub())
  const app = rootComp.render()
  // Re-rendering root returns the exact same stable Hub object reference.
  assert.equal(rootComp.render(), app)
  const rootRendersBefore = rootComp.renders

  const discoverComp = createComponent("Discover", () => useChannel(app.channels.catalog))
  discoverComp.render()

  // Mirrors InstalledPage's exact installing subscription (must stay silent when no unfinished notices exist).
  const installedPageComp = createComponent("InstalledPage", () =>
    useSelector(app.channels.installing, (progress) => !!progress && unfinishedNotices().length > 0),
  )
  installedPageComp.render()

  const favButtons = entries.map((entry) => {
    const comp = createComponent(`Fav-${entry.canonicalId}`, () =>
      useSelector(app.channels.favorites, (set) => set.has(entry.canonicalId), Object.is, [entry.canonicalId]),
    )
    comp.render()
    return { entry, comp }
  })

  const actionPills = entries.map((entry) => {
    const comp = createComponent(`Pill-${entry.canonicalId}`, () =>
      useSelector(
        app.channels.installing,
        (progress) => progress && progress.id === entry.canonicalId ? progress : undefined,
        sameInstallProgress,
        [entry.canonicalId],
      ),
    )
    comp.render()
    return { entry, comp }
  })

  // 1. Toggle favorite on Script 0
  app.favorite(entries[0], true)

  assert.equal(rootComp.renders, rootRendersBefore, "Root component must not re-render on favorite")
  assert.equal(discoverComp.renders, 1, "DiscoverPage must not re-render on favorite")
  assert.equal(installedPageComp.renders, 1, "Background InstalledPage must not re-render on favorite")
  assert.equal(favButtons[0].comp.renders, 2, "Only the toggled FavoriteButton re-renders")
  assert.equal(favButtons[0].comp.lastResult, true)
  for (let i = 1; i < favButtons.length; i++) {
    assert.equal(favButtons[i].comp.renders, 1, `Unrelated FavoriteButton ${i} must not re-render`)
  }

  // 2. Drive full install progress stages on Script 0 (preparing -> downloading -> confirming -> writing -> idle)
  const targetId = entries[0].canonicalId
  for (const stage of ["preparing", "downloading", "confirming", "writing"]) {
    emitChannel(app.channels.installing, { id: targetId, update: false, stage })
  }
  emitChannel(app.channels.installing, undefined)

  assert.equal(rootComp.renders, rootRendersBefore, "Root component must not re-render across install stages")
  assert.equal(discoverComp.renders, 1, "DiscoverPage must not re-render across install stages")
  assert.equal(installedPageComp.renders, 1, "Background InstalledPage must not re-render across install stages")
  assert.equal(actionPills[0].comp.renders, 6, "Target ActionPill renders initial + 4 stages + idle")
  for (let i = 1; i < actionPills.length; i++) {
    assert.equal(actionPills[i].comp.renders, 1, `Unrelated ActionPill ${i} must not re-render`)
  }

  // Unmount cleans up all channel listeners without leaks
  assert.equal(app.channels.favorites.listeners.size, 40)
  assert.equal(app.channels.installing.listeners.size, 41)
  for (const { comp } of favButtons) comp.unmount()
  for (const { comp } of actionPills) comp.unmount()
  installedPageComp.unmount()
  assert.equal(app.channels.favorites.listeners.size, 0)
  assert.equal(app.channels.installing.listeners.size, 0)
})

const { usePagedRows } = await import(new URL("pages/pagination.ts", hub))

function pagedList() {
  return createComponent("PagedList", ({ rows, key }) => usePagedRows(
    rows, key,
    (entry, onAppear) => ({ entry, onAppear }),
    (action) => ({ action }),
  ))
}

test("catalog appends one batch near the end, reuses rows and ignores late callbacks", () => {
  const list = pagedList()
  const rows = Array.from({ length: 87 }, (_, i) => i)
  const first = list.render({ rows, key: "downloads" })
  assert.equal(first.length, 21)
  assert.equal(first[0].onAppear, undefined)
  first[14].onAppear()
  const second = list.lastResult
  assert.equal(second.length, 41)
  for (let i = 0; i < 20; i++) assert.equal(second[i], first[i])
  second[39].onAppear()
  first[19].onAppear()
  first.at(-1).action()
  assert.equal(list.lastResult.length, 61)
  assert.equal(list.renders, 3)
  assert.equal(list.render().length, 61)
})

test("catalog preserves depth on data changes and resets even on A -> B -> A", () => {
  const list = pagedList()
  const rows = Array.from({ length: 85 }, (_, i) => i)
  const first = list.render({ rows, key: "all" })
  first.at(-1).action()
  const old = list.lastResult[39]
  const refreshed = list.render({ rows: rows.slice(1), key: "all" })
  assert.equal(refreshed.length, 41)
  assert.equal(refreshed[0].entry, 1)
  old.onAppear()
  assert.equal(list.lastResult, refreshed)
  assert.equal(list.render({ rows, key: "favorites" }).length, 21)
  assert.equal(list.render({ rows, key: "all" }).length, 21)
  first[19].onAppear()
  assert.equal(list.lastResult.length, 21)
  for (const key of ["sort", "tag", "search", ""]) {
    list.lastResult.at(-1).action()
    assert.equal(list.lastResult.length, 41)
    assert.equal(list.render({ rows, key }).length, 21)
  }
})

test("load more alone reaches the last script without onAppear or an extra footer", () => {
  for (const total of [0, 1, 20, 21, 40, 188]) {
    const list = pagedList()
    const rows = Array.from({ length: total }, (_, i) => i)
    list.render({ rows, key: "search" })
    for (let i = 20; i < total; i += 20) list.lastResult.at(-1).action()
    assert.deepEqual(list.lastResult.map(view => view.entry), rows)
  }
})
