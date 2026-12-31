// Run from the repository root with Node 24+.
import { test, beforeEach, afterEach, after } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { registerHooks } from "node:module"
import { setTimeout as wait } from "node:timers/promises"
import { AppEvents, Script, root, network, prompts, imports, store } from "./runtime.mjs"

const hub = new URL("../../scripts/Script Hub/", import.meta.url)
registerHooks({
  resolve(name, context, next) {
    if (name === "scripting") return { shortCircuit: true, url: new URL("./runtime.mjs", import.meta.url).href }
    if (context.parentURL?.startsWith(hub.href) && name.startsWith(".")) return next(name + ".ts", context)
    return next(name, context)
  },
})
const { useHub } = await import(new URL("hub.ts", hub))
const { useResume, useEntryVisibility, useVisibleResume } = await import(new URL("checks.ts", hub))
const { normalizeEntry, OFFICIAL_ID } = await import(new URL("registry.ts", hub))
const raw = {
  name: "Demo", slug: "demo", repo: "sample/demo", path: ".", trust: "official",
  version: "2.0.0", author: { github: "sample" }, sha256: "a".repeat(64),
}
const entry = normalizeEntry(raw, OFFICIAL_ID)
const folder = FileManager.scriptsDirectory + "/Demo"
const disk = root + "/script-hub-cache.json"
const settings = "script-hub.settings"
const cache = "script-hub.index"
const grant = ["fileSystem"]
const local = JSON.stringify({ ...raw, version: "1.0.0", remoteResource: { url: "https://github.com/sample/demo" } })
FileManager.writeAsStringSync = fs.writeFileSync
const writes = []
const requests = []
const stops = []
const snapshot = (time) => ({ savedAt: time, snapshots: { [OFFICIAL_ID]: { entries: [entry], refreshedAt: time } } })
const response = (url, value) => ({ ok: true, url, headers: new Headers(), text: async () => JSON.stringify(value) })
const ready = app => !app.activity.value.scanning && app.channels.installed.value.updatesCount === 1

async function until(condition) {
  for (let i = 0; i < 300; i++) {
    if (condition()) return
    await wait(5)
  }
  assert.fail("Timed out waiting for " + condition)
}

function start(app = useHub()) {
  const checks = useResume(app)
  stops.push(checks.stop)
  checks.start(true)
  return { app, checks }
}

function blockLoad() {
  const gate = Promise.withResolvers()
  network.respond = async url => {
    if (url.endsWith("downloads.json")) return response(url, {})
    await gate.promise
    return response(url, { scripts: [raw] })
  }
  return gate
}

function blockPrompt() {
  const gate = Promise.withResolvers()
  Script.requestAccess = apis => { requests.push(apis); return gate.promise }
  return gate
}

beforeEach(t => {
  fs.rmSync(disk, { force: true })
  fs.mkdirSync(folder, { recursive: true })
  fs.writeFileSync(folder + "/script.json", local)
  store.clear()
  Storage.set(cache, snapshot(Date.now() - 1000))
  prompts.length = imports.length = writes.length = requests.length = 0
  network.respond = () => { throw new Error("offline") }
  Script.requestAccess = async apis => { requests.push(apis); return grant }
  for (const name of ["createDirectory", "writeAsData", "writeAsString", "writeAsStringSync", "copyFile", "rename", "remove"]) {
    const original = FileManager[name]
    t.mock.method(FileManager, name, (...args) => {
      if (args.some(value => typeof value === "string" && value.startsWith(FileManager.scriptsDirectory))) writes.push(name)
      return original(...args)
    })
  }
})
afterEach(() => {
  for (const stop of stops.splice(0)) stop()
  assert.deepEqual(writes, [])
  assert.equal(fs.readFileSync(folder + "/script.json", "utf8"), local)
  assert.deepEqual(prompts, [])
})
after(() => fs.rmSync(root, { recursive: true, force: true }))

test("first open with a cached list asks once, compares once, and never installs or links", async t => {
  const read = t.mock.method(FileManager, "readDirectory")
  const gate = blockPrompt()
  const { app, checks } = start()
  assert.equal(app.channels.catalog.value.entries.length, 1)
  assert.equal(requests.length, 0)
  await until(() => requests.length === 1)
  assert.equal(read.mock.callCount(), 0)
  checks.stop()
  checks.start(false)
  gate.resolve(grant)
  await until(() => ready(app))
  checks.start(false)
  await wait(10)
  assert.deepEqual(requests, [grant])
  assert.equal(read.mock.callCount(), 1)
  assert.equal(app.activity.value.settings.access, "enabled")
  assert.deepEqual(Storage.get(settings).bindings, {})
  assert.deepEqual(imports, [])
})

test("an already allowed system result enables an off upgrade without a second dialog or linking an old import", async () => {
  const pending = { canonicalId: entry.canonicalId, localName: "Demo", existed: false, at: Date.now(), recordId: "old" }
  Storage.set(settings, { access: "off", pending: [pending], favorites: ["keep"] })
  Storage.set("script-hub.history", [{ id: "old", status: "launched", targetVersion: "1.0.0" }])
  const { app } = start()
  await until(() => app.activity.value.history[0]?.status === "verified")
  assert.ok(ready(app))
  assert.deepEqual(requests, [grant])
  assert.deepEqual(Storage.get(settings).favorites, ["keep"])
  assert.deepEqual(Storage.get(settings).bindings, {})
})

for (const outcome of ["denied", "error"]) {
  test(outcome + " persists across launches, keeps native import and allows an explicit recheck", async () => {
    Script.requestAccess = async apis => {
      requests.push(apis)
      if (outcome === "error") throw new Error("unavailable")
      return []
    }
    const first = start()
    await until(() => first.app.activity.value.settings.access === "denied")
    first.checks.stop()
    const { app } = start()
    await wait(10)
    assert.equal(requests.length, 1)
    assert.equal(app.channels.catalog.value.entries.length, 1)
    await app.install(entry)
    assert.equal(imports.length, 1)
    Script.requestAccess = async () => grant
    await app.enable()
    assert.ok(ready(app))
  })
}

test("cold launch waits for a visible list, including when leaving during the fetch", async () => {
  Storage.remove(cache)
  const gate = blockLoad()
  const { app, checks } = start()
  await wait(10)
  assert.equal(app.channels.catalog.value.loadingInitial, true)
  assert.equal(requests.length, 0)
  checks.stop()
  gate.resolve()
  await until(() => app.channels.catalog.value.entries.length)
  await wait(10)
  assert.equal(requests.length, 0)
  checks.start(false)
  await until(() => ready(app))
  assert.deepEqual(requests, [grant])
})

test("a failed first fetch still allows access once the error state is visible", async () => {
  Storage.remove(cache)
  const { app } = start()
  await until(() => requests.length)
  assert.ok(app.channels.catalog.value.officialError)
  assert.equal(app.channels.catalog.value.loadingInitial, false)
  await until(() => app.activity.value.locals.length)
})

for (const home of [true, false]) {
  test((home ? "Home tab" : "full screen") + " remembers visibility changes before the cache is ready", async () => {
    let phase, tab
    AppEvents.scenePhase = { addListener(fn) { phase = fn }, removeListener() {} }
    Script.onHomeTabEvent = fn => { tab = fn }
    const visibility = useEntryVisibility(home ? { current: undefined } : undefined)
    phase("background")
    if (home) tab("deselected")
    const app = useHub()
    useVisibleResume(app, visibility)
    await wait(10)
    assert.equal(requests.length, 0)
    phase("active")
    if (home) {
      await wait(10)
      assert.equal(requests.length, 0)
      tab("selected")
    }
    await until(() => ready(app))
    assert.deepEqual(requests, [grant])
    phase("background")
  })
}

test("two visible instances share a pending request and both display the comparison", async () => {
  const gate = blockPrompt()
  const home = start().app
  const full = start().app
  await until(() => requests.length)
  await wait(10)
  assert.equal(requests.length, 1)
  gate.resolve(grant)
  await until(() => ready(home) && ready(full))
  assert.deepEqual(requests, [grant])
})

test("a stale off instance re-reads an earlier grant or denial before asking", async () => {
  const stale = useHub()
  Storage.set(settings, { access: "enabled", fileAccessEnabled: true })
  start(stale)
  await until(() => ready(stale))
  assert.equal(requests.length, 0)
  Storage.remove(settings)
  const second = useHub()
  Storage.set(settings, { access: "denied", fileAccessEnabled: false })
  start(second)
  await until(() => second.activity.value.settings.access === "denied")
  assert.equal(requests.length, 0)
})

test("refresh during the permission sheet retains the new registry and concurrent favorites", async () => {
  const gate = blockPrompt()
  const { app } = start()
  await until(() => requests.length)
  network.respond = url => response(url, url.endsWith("downloads.json") ? {} : { scripts: [{ ...raw, version: "3.0.0" }] })
  app.favorite(entry, true)
  await app.refreshAll({ silent: true })
  gate.resolve(grant)
  await until(() => ready(app))
  assert.equal(app.activity.value.matches[0].entry.version, "3.0.0")
  assert.equal(useHub().activity.value.entries[0].version, "3.0.0")
  assert.deepEqual(Storage.get(settings).favorites, [entry.canonicalId])
})

test("clearing during the permission sheet supersedes even a newer inaccessible disk copy", async () => {
  fs.writeFileSync(disk, JSON.stringify(snapshot(Date.now() + 1000)))
  const gate = blockPrompt()
  const { app } = start()
  await until(() => requests.length)
  useHub().clear()
  gate.resolve(grant)
  await until(() => app.activity.value.locals.length)
  assert.deepEqual(app.activity.value.entries, [])
  assert.deepEqual(useHub().activity.value.entries, [])
})

test("access settling during native import waits for its transaction and does not switch installers", async t => {
  const gate = blockPrompt()
  const opened = Promise.withResolvers()
  t.mock.method(Safari, "openURL", url => { imports.push(url); return opened.promise })
  const { app } = start()
  await until(() => requests.length)
  const installing = app.install(entry)
  await until(() => imports.length)
  gate.resolve(grant)
  await wait(10)
  assert.equal(app.activity.value.settings.fileAccessEnabled, false)
  assert.equal(app.activity.value.installing.stage, "opening")
  opened.resolve(true)
  await installing
  await until(() => ready(app))
  assert.equal(app.activity.value.history[0].status, "launched")
  assert.equal(app.activity.value.settings.pending.length, 1)
  assert.deepEqual(app.activity.value.settings.bindings, {})
})

test("two cold entries cannot prompt before either registry request finishes", async () => {
  Storage.remove(cache)
  const gate = blockLoad()
  const home = start().app
  const full = start().app
  await wait(15)
  assert.equal(requests.length, 0)
  gate.resolve()
  await until(() => ready(home) && ready(full))
  assert.deepEqual(requests, [grant])
})

test("a cached first screen can ask during a slow refresh and rematches the result", async () => {
  Storage.set(cache, snapshot(Date.now() - 3_600_000))
  const gate = Promise.withResolvers()
  network.respond = async url => {
    await gate.promise
    return response(url, url.endsWith("downloads.json") ? {} : { scripts: [{ ...raw, version: "1.0.0" }] })
  }
  const { app } = start()
  await until(() => ready(app))
  assert.deepEqual(requests, [grant])
  assert.ok(app.activity.value.refreshing.length)
  gate.resolve()
  await until(() => !app.activity.value.refreshing.length)
  assert.equal(app.activity.value.matches[0].status, "upToDate")
  assert.equal(useHub().activity.value.entries[0].version, "1.0.0")
})

test("a stale instance waits for another window's uninstall confirmation before syncing", async t => {
  const stale = useHub()
  Storage.set(settings, { access: "enabled", fileAccessEnabled: true })
  const other = useHub()
  await other.scan()
  const sheet = Promise.withResolvers()
  t.mock.method(Dialog, "actionSheet", () => sheet.promise)
  const removing = other.uninstall(other.activity.value.locals[0])
  await until(() => other.uninstalling.value?.stage === "confirming")
  start(stale)
  await wait(10)
  assert.equal(stale.activity.value.settings.access, "off")
  assert.equal(other.uninstalling.value.stage, "confirming")
  sheet.resolve(-1)
  await removing
  await until(() => ready(stale))
  assert.equal(requests.length, 0)
})

test("an interrupted request never reopens automatically and a manual retry can recover it", async () => {
  Storage.set(settings, { access: "off", accessRequestedAt: Date.now() - 180_000 })
  const { app } = start()
  await wait(15)
  assert.equal(requests.length, 0)
  await app.enable()
  assert.deepEqual(requests, [grant])
  assert.ok(ready(app))
  assert.equal(Storage.get(settings).accessRequestedAt, undefined)
})

test("a hidden entry skips its scheduled prompt and resumes after a pending first load", async () => {
  Storage.remove(cache)
  const gate = blockLoad()
  const { app, checks } = start()
  checks.stop()
  checks.start(false)
  await wait(10)
  assert.equal(requests.length, 0)
  gate.resolve()
  await until(() => ready(app))
  assert.deepEqual(requests, [grant])
})

test("a clear after startup was read but before mounting is not reversed on grant", async () => {
  const { prepareHub } = await import(new URL("hub.ts", hub))
  const startup = await prepareHub()
  useHub().clear()
  const { app } = start(useHub({ startup }))
  await until(() => app.activity.value.locals.length)
  assert.deepEqual(app.activity.value.entries, [])
  assert.deepEqual(useHub().activity.value.entries, [])
})

test("an empty list loads at launch whatever the file access and refresh cooldown", async () => {
  for (const access of ["off", "enabled", "denied"]) {
    Storage.remove(cache)
    Storage.set(settings, { access, fileAccessEnabled: access === "enabled" })
    Storage.set("script-hub.refresh-attempt", Date.now() - 1000)
    network.respond = async url => response(url, url.endsWith("downloads.json") ? {} : { scripts: [raw] })
    const { app, checks } = start()
    await until(() => app.channels.catalog.value.entries.length)
    await until(() => !app.activity.value.refreshing.length && !app.activity.value.scanning)
    checks.stop()
    fs.rmSync(disk, { force: true })
  }
  assert.ok(requests.length <= 1)
})
