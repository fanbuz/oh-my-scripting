# oh-my-scripting

A collection of scripts and widgets for the [Scripting](https://www.scripting.fun/) app on iPhone and iPad.

适用于 iPhone 和 iPad 上 [Scripting](https://www.scripting.fun/) App 的脚本与小组件合集。

> Unofficial project, not affiliated with the Scripting team.
>
> 非官方项目，与 Scripting 官方团队无关。

## Scripts | 脚本

| Script | Description | Install |
| --- | --- | --- |
| [Price Gap<br>价差](scripts/Price%20Gap) | Compare app and in-app purchase prices across 49 regions, converted to your currency and sorted from lowest to highest. Watch items on the Home Screen and Lock Screen with widgets.<br><br>比较 App 与内购在 49 个地区的售价，换算成同一货币后从低到高排列。关注的项目可在桌面和锁屏小组件中查看。 | [Import<br>导入](https://scripting.fun/import_scripts?urls=%5B%22https%3A%2F%2Fgithub.com%2Ffanbuz%2Foh-my-scripting%2Ftree%2Fmain%2Fscripts%2FPrice%20Gap%22%5D) |

Open the import link on your iPhone or iPad.

请在 iPhone 或 iPad 上打开导入链接。

### Price Gap | 价差

- **Search or paste.** Enter an app name, paste an App Store link, or share an app from the App Store to Scripting.
  **搜索或粘贴。** 输入 App 名称、粘贴 App Store 链接，或从 App Store 分享到 Scripting。
- **Same item, every region.** Purchases are matched by ID, so different names in different regions don't matter.
  **同一项目，逐区对比。** 内购按编号匹配，各地区名称不同也不影响。
- **Watch.** Tap the star to show an item on the home page and in widgets. A small widget shows the first item. Enter a number as its parameter to pick another.
  **关注。** 点星标后，项目会显示在首页和小组件中。小号小组件默认显示第一项，在参数中填写数字可切换。

Prices come from the App Store, and Apple only lists some popular in-app purchases in each region. Exchange rates are from [Exchange Rate API](https://www.exchangerate-api.com). Converted prices are for reference only.

价格来自 App Store，苹果在每个地区只公布部分热门内购。汇率来自 [Exchange Rate API](https://www.exchangerate-api.com)，折算价格仅供参考。

## Usage | 使用方法

1. Install Scripting from the [App Store](https://apps.apple.com/app/id6479691128).
   从 [App Store](https://apps.apple.com/app/id6479691128) 安装 Scripting。
2. Open an import link from the table above on your iPhone or iPad.
   在 iPhone 或 iPad 上打开上表中的导入链接。
3. Review the script and its permissions, then import.
   查看脚本内容和所需权限后导入。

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
