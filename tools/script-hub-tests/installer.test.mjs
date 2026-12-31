// Run from the repository root with Node 24+
// node --test tools/script-hub-tests/installer.test.mjs
import { test, beforeEach, after } from "node:test"
import assert from "node:assert/strict"
import { registerHooks } from "node:module"
import fs from "node:fs"
import { root, network, prompts, imports, store } from "./runtime.mjs"

const hub = new URL("../../scripts/Script Hub/", import.meta.url)
registerHooks({
  resolve(name, context, next) {
    if (name === "scripting") return { shortCircuit: true, url: new URL("./runtime.mjs", import.meta.url).href }
    if (context.parentURL?.startsWith(hub.href) && name.startsWith(".")) return next(name + ".ts", context)
    return next(name, context)
  },
})
const { installDirect, uninstallLocal, unfinishedNotices, dismissNotice } = await import(new URL("installer.ts", hub))
const { useHub, prepareHub, importFinished, sameMatch, sameEntry, createChannel, emitChannel, useSelector } = await import(new URL("hub.ts", hub))
const { refreshSingleInstalled, indexInstalled, matchInstalled, localIdentity, matchForEntry, indexMatches, matchForEntryIndexed } = await import(new URL("installed.ts", hub))
const { normalizeEntry, OFFICIAL_ID, preferredEntry, detailEntry, loadOfficial } = await import(new URL("registry.ts", hub))
const { installUrl } = await import(new URL("actions.ts", hub))
const statsUrl = "https://raw.githubusercontent.com/fanbuz/oh-my-scripting/stats/downloads.json"
const registryUrl = "https://raw.githubusercontent.com/ScriptingApp/scripts/registry/registry.json"
const response = (url, body) => ({ ok: true, url, headers: new Headers(), text: async () => JSON.stringify(body) })
const summary = (scripts) => ({ schemaVersion: 1, scripts: { "sample/demo": scripts } })
const folder = FileManager.scriptsDirectory + "/Demo"
const read = file => fs.readFileSync(folder + "/" + file, "utf8")
const write = (file, value) => fs.writeFileSync(folder + "/" + file, value)
const local = () => refreshSingleInstalled("Demo")
const digest = text => Crypto.sha256(Data.fromString(text)).toHexString()

function release(version, extra = {}, permissions = []) {
  const meta = { name: "Demo", version, author: { github: "sample" }, permissions }
  const files = { "index.ts": version, ...extra, "script.json": JSON.stringify(meta) }
  const tree = Object.keys(files).sort().map(path => ({
    path, type: "blob", mode: "100644", size: Buffer.byteLength(files[path]),
  }))
  const sha256 = digest(tree.map(({ path }) => digest(files[path]) + "  " + path + "\n").join(""))
  network.respond = url => ({
    ok: true, url, headers: new Headers(), text: async () => JSON.stringify({ tree }),
    data: async () => Data.fromString(files[url.split("/").at(-1)] ?? "unverified package"),
  })
  return normalizeEntry({ ...meta, slug: "demo", repo: "sample/demo", path: ".", commitSha: digest(sha256).slice(0, 40), sha256 }, OFFICIAL_ID)
}

beforeEach(async () => {
  fs.rmSync(folder, { recursive: true, force: true })
  fs.rmSync(root + "/script-hub-cache.json", { force: true })
  store.clear()
  Storage.set("script-hub.settings", { fileAccessEnabled: true })
  Dialog.answer = () => true
  assert.equal((await installDirect(release("1.0.0"))).version, "1.0.0")
  Dialog.answer = () => false
  prompts.length = 0
  imports.length = 0
})
after(() => fs.rmSync(root, { recursive: true, force: true }))

test("verified update retains unrelated files and needs no prompt", async () => {
  write("notes", "personal")
  assert.equal((await installDirect(release("2.0.0"), await local())).version, "2.0.0")
  assert.equal(read("notes"), "personal")
  assert.equal(prompts.length, 0)
})

test("new files colliding with user data require confirmation", async () => {
  write("notes", "personal")
  assert.equal(await installDirect(release("2.0.0", { notes: "default" }), await local()), "cancelled")
  assert.match(prompts[0].message, /notes/)
  assert.equal(read("notes"), "personal")
})

test("an old installation without fingerprints requires confirmation", async () => {
  for (const key of store.keys()) if (key.startsWith("script-hub.manifest")) store.delete(key)
  write("index.ts", "personal")
  assert.equal(await installDirect(release("2.0.0"), await local()), "cancelled")
  assert.equal(prompts.length, 1)
  assert.match(prompts[0].message, /旧版改动/)
  assert.match(prompts[0].message, /index\.ts/)
  assert.equal(read("index.ts"), "personal")
})

test("first update and new permissions share a prompt, subsequent verified updates need none", async () => {
  for (const key of store.keys()) if (key.startsWith("script-hub.manifest")) store.delete(key)
  Dialog.answer = () => true
  assert.equal((await installDirect(release("2.0.0", {}, ["photos"]), await local())).version, "2.0.0")
  assert.equal(prompts.length, 1)
  assert.match(prompts[0].message, /旧版改动/)
  assert.match(prompts[0].message, /新增权限 · 相册/)
  assert.equal((await installDirect(release("3.0.0", {}, ["photos"]), await local())).version, "3.0.0")
  assert.equal(prompts.length, 1)
})

test("concurrent saves survive the permission dialog", async () => {
  Dialog.answer = () => { write("index.ts", "concurrent"); return true }
  assert.equal(await installDirect(release("2.0.0", {}, ["photos"]), await local()), "cancelled")
  assert.equal(read("index.ts"), "concurrent")
})

test("mismatched package followed by an unavailable source blocks native import", async (t) => {
  // Expire this simulated 429's one-minute cooldown when the test clock is restored.
  const past = Date.now() - 120_000
  t.mock.method(Date, "now", () => past)
  const entry = release("2.0.0")
  entry.packageUrl = "https://github.com/sample/demo/releases/download/v2/demo.scripting"
  entry.packageSha256 = "0".repeat(64)
  entry.commitSha = "a".repeat(40)
  const respond = network.respond
  network.respond = url => url.includes("/git/trees/") ? { ...respond(url), ok: false, status: 429 } : respond(url)
  Dialog.answer = () => true
  const state = await tryUpdate(entry)
  assert.equal(prompts.length, 1)
  assert.match(prompts[0].title, /未通过校验/)
  assert.equal(imports.length, 0)
  assert.deepEqual(state.history, [])
  assert.equal(read("index.ts"), "1.0.0")
})

test("an old binding cannot silently select a different author", async () => {
  const entry = release("2.0.0")
  const replacement = { ...await local(), author: { github: "another" } }
  assert.equal(matchInstalled(replacement, indexInstalled([entry]), { Demo: entry.canonicalId }).confidence, "weak")
})

test("partial recursive deletion never restores a damaged folder", async (t) => {
  t.mock.method(FileManager, "remove", async path => {
    await fs.promises.unlink(path + "/index.ts")
    throw new Error("partial deletion")
  })
  assert.equal((await uninstallLocal(await local(), true)).name, "Demo")
  assert.equal(fs.existsSync(folder), false)
  assert.equal(prompts.length, 1)
})

test("uninstall transitions checking -> confirming -> removing, ignores duplicate taps, and skips index cache reads", async (t) => {
  const app = await openHub(release("1.0.0"))
  const script = await local()
  const remove = FileManager.remove
  const readSync = FileManager.readAsStringSync
  const cacheReads = []
  t.mock.method(FileManager, "readAsStringSync", path => {
    if (String(path).endsWith("script-hub-cache.json")) cacheReads.push(path)
    return readSync(path)
  })
  const stages = []
  const sheet = t.mock.method(Dialog, "actionSheet", async () => {
    stages.push(app.uninstalling.value.stage)
    return 0
  })
  t.mock.method(FileManager, "remove", async path => {
    if (String(path).endsWith("-removed")) stages.push(app.uninstalling.value.stage)
    await remove(path)
  })
  const operation = app.uninstall(script)
  assert.deepEqual(app.uninstalling.value, { local: script, stage: "checking" })
  await app.uninstall(script)
  await operation
  assert.equal(sheet.mock.callCount(), 1)
  assert.deepEqual(cacheReads, [])
  assert.deepEqual(stages, ["confirming", "removing"])
  assert.equal(app.uninstalling.value, undefined)
  assert.equal(fs.existsSync(folder), false)
  assert.deepEqual(app.data.value.history.map(record => record.status), ["uninstalled"])
  assert.match(app.channels.toast.value.message, /已卸载/)
})

test("cancelling uninstall clears progress and leaves the script and binding intact", async (t) => {
  const entry = release("1.0.0")
  const app = await openHub(entry)
  t.mock.method(Dialog, "actionSheet", async () => -1)
  await app.uninstall(await local())
  assert.equal(app.uninstalling.value, undefined)
  assert.equal(read("index.ts"), "1.0.0")
  assert.equal(app.data.value.settings.bindings.Demo, entry.canonicalId)
  assert.deepEqual(app.data.value.history, [])
  assert.equal(prompts.length, 0)
})

test("uninstall checks again after confirmation and clears progress on failure", async (t) => {
  const app = await openHub(release("1.0.0"))
  t.mock.method(Dialog, "actionSheet", async () => {
    write("script.json", JSON.stringify({ name: "Demo", version: "2.0.0" }))
    return 0
  })
  await app.uninstall(await local())
  assert.equal(app.uninstalling.value, undefined)
  assert.equal((await local()).version, "2.0.0")
  assert.deepEqual(app.data.value.history, [])
  assert.match(prompts[0].message, /无法卸载/)
})

test("startup reuses the prepared index and publishes official scripts before a slow subscription", async () => {
  const source = { id: "extra", kind: "registry", url: "https://example.org/scripts.json" }
  Storage.set("script-hub.settings", { sources: [source] })
  const app = useHub({ startup: await prepareHub() })
  const requests = []
  let visibleDuringSubscription
  network.respond = url => {
    requests.push(url)
    if (url === statsUrl) return response(url, summary({ first: { peak: 9 } }))
    if (url === source.url) visibleDuringSubscription = app.data.value.entries.map(entry => entry.name)
    const name = url === source.url ? "Extra" : "First"
    return response(url, { scripts: [{ name, slug: name.toLowerCase(), repo: "sample/demo" }] })
  }
  await app.refreshAll({ silent: true })
  assert.deepEqual(visibleDuringSubscription, ["First"])
  assert.deepEqual(requests.slice(0, 2).sort(), [statsUrl, registryUrl].sort())
  assert.deepEqual(requests.slice(2), [source.url])
  assert.equal(app.data.value.entries.find(entry => entry.name === "First").downloadCount, 9)
  assert.deepEqual(app.data.value.entries.map(entry => entry.name).sort(), ["Extra", "First"])
  const startup = await prepareHub()
  const reopened = useHub({ startup })
  assert.equal(reopened.data.value.entries, startup.data.entries)
  assert.equal(reopened.data.value.entries.length, 2)
})

async function openHub(entry, custom) {
  // The seeded snapshot predates the refresh, even with immediate mock responses.
  const now = Date.now() - 1000
  const snapshots = { [OFFICIAL_ID]: { entries: [entry], refreshedAt: now } }
  const sources = []
  if (custom) {
    sources.push({ id: custom.sourceId, kind: "github", repo: custom.repo, ref: custom.ref ?? "HEAD" })
    snapshots[custom.sourceId] = { entries: [custom], refreshedAt: now }
  }
  Storage.set("script-hub.index", { savedAt: now, snapshots })
  Storage.set("script-hub.settings", {
    fileAccessEnabled: true, sources, bindings: { Demo: entry.canonicalId },
    bindingIdentities: { Demo: localIdentity(await local()) },
  })
  const app = useHub()
  await app.scan()
  return app
}

async function tryUpdate(entry) {
  const app = await openHub(entry)
  const [match] = app.data.value.matches
  assert.equal(match.status, "updateAvailable")
  await app.install(entry, match)
  return app.data.value
}

test("a write failure rolls back and offers import once, cancelling leaves no history", async (t) => {
  const writeData = FileManager.writeAsData
  t.mock.method(FileManager, "writeAsData", async (file, data) => {
    if (file === folder + "/script.json") throw new Error("metadata write failed")
    await writeData(file, data)
  })
  const state = await tryUpdate(release("2.0.0"))
  assert.equal(prompts.length, 1)
  assert.equal(prompts[0].title, "无法写入脚本")
  assert.equal(prompts[0].confirmLabel, "通过 Scripting 导入")
  assert.match(prompts[0].message, /github\.com\/sample\/demo/)
  assert.match(prompts[0].message, /覆盖本机文件/)
  assert.equal(imports.length, 0)
  assert.deepEqual(state.history, [])
  assert.deepEqual(state.settings.pending, [])
  assert.equal(read("index.ts"), "1.0.0")
  assert.equal((await local()).version, "1.0.0")
  assert.deepEqual(Storage.get("script-hub.unfinished"), [])
})

test("a verified native import refreshes identity after the release URL changes", async () => {
  const entry = release("2.0.0")
  entry.packageUrl = "https://github.com/sample/demo/releases/download/v2/demo.scripting"
  entry.packageSha256 = "1".repeat(64)
  const meta = JSON.parse(read("script.json"))
  write("script.json", JSON.stringify({ ...meta, remoteResource: { url: entry.packageUrl.replace("v2", "v1") } }))
  const app = await openHub(entry)
  network.respond = () => { throw new Error("offline") }
  Dialog.answer = () => true
  await app.install(entry, app.data.value.matches[0])
  assert.equal(imports.length, 1)
  write("script.json", JSON.stringify({ ...meta, version: entry.version, remoteResource: { url: entry.packageUrl } }))
  await app.verify()
  assert.equal(app.data.value.history[0].status, "verified")
  assert.equal(app.data.value.matches[0].confidence, "exact")
  assert.equal(app.data.value.matches[0].status, "upToDate")
  assert.equal(app.data.value.settings.bindingIdentities.Demo, localIdentity(await local()))
  assert.equal(useHub().data.value.matches[0].confidence, "exact")
})

test("a changed version cannot validate a different origin, author or storage location", async () => {
  const entry = release("2.0.0")
  const script = { ...await local(), version: entry.version, remoteUrl: "https://github.com/sample/demo" }
  const pending = { existed: true, previousVersion: "1.0.0", scope: "local" }
  assert.equal(importFinished(pending, script, entry), true)
  assert.equal(importFinished(pending, { ...script, remoteUrl: "https://github.com/sample/other" }, entry), false)
  assert.equal(importFinished(pending, { ...script, author: { github: "other" } }, entry), false)
  assert.equal(importFinished({ ...pending, scope: "icloud" }, script, entry), false)
})

test("an imported registry script is linked only to its declared URL", async () => {
  fs.rmSync(folder, { recursive: true })
  const source = { id: "my-index", kind: "registry", url: "https://example.org/registry.json" }
  const meta = { name: "Demo", version: "1.0.0", author: { github: "sample" } }
  const url = "https://example.org/demo.scripting"
  const entry = normalizeEntry({ ...meta, slug: "demo", sourceUrl: url }, source.id, undefined, "https://example.org")
  const now = Date.now()
  Storage.set("script-hub.settings", { fileAccessEnabled: true, sources: [source] })
  Storage.set("script-hub.index", { savedAt: now, snapshots: { [source.id]: { entries: [entry], refreshedAt: now } } })
  const app = useHub()
  Dialog.answer = () => true
  await app.install(entry)
  assert.deepEqual(imports, ["import:" + url])
  fs.mkdirSync(folder)
  write("script.json", JSON.stringify({ ...meta, remoteResource: { url: "https://example.org/other.scripting" } }))
  await app.verify()
  assert.equal(app.data.value.settings.bindings.Demo, undefined)
  write("script.json", JSON.stringify({ ...meta, remoteResource: { url } }))
  await app.verify()
  assert.equal(app.data.value.history[0].status, "verified")
  assert.equal(app.data.value.matches[0].confidence, "exact")
  assert.equal(app.data.value.settings.bindingIdentities.Demo, localIdentity(await local()))
})

test("a manual link chosen during import survives verification", async () => {
  const entry = release("2.0.0")
  entry.sha256 = undefined
  const app = await openHub(entry)
  Dialog.answer = () => true
  await app.install(entry, app.data.value.matches[0])
  assert.equal(imports.length, 1)
  write("script.json", JSON.stringify({ ...JSON.parse(read("script.json")), version: "2.0.0" }))
  await app.bind({ ...entry, canonicalId: "another-source" }, await local())
  await app.verify()
  assert.equal(app.data.value.settings.bindings.Demo, "another-source")
  assert.equal(app.data.value.history[0].status, "abandoned")
})

test("the newer GitHub subscription drives details, update state and the native import", async () => {
  const official = release("1.0.0")
  const source = { repo: official.repo, path: ".", ref: "HEAD" }
  const custom = normalizeEntry({ name: "Demo", slug: "demo", author: official.author, version: "2.0.0" }, "my-repo", source)
  const app = await openHub(official, custom)
  const entry = detailEntry(custom, [official])
  assert.equal(entry.version, "2.0.0")
  assert.equal(entry.trust, "custom")
  assert.equal(preferredEntry({ ...custom, version: "1.0.0" }, [official]), official)
  assert.equal(app.data.value.matches[0].status, "upToDate")
  const match = matchForEntry(entry, app.data.value.matches)
  assert.equal(match.status, "updateAvailable")
  Dialog.answer = () => true
  await app.install(custom, match)
  assert.equal(app.data.value.history[0].targetVersion, "2.0.0")
  assert.equal(imports.length, 1)
  assert.match(imports[0], /github.com\/sample\/demo/)
  write("script.json", JSON.stringify({ ...JSON.parse(read("script.json")), version: "2.0.0" }))
  await app.verify()
  assert.equal(app.data.value.settings.bindings.Demo, official.canonicalId)
  assert.equal(matchForEntry(entry, app.data.value.matches).status, "upToDate")
})

test("an equivalent subscription uses the official checksum and direct installation", async () => {
  const entry = release("2.0.0")
  const custom = { ...entry, canonicalId: "github:sample/demo:.", sourceId: "my-repo", trust: "custom", sha256: undefined }
  const app = await openHub(entry, custom)
  await app.install(custom, app.data.value.matches[0])
  assert.equal(imports.length, 0)
  assert.equal((await local()).version, "2.0.0")
  assert.equal(app.data.value.history[0].status, "verified")
})

for (const [ref, tag, usePackage] of [
  ["HEAD", "v1.0.0", false],
  ["HEAD", "demo-v2.0.0", true],
  ["dev", "v2.0.0", false],
]) {
  test(`refresh GitHub → import → verify: ${ref} source 2.0.0, release ${tag}`, async () => {
    const official = release("1.0.0")
    const custom = normalizeEntry({ name: "Demo", slug: "demo", version: "1.0.0" },
      "my-repo", { repo: official.repo, path: ".", ref })
    const app = await openHub(official, custom)
    const meta = { name: "Demo", author: official.author, version: "2.0.0" }
    const assetUrl = `https://github.com/sample/demo/releases/download/${tag}/demo.scripting`
    const treeUrl = `https://github.com/sample/demo/tree/${ref}`
    const releases = [{ tag_name: tag, body: "release notes", assets: [
      { name: "demo.scripting", browser_download_url: assetUrl, download_count: 23 },
    ] }]
    network.respond = url => ({
      ok: !url.endsWith("scripting-repo.json"), status: url.endsWith("scripting-repo.json") ? 404 : 200,
      url, headers: new Headers(), text: async () => JSON.stringify(url.includes("api.github.com") ? releases : meta),
    })
    await app.refresh(custom.sourceId, true)
    const requested = app.data.value.snapshots[custom.sourceId].entries[0]
    const shown = detailEntry(requested, [official])
    const expected = usePackage ? assetUrl : treeUrl
    assert.equal(shown.version, "2.0.0")
    assert.equal(shown.downloadCount, 23)
    assert.equal(shown.releaseHistory[0].tag, tag)
    assert.equal(shown.releaseNotes, usePackage ? "release notes" : undefined)
    assert.equal(installUrl(shown), expected)
    assert.equal(installUrl(useHub().data.value.snapshots[custom.sourceId].entries[0]), expected)
    if (ref === "dev") assert.equal(preferredEntry(requested, [{ ...official, version: "2.0.0", ref: "main" }]), requested)
    Dialog.answer = () => true
    await app.install(requested, matchForEntry(shown, app.data.value.matches))
    assert.deepEqual(imports, ["import:" + expected])
    assert.equal(app.data.value.history[0].targetVersion, "2.0.0")
    write("script.json", JSON.stringify({ ...meta, remoteResource: { url: expected } }))
    await app.verify()
    assert.equal(app.data.value.history[0].status, "verified")
    assert.equal(matchForEntry(shown, app.data.value.matches).status, "upToDate")
  })
}

test("reopen with an older preview's mismatched cached package uses the selected source", async () => {
  const official = release("1.0.0")
  const custom = normalizeEntry({ name: "Demo", slug: "demo", version: "2.0.0", author: official.author,
    releaseTag: "v1.0.0", downloadUrl: "https://github.com/sample/demo/releases/download/v1.0.0/demo.scripting",
    sourceUrl: "https://github.com/sample/demo/tree/HEAD", packageSize: 111, releaseNotes: "old" },
    "my-repo", { repo: official.repo, path: ".", ref: "HEAD" })
  const app = await openHub(official, custom)
  const [restored] = app.data.value.snapshots[custom.sourceId].entries
  assert.equal(installUrl(restored), custom.sourceUrl)
  assert.equal(restored.packageSize, undefined)
  assert.equal(restored.releaseNotes, undefined)
  Dialog.answer = () => true
  await app.install(restored, matchForEntry(restored, app.data.value.matches))
  assert.deepEqual(imports, ["import:" + custom.sourceUrl])
})

test("a renamed copy updates twice in place and leaves the original folder untouched", async t => {
  const entry = release("2.0.0")
  const app = await openHub(entry)
  const name = "我的副本"
  const copy = FileManager.scriptsDirectory + "/" + name
  const resource = { url: "https://github.com/sample/private-copy", autoUpdateInterval: 86400, hash: "keep" }
  fs.cpSync(folder, copy, { recursive: true })
  t.after(() => fs.rmSync(copy, { recursive: true, force: true }))
  fs.writeFileSync(copy + "/script.json", JSON.stringify({ ...JSON.parse(read("script.json")), name, remoteResource: resource }))
  fs.writeFileSync(copy + "/notes", "private")
  const selected = () => app.data.value.matches.find(item => item.local.name === name)
  await app.scan()
  Dialog.answer = () => true
  await app.bind(entry, selected().local)
  assert.equal(selected().status, "updateAvailable")
  prompts.length = 0
  Dialog.answer = () => false
  await app.install(entry, selected())
  assert.equal(fs.readFileSync(copy + "/index.ts", "utf8"), "1.0.0")
  assert.equal(app.data.value.history.length, 0)
  Dialog.answer = () => true
  await app.install(entry, selected())
  assert.equal(selected().status, "upToDate")
  assert.equal(app.data.value.history[0].status, "verified")
  const next = release("3.0.0")
  const now = Date.now() + 1
  Storage.set("script-hub.index", { savedAt: now, snapshots: { [OFFICIAL_ID]: { entries: [next], refreshedAt: now } } })
  app.syncFromStorage()
  prompts.length = 0
  await app.install(next, selected())
  assert.deepEqual(prompts, [])
  const meta = JSON.parse(fs.readFileSync(copy + "/script.json", "utf8"))
  assert.equal(meta.name, name)
  assert.equal(meta.version, "3.0.0")
  assert.deepEqual(meta.remoteResource, resource)
  assert.equal(fs.readFileSync(copy + "/notes", "utf8"), "private")
  assert.equal(fs.readFileSync(copy + "/index.ts", "utf8"), "3.0.0")
  assert.equal(read("index.ts"), "1.0.0")
  assert.equal((await local()).version, "1.0.0")
  const offline = release("4.0.0")
  offline.packageUrl = "https://github.com/sample/demo/releases/download/v4/demo.scripting"
  offline.packageSha256 = "1".repeat(64)
  network.respond = () => { throw new Error("offline") }
  Storage.set("script-hub.index", { savedAt: now + 1, snapshots: { [OFFICIAL_ID]: { entries: [offline], refreshedAt: now + 1 } } })
  app.syncFromStorage()
  await app.install(offline, selected())
  assert.match(prompts.at(-1).message, /已停止导入.*Demo.*我的副本/)
  assert.equal(fs.readFileSync(copy + "/index.ts", "utf8"), "3.0.0")
  assert.equal(read("index.ts"), "1.0.0")
  assert.deepEqual(app.data.value.settings.pending, [])
  assert.equal(imports.length, 0)
})

test("a case-only rename survives linking and a concurrent metadata edit stops the update", async () => {
  const entry = release("2.0.0")
  const app = await openHub(entry)
  const meta = { ...JSON.parse(read("script.json")), name: "demo" }
  write("script.json", JSON.stringify(meta))
  await app.scan()
  Dialog.answer = () => true
  await app.bind(entry, app.data.value.matches[0].local)
  Dialog.answer = () => { write("script.json", JSON.stringify({ ...meta, note: "edited" })); return true }
  await app.install(entry, app.data.value.matches[0])
  assert.equal(JSON.parse(read("script.json")).note, "edited")
  assert.equal(read("index.ts"), "1.0.0")
  Dialog.answer = () => true
  await app.install(entry, app.data.value.matches[0])
  assert.equal(JSON.parse(read("script.json")).name, "demo")
  assert.equal(read("index.ts"), "2.0.0")
  assert.equal(app.data.value.matches[0].status, "upToDate")
  assert.equal(imports.length, 0)
})

test("a same-name collision gives actionable guidance and linking alone never writes the script", async () => {
  const entry = release("2.0.0")
  const app = await openHub(entry)
  write("script.json", JSON.stringify({ name: "Demo", version: "1.0.0", author: { github: "other" } }))
  await app.scan()
  const [match] = app.data.value.matches
  assert.equal(match.confidence, "weak")
  await app.install(entry)
  assert.match(prompts.at(-1).message, /同名脚本.*关联/)
  await app.bind(entry, match.local)
  assert.equal(app.data.value.matches[0].confidence, "weak")
  Dialog.answer = () => true
  await app.bind(entry, match.local)
  assert.equal(app.data.value.matches[0].status, "updateAvailable")
  assert.equal(imports.length, 0)
  assert.equal(read("index.ts"), "1.0.0")
  assert.equal(app.data.value.history.length, 0)
})

test("download failure includes source and permissions before opening the native importer once", async () => {
  const entry = release("2.0.0", {}, ["photos"])
  entry.packageUrl = "https://github.com/sample/demo/releases/download/v2/demo.scripting"
  entry.packageSha256 = "1".repeat(64)
  network.respond = () => { throw new Error("offline") }
  Dialog.answer = () => true
  const state = await tryUpdate(entry)
  assert.equal(prompts.length, 1)
  assert.equal(prompts[0].title, "无法下载或读取脚本")
  assert.match(prompts[0].message, /sample\/demo\/releases/)
  assert.match(prompts[0].message, /相册/)
  assert.deepEqual(imports, ["import:" + entry.packageUrl])
  assert.equal(state.history.length, 1)
  assert.equal(state.settings.pending.length, 1)
})

test("a concurrent edit during rollback is preserved along with the backup", async (t) => {
  const writeData = FileManager.writeAsData
  t.mock.method(FileManager, "writeAsData", async (file, data) => {
    if (file === folder + "/script.json") {
      write("index.ts", "edited while installing")
      throw new Error("metadata write failed")
    }
    await writeData(file, data)
  })
  assert.equal(await installDirect(release("2.0.0"), await local()), "cancelled")
  assert.equal(read("index.ts"), "edited while installing")
  const [pending] = Storage.get("script-hub.unfinished")
  assert.equal(fs.readFileSync(FileManager.documentsDirectory + "/" + pending.backup + "/index.ts", "utf8"), "1.0.0")
  prompts.length = 0
  useHub()
  useHub()
  assert.equal(prompts.length, 1)
  assert.ok(prompts[0].message.includes(pending.backup))
  assert.equal(unfinishedNotices().length, 1)
  assert.equal(dismissNotice(pending.backup), true)
  assert.deepEqual(unfinishedNotices(), [])
  assert.deepEqual(Storage.get("script-hub.unfinished"), [pending])
  assert.equal(fs.existsSync(FileManager.documentsDirectory + "/" + pending.backup), true)
  Storage.set("script-hub.unfinished", [{ ...pending, backup: "another-update" }])
  useHub()
  assert.equal(prompts.length, 2)
  assert.match(prompts[1].message, /未找到原文件备份/)
})

test("favorite updates only the favorites channel without triggering catalog, installed, history or sources", async () => {
  const entry = release("1.0.0")
  const app = await openHub(entry)
  const counts = { catalog: 0, favorites: 0, installed: 0, installing: 0, history: 0, sources: 0 }
  app.channels.catalog.listeners.add(() => counts.catalog++)
  app.channels.favorites.listeners.add(() => counts.favorites++)
  app.channels.installed.listeners.add(() => counts.installed++)
  app.channels.installing.listeners.add(() => counts.installing++)
  app.channels.history.listeners.add(() => counts.history++)
  app.channels.sources.listeners.add(() => counts.sources++)
  app.favorite(entry, true)
  assert.equal(app.channels.favorites.value.has(entry.canonicalId), true)
  assert.deepEqual(counts, { catalog: 0, favorites: 1, installed: 0, installing: 0, history: 0, sources: 0 })
  app.favorite(entry, false)
  assert.equal(app.channels.favorites.value.has(entry.canonicalId), false)
  assert.deepEqual(counts, { catalog: 0, favorites: 2, installed: 0, installing: 0, history: 0, sources: 0 })
})

test("direct install reports immediate stages and settles state atomically", async () => {
  fs.rmSync(folder, { recursive: true, force: true })
  const entry = release("1.0.0")
  const now = Date.now() - 1000
  Storage.set("script-hub.index", { savedAt: now, snapshots: { [OFFICIAL_ID]: { entries: [entry], refreshedAt: now } } })
  Storage.set("script-hub.settings", { fileAccessEnabled: true })
  const app = useHub()
  const stages = []
  let installedEmits = 0
  let historyEmits = 0
  app.channels.installing.listeners.add((progress) => stages.push(progress?.stage ?? "idle"))
  app.channels.installed.listeners.add(() => installedEmits++)
  app.channels.history.listeners.add(() => historyEmits++)
  Dialog.answer = () => true
  const task = app.install(entry)
  assert.equal(app.channels.installing.value?.stage, "preparing")
  // A second tap while installing notifies instead of silently dropping.
  await app.install(entry)
  assert.match(app.channels.toast.value.message, /正在处理其他脚本/)
  await task
  assert.deepEqual(stages, ["preparing", "downloading", "confirming", "writing", "idle"])
  assert.equal(installedEmits, 1)
  assert.equal(historyEmits, 1)
  assert.match(app.channels.toast.value.message, /已安装/)
})

test("P0-1: sameMatch detects local author/displayName/remoteUrl changes so updates do not keep stale match", async () => {
  const entry = release("2.0.0")
  const app = await openHub(entry)
  const before = app.channels.installed.value.matches[0]
  assert.equal(before.status, "updateAvailable")
  const meta = JSON.parse(read("script.json"))
  write("script.json", JSON.stringify({ ...meta, author: { name: "Updated Author", github: "sample" } }))
  await app.scan()
  const after = app.channels.installed.value.matches[0]
  assert.equal(sameMatch(before, after), false)
  assert.equal(after.local.author.name, "Updated Author")
  Dialog.answer = () => true
  await app.install(entry, after)
  assert.equal((await local()).version, "2.0.0")
})

test("P0-1 (concurrency): cross-instance concurrent update blocks second writer and never rolls back committed files after losing ownership", async (t) => {
  const entry = release("2.0.0")
  const origWrite = FileManager.writeAsData
  let pauseA
  let aPaused
  const waitAPaused = new Promise((resolve) => { aPaused = resolve })
  let pausedOnce = false
  t.mock.method(FileManager, "writeAsData", async (file, data) => {
    await origWrite(file, data)
    if (!pausedOnce && file === folder + "/index.ts") {
      pausedOnce = true
      aPaused()
      await new Promise((resolve) => { pauseA = resolve })
    }
  })
  const localBefore = await local()
  const taskA = installDirect(entry, localBefore)
  await waitAPaused
  // Instance B attempts concurrent update on the same target while A holds the lock.
  const resB = await installDirect(entry, localBefore)
  assert.equal(resB, "cancelled")
  // Release A; A still owns the transaction and commits cleanly.
  pauseA()
  const resA = await taskA
  assert.equal(resA.version, "2.0.0")
  assert.equal(read("index.ts"), "2.0.0")
  assert.equal(JSON.parse(read("script.json")).version, "2.0.0")

  // Ownership loss guard: if A loses ownership mid-update after another writer commits 3.0.0,
  // A must NEVER roll back index.ts to 2.0.0.
  const entry3 = release("3.0.0")
  pausedOnce = false
  let pauseA2
  let a2Paused
  const waitA2 = new Promise((resolve) => { a2Paused = resolve })
  t.mock.method(FileManager, "writeAsData", async (file, data) => {
    await origWrite(file, data)
    if (!pausedOnce && file === folder + "/index.ts") {
      pausedOnce = true
      a2Paused()
      await new Promise((resolve) => { pauseA2 = resolve })
    }
  })
  const taskA2 = installDirect(entry3, await local())
  await waitA2
  // Simulate another writer taking over & committing script.json=3.0.0 and clearing A's ownership.
  write("script.json", JSON.stringify({ ...JSON.parse(read("script.json")), version: "3.0.0" }))
  Storage.set("script-hub.unfinished", [])
  pauseA2()
  const resA2 = await taskA2
  assert.equal(resA2, "cancelled")
  // index.ts MUST remain 3.0.0 (not rolled back to 2.0.0!)
  assert.equal(read("index.ts"), "3.0.0")
  assert.equal(JSON.parse(read("script.json")).version, "3.0.0")
})

test("P1-1: rejects empty downloaded version on fresh install and rejects post-commit disk tampering", async (t) => {
  // Case A: Fresh install with missing version in downloaded script.json must be rejected.
  fs.rmSync(folder, { recursive: true, force: true })
  const metaEmpty = { name: "Demo", author: { github: "sample" }, permissions: [] }
  const files = { "index.ts": "2.0.0", "script.json": JSON.stringify(metaEmpty) }
  const tree = Object.keys(files).sort().map(p => ({ path: p, type: "blob", mode: "100644", size: Buffer.byteLength(files[p]) }))
  const sha256 = digest(tree.map(({ path: p }) => digest(files[p]) + "  " + p + "\n").join(""))
  network.respond = url => ({
    ok: true, url, headers: new Headers(), text: async () => JSON.stringify({ tree }),
    data: async () => Data.fromString(files[url.split("/").at(-1)] ?? ""),
  })
  const entry = normalizeEntry({ name: "Demo", version: "2.0.0", slug: "demo", repo: "sample/demo", path: ".", commitSha: digest(sha256).slice(0, 40), sha256 }, OFFICIAL_ID)
  Dialog.answer = () => true
  assert.equal(await installDirect(entry), "cancelled")
  assert.equal(fs.existsSync(folder), false)

  // Case B: External replacement right after commit must NOT mark verified or bind exact.
  const entry1 = release("1.0.0")
  assert.equal((await installDirect(entry1)).version, "1.0.0")
  const entry2 = release("2.0.0")
  const app = await openHub(entry2)
  const origRename = FileManager.rename
  const origWriteData = FileManager.writeAsData
  t.mock.method(FileManager, "writeAsData", async (file, data) => {
    await origWriteData(file, data)
    if (file === folder + "/script.json") {
      // Tamper right after script.json is written.
      write("script.json", JSON.stringify({ name: "Demo", version: "0.9.0", author: { github: "stranger" } }))
    }
  })
  void origRename
  prompts.length = 0
  await app.install(entry2, app.data.value.matches[0])
  assert.equal(app.data.value.history.length, 0)
  assert.equal(app.channels.toast.value, undefined)
  assert.match(prompts.at(-1).message, /已变化/)
})

test("P1-2: explicit unbind during direct update or native import is preserved and clears pending", async (t) => {
  // Case A: Unbind while direct update download is in flight.
  const entry = release("2.0.0")
  const app = await openHub(entry)
  const origRespond = network.respond
  let releaseNet
  let netHit
  const waitNet = new Promise((resolve) => { netHit = resolve })
  let paused = false
  network.respond = (url) => {
    if (!paused) {
      paused = true
      netHit()
      return new Promise((resolve) => { releaseNet = () => resolve(origRespond(url)) })
    }
    return origRespond(url)
  }
  const match = app.data.value.matches[0]
  const task = app.install(entry, match)
  await waitNet
  app.unbind(match.local)
  assert.equal(app.data.value.settings.bindings.Demo, undefined)
  releaseNet()
  await task
  assert.equal(app.data.value.settings.bindings.Demo, undefined)

  // Case B: Unbind after native import launched clears pending so verify does not re-bind.
  const entry3 = release("3.0.0")
  entry3.sha256 = undefined
  const app2 = await openHub(entry3)
  Dialog.answer = () => true
  await app2.install(entry3, app2.data.value.matches[0])
  assert.equal(app2.data.value.settings.pending.length, 1)
  app2.unbind(app2.data.value.matches[0].local)
  assert.equal(app2.data.value.settings.pending.length, 0)
  assert.equal(app2.data.value.settings.bindings.Demo, undefined)
  write("script.json", JSON.stringify({ ...JSON.parse(read("script.json")), version: "3.0.0" }))
  await app2.verify()
  assert.equal(app2.data.value.settings.bindings.Demo, undefined)
  assert.equal(app2.data.value.history[0].status, "abandoned")
})

test("P1-3: clearing cache during refresh/downloads never resurrects stale snapshots even on storage failure", async (t) => {
  const entry = release("1.0.0")
  const app = await openHub(entry)
  const pending = new Map()
  let fetchHit
  const waitFetch = new Promise((resolve) => { fetchHit = resolve })
  network.respond = url => new Promise(resolve => {
    pending.set(url, resolve)
    if (pending.size === 2) fetchHit()
  })
  const refreshing = app.refresh(OFFICIAL_ID)
  await waitFetch
  assert.deepEqual([...pending.keys()].sort(), [registryUrl, statsUrl].sort())
  // Simulate another instance clearing the cache while refresh is in flight + storage write failing afterwards.
  const { clearIndex } = await import(new URL("store.ts", hub))
  clearIndex()
  const origSet = Storage.set
  t.mock.method(Storage, "set", (key, value) => {
    if (key === "script-hub.index") return false
    return origSet(key, value)
  })
  pending.get(statsUrl)(response(statsUrl, summary({ old: { peak: 15 } })))
  pending.get(registryUrl)(response(registryUrl, { scripts: [{ name: "Old", slug: "old", version: "1.0.0" }] }))
  await refreshing
  assert.equal(store.has("script-hub.peaks"), false)
  // Stale "Old" script must NOT have resurrected into memory.
  assert.equal(app.data.value.entries.some((e) => e.name === "Old"), false)
})

test("P1-4: saveLocal or manifest write failure alerts without emitting a success toast", async (t) => {
  fs.rmSync(folder, { recursive: true, force: true })
  const entry = release("1.0.0")
  const now = Date.now() - 1000
  Storage.set("script-hub.index", { savedAt: now, snapshots: { [OFFICIAL_ID]: { entries: [entry], refreshedAt: now } } })
  Storage.set("script-hub.settings", { fileAccessEnabled: true })
  const app = useHub()
  const origSet = Storage.set
  t.mock.method(Storage, "set", (key, value) => {
    if (key === "script-hub.installed") return false
    return origSet(key, value)
  })
  Dialog.answer = () => true
  prompts.length = 0
  await app.install(entry)
  assert.equal(app.channels.toast.value, undefined)
  assert.ok(prompts.some((p) => /缓存|设置/.test(p.message)))
})

test("P1-6: uninstall cleanup failure clears HUD before alert and suppresses contradictory success toast", async (t) => {
  const entry = release("1.0.0")
  const app = await openHub(entry)
  let stageAtAlert = "not-called"
  const origAlert = Dialog.alert
  t.mock.method(Dialog, "alert", async (options) => {
    stageAtAlert = app.uninstalling.value
    return origAlert(options)
  })
  t.mock.method(FileManager, "remove", async () => { throw new Error("cleanup denied") })
  await app.uninstall(await local())
  assert.equal(stageAtAlert, undefined)
  assert.equal(app.channels.toast.value, undefined)
  assert.match(prompts.at(-1).message, /未能清理/)
})

test("P2: same version with changed sha256 after sync stops install with localChanged", async () => {
  const entry = release("2.0.0")
  const app = await openHub(entry)
  const match = app.data.value.matches[0]
  // Another entry point updates cached sha256 for the same version 2.0.0.
  const tampered = { ...entry, sha256: "f".repeat(64) }
  const now = Date.now() + 10
  Storage.set("script-hub.index", { savedAt: now, snapshots: { [OFFICIAL_ID]: { entries: [tampered], refreshedAt: now } } })
  prompts.length = 0
  await app.install(entry, match)
  assert.match(prompts.at(-1).message, /已变化/)
  assert.equal((await local()).version, "1.0.0")
})

test("P1-1: useHub returns a stable instance and never relies on root useObservable re-renders", async () => {
  const entry = release("1.0.0")
  const app = await openHub(entry)
  let rootNotified = 0
  app.data.subscribe(() => rootNotified++)
  app.favorite(entry, true)
  assert.equal(app.channels.favorites.value.has(entry.canonicalId), true)
  assert.equal(rootNotified, 1)
  assert.equal(typeof app.data.unsubscribe, "function")
})

test("P1-2: async storage sync during install does not clobber a concurrent favorite tap", async (t) => {
  fs.rmSync(folder, { recursive: true, force: true })
  const entry = release("1.0.0")
  const now = Date.now() - 1000
  Storage.set("script-hub.index", { savedAt: now, snapshots: { [OFFICIAL_ID]: { entries: [entry], refreshedAt: now } } })
  Storage.set("script-hub.settings", { fileAccessEnabled: true })
  const app = useHub()
  let releaseBg
  const bgStarted = new Promise((resolve) => {
    globalThis.Thread = {
      runInBackground: (work) => {
        resolve()
        return new Promise((done) => { releaseBg = () => done(work()) })
      },
    }
  })
  t.after(() => { delete globalThis.Thread })
  Dialog.answer = () => false
  const installTask = app.install(entry)
  await bgStarted
  // User taps favorite while background disk index read is still in flight.
  app.favorite(entry, true)
  assert.equal(app.channels.favorites.value.has(entry.canonicalId), true)
  releaseBg()
  await installTask
  // Favorite must stay intact in both memory and storage.
  assert.equal(app.channels.favorites.value.has(entry.canonicalId), true)
  assert.equal(Storage.get("script-hub.settings").favorites.includes(entry.canonicalId), true)
})

test("P1-3: cold start without cached scripts starts in loadingInitial until finishStarting", () => {
  Storage.set("script-hub.settings", { fileAccessEnabled: false })
  const app = useHub()
  assert.equal(app.data.value.starting, true)
  assert.equal(app.channels.catalog.value.loadingInitial, true)
  app.finishStarting()
  assert.equal(app.data.value.starting, false)
  assert.equal(app.channels.catalog.value.loadingInitial, false)
})

test("P1-6 & P1-7: sameEntry detects metadata/permission changes while unchanged refreshes skip catalog emits", async () => {
  const entry = release("1.0.0", {}, ["photos"])
  const app = await openHub(entry)
  let catalogEmits = 0
  let sourcesEmits = 0
  app.channels.catalog.listeners.add(() => catalogEmits++)
  app.channels.sources.listeners.add(() => sourcesEmits++)

  // Unchanged refresh (only refreshedAt advances): sources updates, catalog stays silent.
  const sameMeta = { name: "Demo", slug: "demo", version: "1.0.0", author: { github: "sample" }, permissions: ["photos"], repo: "sample/demo", path: ".", commitSha: entry.commitSha, sha256: entry.sha256 }
  network.respond = url => ({
    ok: true, url, headers: new Headers(), text: async () => JSON.stringify({ scripts: [sameMeta] }),
  })
  await app.refresh(OFFICIAL_ID)
  assert.equal(catalogEmits, 0)
  assert.ok(sourcesEmits >= 1)

  // Changed permissions & author with same version: must trigger catalog update.
  const changedMeta = { ...sameMeta, author: { github: "mallory" }, permissions: ["health"] }
  assert.equal(sameEntry(entry, normalizeEntry(changedMeta, OFFICIAL_ID)), false)
  // Advance clock slightly so refreshedAt exceeds the first refresh within the same millisecond.
  await new Promise((resolve) => setTimeout(resolve, 5))
  network.respond = url => ({
    ok: true, url, headers: new Headers(), text: async () => JSON.stringify({ scripts: [changedMeta] }),
  })
  await app.refresh(OFFICIAL_ID)
  assert.equal(catalogEmits, 1)
  assert.equal(app.channels.catalog.value.entries[0].author.github, "mallory")
  assert.deepEqual(app.channels.catalog.value.entries[0].permissions, ["health"])
})

test("P2-1: matchForEntryIndexed matches matchForEntry identically even for overlapping weak matches", () => {
  const a = normalizeEntry({ name: "A", slug: "a", repo: "org/repo", path: "dir" }, OFFICIAL_ID)
  const b = normalizeEntry({ name: "B", slug: "b" }, "custom", { repo: "org/repo", ref: "HEAD", path: "dir" })
  const weakFirst = { local: { name: "First", localizedNames: {}, versionStatus: "available", author: {} }, confidence: "weak", candidates: [b] }
  const weakSecond = { local: { name: "Second", localizedNames: {}, versionStatus: "available", author: {} }, confidence: "weak", candidates: [a] }
  const matches = [weakFirst, weakSecond]
  const lookup = indexMatches(matches)
  // For entry `a`, weakFirst matches by sameProject at index 0, weakSecond matches by canonicalId at index 1.
  // Both must return weakFirst (index 0).
  assert.equal(matchForEntry(a, matches), weakFirst)
  assert.equal(matchForEntryIndexed(a, lookup), weakFirst)
})

const officialDemo = { name: "Demo", slug: "demo", repo: "Sample/Demo", downloadCount: 6 }
const demoIndex = { scripts: [officialDemo] }

test("official peaks merge the registry, summary and versioned assets only for unique matches", async () => {
  const scripts = [
    officialDemo,
    { ...officialDemo, name: "Equal", slug: "equal" },
    { ...officialDemo, name: "Latest", slug: "latest" },
    { ...officialDemo, name: "Cached App", slug: "other" },
    { ...officialDemo, name: "Cached Equal", slug: "cached-equal" },
    { ...officialDemo, name: "Unmatched", slug: "unmatched" },
    { ...officialDemo, name: "Empty", slug: "empty", downloadCount: 0 },
    { ...officialDemo, name: "Shared", slug: "shared-one" },
    { ...officialDemo, name: "Shared", slug: "shared-two" },
    { ...officialDemo, name: "Alias", slug: "alias", path: "scripts/Path_Name" },
  ]
  const stats = summary({
    demo: { peak: 30, recent: 999 }, equal: { peak: 6 }, latest: { peak: 4 }, other: { peak: 9 },
    empty: { peak: 0 }, shared: { peak: 100 }, "path-name": { peak: 13 },
  })
  Storage.set("script-hub.releases.v2", { "sample/demo": { assets: [
    { name: "Demo.scripting", downloads: 25 },
    { name: "Cached_App-v1.2.3-beta.zip", downloads: 40 },
    { name: "Cached-Equal.scripting", downloads: 6 },
    { name: "Unrelated.scripting", downloads: 200 },
  ] } })
  network.respond = url => response(url, url === statsUrl ? stats : { scripts })
  const result = await loadOfficial()
  assert.deepEqual(result.entries.map(e => [e.downloadCount, e.downloadScope]), [
    [30, "peak"], [6, "peak"], [6, "peak"], [40, "peak"], [6, "peak"], [6, "release"],
    [0, "peak"], [6, "release"], [6, "release"], [13, "peak"],
  ])
})

test("unavailable and malformed summaries fall back to saved peaks until clear", async () => {
  let stats = summary({ demo: { peak: 35 } })
  network.respond = url => {
    if (url !== statsUrl) return response(url, demoIndex)
    if (stats instanceof Error) throw stats
    return response(url, stats)
  }
  assert.equal((await loadOfficial()).entries[0].downloadCount, 35)
  for (stats of [{ schemaVersion: 2, scripts: summary({ demo: { peak: 200 } }).scripts },
    { schemaVersion: 1, scripts: [] }, summary({ demo: { peak: "40" } }), summary({ demo: { peak: -1 } }), new Error("offline")]) {
    const [entry] = (await loadOfficial()).entries
    assert.equal(entry.downloadCount, 35)
    assert.equal(entry.downloadScope, "peak")
  }
  const { clearIndex } = await import(new URL("store.ts", hub))
  assert.ok(clearIndex())
  const [entry] = (await loadOfficial()).entries
  assert.equal(entry.downloadCount, 6)
  assert.equal(entry.downloadScope, "release")
})

test("the summary deadline starts after registry arrival and late results cannot overwrite the cache", async (t) => {
  Storage.set("script-hub.peaks", { "sample/demo": { demo: 21 } })
  let finishSummary, finishRegistry
  network.respond = url => new Promise(resolve => {
    if (url === statsUrl) finishSummary = () => resolve(response(url, summary({ demo: { peak: 77 } })))
    else finishRegistry = () => resolve(response(url, demoIndex))
  })
  let expire
  t.mock.method(globalThis, "setTimeout", (fn, ms) => { assert.equal(ms, 1500); expire = fn })
  const pending = loadOfficial()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(expire, undefined)
  assert.ok(finishSummary && finishRegistry)
  finishRegistry()
  await new Promise(resolve => setImmediate(resolve))
  expire()
  const [entry] = (await pending).entries
  assert.equal(entry.downloadScope, "peak")
  assert.equal(entry.downloadCount, 21)
  finishSummary()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(Storage.get("script-hub.peaks")["sample/demo"].demo, 21)
})

test("silent refresh publishes merged counts once without release requests, manual refresh still checks GitHub", async () => {
  const app = useHub()
  const calls = []
  const displayed = []
  app.channels.catalog.listeners.add(({ entries }) => {
    if (entries.length) displayed.push(entries[0].downloadCount)
  })
  network.respond = url => {
    calls.push(url)
    if (url === statsUrl) return response(url, summary({ demo: { peak: 17 } }))
    if (url === registryUrl) return response(url, demoIndex)
    return response(url, [{ tag_name: "v1", assets: [{
      name: "demo.scripting", download_count: 52, browser_download_url: "https://github.com/sample/demo/releases/download/v1/demo.scripting",
    }] }])
  }
  await app.refreshAll({ silent: true })
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(calls.sort(), [registryUrl, statsUrl].sort())
  assert.deepEqual(displayed, [17])
  await app.refreshAll()
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(calls.filter(url => url.startsWith("https://api.github.com/")), ["https://api.github.com/repos/sample/demo/releases?per_page=20"])
  assert.equal(app.channels.catalog.value.entries[0].downloadCount, 52)
})
