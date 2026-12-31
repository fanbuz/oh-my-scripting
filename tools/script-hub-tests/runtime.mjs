// Offline Scripting adapter. All filesystem operations stay in a temporary directory.
import fs from "node:fs"
import path from "node:path"
import os from "node:os"
import { createHash } from "node:crypto"

export const Path = path
export const AppEvents = {}
export const Script = { name: "Script Hub", createImportScriptsURLScheme: ([url]) => "import:" + url }
export const Widget = { reloadAll() {} }
export const useRef = current => ({ current })
export const useEffect = setup => setup()
export const useObservable = init => ({ value: init(), setValue(value) { this.value = value } })
export const useState = init => [init(), () => {}]
export const imports = []
globalThis.Safari = { openURL: async url => { imports.push(url); return true } }
export const Device = { systemLanguageCode: "zh" }
export const root = fs.mkdtempSync(path.join(os.tmpdir(), "script-hub-test-"))
export const prompts = []
export const store = new Map()
export const network = {}
export const fetch = (url) => network.respond(url)

class Bytes {
  constructor(buffer) { this.buffer = buffer }
  get size() { return this.buffer.length }
  toHexString() { return this.buffer.toString("hex") }
  static fromString(text) { return new Bytes(Buffer.from(text)) }
}
globalThis.Data = Bytes
globalThis.Crypto = { sha256: data => new Bytes(createHash("sha256").update(data.buffer).digest()) }
globalThis.Dialog = {
  confirm: async options => { prompts.push(options); return Dialog.answer() },
  alert: async options => { prompts.push(options) },
  actionSheet: async () => 0,
}
globalThis.Storage = {
  get: key => structuredClone(store.get(key)),
  set: (key, value) => { store.set(key, structuredClone(value)); return true },
  remove: key => store.delete(key),
}
for (const name of ["scripts", "tmp", "docs"]) fs.mkdirSync(path.join(root, name))
globalThis.FileManager = {
  scriptsDirectory: path.join(root, "scripts"), temporaryDirectory: path.join(root, "tmp"),
  documentsDirectory: path.join(root, "docs"), appGroupDocumentsDirectory: root,
  isiCloudEnabled: false, isFileStoredIniCloud: () => false,
  existsSync: fs.existsSync,
  isLinkSync: file => !!fs.lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink(),
  isDirectorySync: file => fs.statSync(file).isDirectory(),
  isFileSync: file => fs.statSync(file).isFile(),
  createDirectory: (file, recursive) => fs.promises.mkdir(file, { recursive }),
  readAsData: async file => new Bytes(await fs.promises.readFile(file)),
  writeAsData: (file, data) => fs.promises.writeFile(file, data.buffer),
  readAsString: file => fs.promises.readFile(file, "utf8"),
  readAsStringSync: file => fs.readFileSync(file, "utf8"),
  writeAsString: fs.promises.writeFile,
  copyFile: fs.promises.copyFile, rename: fs.promises.rename, readDirectory: fs.promises.readdir,
  remove: file => fs.promises.rm(file, { recursive: true }),
}
