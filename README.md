# oh-my-scripting

A collection of scripts and widgets for the [Scripting](https://www.scripting.fun/) app on iPhone and iPad.

适用于 iPhone 和 iPad 上 [Scripting](https://www.scripting.fun/) App 的脚本与小组件合集。

> Unofficial project, not affiliated with the Scripting team.
>
> 非官方项目，与 Scripting 官方团队无关。

## Scripts | 脚本

No scripts yet. The first one is on the way.

暂无脚本，首个脚本正在准备中。

## Usage | 使用方法

1. Install Scripting from the [App Store](https://apps.apple.com/app/id6479691128).
   从 [App Store](https://apps.apple.com/app/id6479691128) 安装 Scripting。
2. Copy the GitHub link of a script directory and open [Import Scripts](https://scripting.fun/import_scripts) to generate an import link.
   复制脚本目录的 GitHub 链接，打开[导入脚本](https://scripting.fun/import_scripts)页面生成导入链接。
3. Open the link on your iPhone or iPad, review the requested permissions, then import.
   在 iPhone 或 iPad 上打开该链接，确认所需权限后导入。

## Structure | 目录结构

```text
scripts/<Script Name>/
├── script.json    # Metadata | 元数据
├── index.tsx      # Entry | 入口
└── widget.tsx     # Optional widget | 可选的小组件
```

## Development | 本地开发

Requires Node.js 20 or later. Enable the pre-commit check once after cloning:

需要 Node.js 20 或更高版本。克隆后执行一次，启用提交前检查：

```sh
git config core.hooksPath .githooks
```

Sync scripts between your computer and the app:

在电脑与 App 之间同步脚本：

```sh
npx scripting-cli start
```

## Sensitive data rules | 脱敏规则

This repository is public. Every script must follow these rules:

本仓库是公开的，所有脚本都必须遵守以下规则：

- **No secrets in code.** Let users enter tokens, passwords and cookies themselves, and store them in `Keychain`, not `Storage`.
  **代码中不写密钥。** 令牌、密码、Cookie 由用户自行填写，并存入 `Keychain`，不要存入 `Storage`。
- **No private addresses.** Server URLs, internal hosts and IP addresses must be settings. Use `example.com` or `192.0.2.1` in samples.
  **不写私有地址。** 服务器地址、内网域名和 IP 一律做成设置项，示例使用 `example.com` 或 `192.0.2.1`。
- **No personal data.** This covers names, phone numbers, emails, ID numbers, precise locations and local user paths.
  **不含个人信息。** 包括姓名、手机号、邮箱、证件号、精确位置和本机用户路径。
- **Check screenshots by hand.** Images are not scanned. Remove personal content and location metadata first.
  **截图需人工检查。** 图片不会被扫描，提交前请去除个人内容和位置信息。
- **No packaged scripts.** `.scripting` files cannot be reviewed in a diff, so commit the source instead.
  **不提交打包文件。** `.scripting` 的内容无法在差异中审查，请提交源码。

[`.gitignore`](.gitignore) keeps sensitive files out, and [`tools/check-secrets.mjs`](tools/check-secrets.mjs) checks file contents before each commit and again in CI. To block your own private terms, such as a company domain, list them one per line in `sensitive-terms.local.txt`. That file is never committed.

[`.gitignore`](.gitignore) 负责排除敏感文件，[`tools/check-secrets.mjs`](tools/check-secrets.mjs) 会在每次提交前检查文件内容，并在 CI 中复查。如需拦截公司域名等私有词，请逐行写入 `sensitive-terms.local.txt`，该文件不会被提交。

## Links | 相关链接

- [Scripting website | Scripting 官网](https://www.scripting.fun/)
- [Documentation | 开发文档](https://scriptingapp.github.io/)
- [Official scripts | 官方脚本库](https://github.com/ScriptingApp/scripts)
- [Chinese community scripts | 中文社区脚本](https://github.com/ScriptingApp/Community-Scripts)
- [Development skill for coding agents | AI 编程助手开发 Skill](https://github.com/ScriptingApp/scripting-app-development)

## License | 许可证

[MIT](LICENSE)
