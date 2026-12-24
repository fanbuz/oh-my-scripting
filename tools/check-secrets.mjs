#!/usr/bin/env node
// Blocks sensitive data from being committed. Findings never print the matched value.
// 阻止敏感信息被提交。报告只给出位置和规则，不输出命中的内容。
//
//   node tools/check-secrets.mjs            check all tracked files | 检查全部已跟踪文件
//   node tools/check-secrets.mjs --staged   check staged content    | 检查暂存区内容
//
// False positive: add "check-secrets: allow" to that line.
// 误报：在该行加上 "check-secrets: allow"。

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const git = (...args) => execFileSync("git", args, { maxBuffer: 256 * 1024 * 1024 });
const root = git("rev-parse", "--show-toplevel").toString().trim();
const staged = process.argv.includes("--staged");

const ALLOW_MARK = "check-secrets: allow";
// Private terms such as company domains. Git-ignored, one per line.
// 公司域名等私有词，每行一个，不会提交。
const TERMS_FILE = "sensitive-terms.local.txt";

const ALLOWED_FILE = /(^|\/)\.env\.example$/;
const BLOCKED_FILE = new RegExp(
  [
    String.raw`(^|/)\.env(\..*)?$`,
    String.raw`\.local(\.[^/]*)?$`,
    String.raw`\.(pem|key|p8|p12|pfx|cer|jks|keystore|mobileprovision)$`,
    String.raw`(^|/)id_(rsa|ed25519)[^/]*$`,
    String.raw`(^|/)\.(netrc|npmrc)$`,
    String.raw`(^|/)(credentials|secrets)(\.(json|ya?ml)$|/)`,
    String.raw`(^|/)service-account[^/]*\.json$`,
    String.raw`(^|/)private/`,
    String.raw`\.(har|pcap|sqlite3?|db|bak|log|scripting|scriptingenc)$`,
  ].join("|"),
  "i",
);

const PLACEHOLDER = /^(<.*>|\$\{.*\}|\{\{.*\}\}|x+|\*+|\.+)$|your|example|placeholder|changeme|dummy|redacted|xxxx|示例|请输入/i;
// Storage key names such as "gitea.token", not actual values | 存储键名，不是真实的值
const KEY_NAME = /^[a-z]+([._:-][a-z]+)*$|^[a-z]+([A-Z][a-z]+)+$|^[A-Z]+(_[A-Z]+)*$/;

const SAFE_IPV4 = /^(127\.|0\.0\.0\.0$|255\.|192\.0\.2\.|198\.51\.100\.|203\.0\.113\.|1\.1\.1\.1$|8\.8\.[48]\.[48]$|223\.5\.5\.5$|114\.114\.114\.114$)/;
const SAFE_EMAIL = /@(([\w-]+\.)*example\.(com|org|net)|users\.noreply\.github\.com)$|^git@(github|gitlab)\.com$/i;

const RULES = [
  { name: "private key | 私钥", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  {
    name: "service token | 平台令牌",
    re: /\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,}|glpat-[\w-]{20,}|sk-[\w-]{20,}|AKIA[0-9A-Z]{16}|LTAI[A-Za-z0-9]{12,}|AIza[\w-]{35}|xox[abprs]-[\w-]{10,}|\d{8,10}:AA[\w-]{33})/g,
  },
  { name: "JWT", re: /\beyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/g },
  { name: "Authorization header | 鉴权请求头", re: /\b(?:Bearer|Basic|token)\s+([A-Za-z0-9._~+/=-]{20,})/gi, skip: (m) => PLACEHOLDER.test(m[1]) },
  {
    name: "hard-coded credential | 硬编码凭据",
    re: /(?:password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key|private[_-]?key|cookie|authorization)["'`]?\s*[:=]\s*(["'`])((?:(?!\1).){6,512})\1/gi,
    skip: (m) => PLACEHOLDER.test(m[2]) || KEY_NAME.test(m[2]) || m[2].includes("${") || /^[^\x00-\x7F]/.test(m[2]),
  },
  { name: "credentials in URL | URL 中的账号密码", re: /\bhttps?:\/\/[^\s/:@"'`]+:([^\s/@"'`]+)@/g, skip: (m) => PLACEHOLDER.test(m[1]) || m[1].startsWith("$") },
  {
    name: "token in URL | URL 中的令牌",
    re: /[?&](?:access_?token|token|api_?key|key|secret|sign|sig)=([\w%.-]{12,})/gi,
    skip: (m) => PLACEHOLDER.test(m[1]),
  },
  {
    name: "IP address | IP 地址",
    re: /(?<![\w.-]|[A-Za-z]\/)((?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3})(?![\w.]*\d)/g,
    skip: (m) => SAFE_IPV4.test(m[1]),
  },
  { name: "internal host | 内网域名", re: /(?::\/\/|@)[\w.-]{1,253}\.(?:local|lan|internal|intranet|corp|home)\b/gi },
  { name: "email | 邮箱", re: /(?<![\w.+-])[\w.+-]{1,64}@(?:[\w-]{1,63}\.){1,5}[A-Za-z]{2,24}\b/g, skip: (m) => SAFE_EMAIL.test(m[0]) },
  { name: "mobile number | 手机号", re: /(?<![\w.])(?:\+?86[- ]?)?1[3-9]\d{9}(?![\w.])/g },
  { name: "ID number | 身份证号", re: /(?<!\w)[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx](?!\w)/g },
  { name: "home directory path | 本机用户目录", re: /(?:\/Users|\/home|[A-Z]:\\Users)[/\\](?!Shared\b|runner\b)[A-Za-z0-9][\w.-]*/g, skip: (m) => PLACEHOLDER.test(m[0]) },
];

const termsPath = join(root, TERMS_FILE);
const terms = existsSync(termsPath)
  ? readFileSync(termsPath, "utf8").split(/\r?\n/).map((s) => s.trim().toLowerCase()).filter((s) => s && !s.startsWith("#"))
  : [];

const files = (staged ? git("-C", root, "diff", "--cached", "--name-only", "--diff-filter=ACMRT", "-z") : git("-C", root, "ls-files", "-z"))
  .toString()
  .split("\0")
  .filter(Boolean);

// Submodules (160000) have no content here; symlinks (120000) store their target path.
// 子模块（160000）在此没有内容；软链接（120000）保存的是目标路径。
const modes = new Map(
  git("-C", root, "ls-files", "-s", "-z").toString().split("\0").filter(Boolean).map((l) => [l.slice(l.indexOf("\t") + 1), l.slice(0, 6)]),
);

const findings = [];
const binaries = [];

for (const file of files) {
  if (BLOCKED_FILE.test(file) && !ALLOWED_FILE.test(file)) {
    findings.push(`${file}  blocked file type | 禁止提交的文件`);
    continue;
  }
  if (terms.some((t) => file.toLowerCase().includes(t))) findings.push(`${file}  private term in file name | 文件名含私有词`);

  const path = join(root, file);
  if (!staged && !existsSync(path)) continue;
  const mode = modes.get(file);
  if (mode === "160000") continue;
  const content = staged || mode === "120000" ? git("-C", root, "show", `:${file}`) : readFileSync(path);
  if (content.includes(0)) {
    binaries.push(file);
    continue;
  }

  content.toString("utf8").split(/\r?\n/).forEach((line, i) => {
    if (line.includes(ALLOW_MARK)) return;
    const at = `${file}:${i + 1}`;
    for (const { name, re, skip } of RULES) {
      if ([...line.matchAll(re)].some((m) => !skip?.(m))) findings.push(`${at}  ${name}`);
    }
    const lower = line.toLowerCase();
    if (terms.some((t) => lower.includes(t))) findings.push(`${at}  private term | 私有词`);
  });
}

if (binaries.length) {
  console.log("Review by hand, binary content is not scanned | 二进制文件未扫描，请人工确认：");
  binaries.forEach((f) => console.log(`  ${f}`));
}
if (findings.length) {
  console.error(`Sensitive data found, ${findings.length} issue(s) | 发现敏感信息，共 ${findings.length} 处：`);
  findings.forEach((f) => console.error(`  ${f}`));
  process.exit(1);
}
console.log(`No sensitive data found in ${files.length} file(s) | 已检查 ${files.length} 个文件，未发现敏感信息`);
