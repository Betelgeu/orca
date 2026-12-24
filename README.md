<h1 align="center">
  <a href="https://github.com/Betelgeu/orca"><img src="resources/build/icon.png" alt="Orca" width="64" valign="middle" /></a> Orca · AGY Powertools
</h1>

<p align="center">
  <a href="https://github.com/Betelgeu/orca/tree/Betelgeu/agy-powertools"><img src="https://img.shields.io/badge/fork-Betelgeu%2Forca-08C?style=flat&amp;logo=github" alt="Fork: Betelgeu/orca" /></a>
  <a href="https://github.com/stablyai/orca"><img src="https://img.shields.io/github/stars/stablyai/orca?style=flat&amp;label=upstream%20%E2%98%85&amp;color=08C" alt="Upstream GitHub stars" /></a>
  <img src="https://img.shields.io/badge/license-MIT-08C?style=flat" alt="License: MIT" />
  <a href="https://discord.gg/fzjDKHxv8Q"><img src="https://img.shields.io/badge/Discord-5865F2?logo=discord&amp;logoColor=white" alt="Orca Discord" /></a>
  <img src="https://img.shields.io/badge/macOS%20%7C%20Windows%20%7C%20Linux-4493F8?style=flat-square" alt="Supported upstream platforms" />
</p>

<h2 align="center">为 Antigravity 深度增强的多智能体 IDE。</h2>

<p align="center">
  基于 <a href="https://github.com/stablyai/orca">Orca</a> 的定制 Fork：原生遥测、任务进度、会话分支、配额与用量分析、HTML 视觉画廊。
</p>

<h3 align="center"><a href="#快速开始"><ins>快速开始</ins></a> &nbsp;·&nbsp; <a href="#核心增强一览"><ins>效果展示 ↓</ins></a> &nbsp;·&nbsp; <a href="https://orca.dev/docs"><ins>Orca 文档 →</ins></a></h3>

<p align="center">
  <img src="docs/assets/agy-powertools/composer-hero.png" alt="多色上下文拆解与展开的任务进度 HUD：Token 构成、缓存复用、粒子球、点阵进度与子智能体" width="960" />
</p>

<p align="center">
  <sub>原生 AGY 遥测 · 多色上下文拆解 · 悬浮任务进度（局部界面拼图）</sub>
</p>

## 核心增强一览

### 看得见的执行状态

点击上下文指示器查看 Token 分类、缓存复用与剩余空间；悬停输入框上方的 HUD，展开 3D 粒子球、20 点矩阵和子智能体进度。工作态则由贴边流光与实时吞吐量火花线反馈。

<p align="center">
  <img src="docs/assets/agy-powertools/working-glow.png" alt="贴合输入框原边框的渐变流光，以及上下文环和吞吐量火花线" width="960" />
</p>

### 所有额度，一个入口

左下角统一查看 Antigravity 的 5 小时、周限额及各模型池，支持 macOS 系统代理继承与 Cloud Code 配额查询降级。

<p align="center">
  <img src="docs/assets/agy-powertools/antigravity-quota.png" alt="左下角统一用量栏与 Antigravity 详细配额弹窗" width="960" />
</p>

### 从周限额到模型健康

在 **设置 → AI 提供商账户 → Antigravity → AGY 增强工具**，一站式查看周周期消耗、缓存命中、参考费用、53 周热力图与模型健康分析。

<p align="center">
  <img src="docs/assets/agy-powertools/agy-analytics.png" alt="Antigravity 账户下的 AGY 增强工具入口及周配额分析、趋势和 53 周热力图" width="960" />
</p>

### Antigravity &amp; Cursor 独立统计

在 **设置 → 统计和使用情况** 启用对应提供商，即可按应用查看本地用量，并汇入全局概览；仅有上下文 Token 的 Cursor 历史不虚构输出或费用。

<table>
<tr>
<td width="50%" valign="top" align="center">
  <strong>Antigravity</strong><br />
  <a href="docs/assets/agy-powertools/antigravity-stats.png"><img src="docs/assets/agy-powertools/antigravity-stats.png" alt="Antigravity 独立统计：输入、输出、缓存、推理及估算成本" width="100%" /></a>
</td>
<td width="50%" valign="top" align="center">
  <strong>Cursor</strong><br />
  <a href="docs/assets/agy-powertools/cursor-stats.png"><img src="docs/assets/agy-powertools/cursor-stats.png" alt="Cursor 独立统计：上下文 Token、会话和最常用模型" width="100%" /></a>
</td>
</tr>
</table>

### 一条命令，展开另一条思路

`/btw`、`/side` 随时旁路提问，`/fork` 保留上下文并创建独立会话分支；输入 `/` 即可探索 AGY 工作流命令。

<p align="center">
  <img src="docs/assets/agy-powertools/slash-commands.png" alt="AGY 斜杠命令菜单、原生会话分支及支线聊天" width="960" />
</p>

### 读懂思考，预见下一问

思考过程支持双语对照并保留代码标识符，输入框可预测下一步提问（`Tab` 采纳，`Esc` 忽略）；两项均为可选 Beta。

<p align="center">
  <img src="docs/assets/agy-powertools/beta-assist.png" alt="双语思考过程翻译与输入框意图预测" width="960" />
</p>

### 让每份 HTML 报告都看得见（HTML Library）

项目、Bot 和 Bot Group 共用右侧 **HTML 库**，自动收集交付报告并保存本地快照。三行极简顶栏下就是实时缩略图照片墙；同一会话的同名报告默认折叠，可随时查看历史版本，不删除原件。导入、关注目录、AI 整理等低频操作收进 `⋯`。

<table>
<tr>
<td width="50%" valign="top" align="center">
  <strong>三行顶栏 · 同名报告折叠</strong><br />
  <a href="docs/assets/agy-powertools/html-library-v3-sidebar-2x.png"><img src="docs/assets/agy-powertools/html-library-v3-sidebar-2x.png" alt="极简右栏照片墙，三份同名报告折叠在一张卡片内" width="100%" /></a>
</td>
<td width="50%" valign="top" align="center">
  <strong>深色主题 · 低频操作菜单</strong><br />
  <a href="docs/assets/agy-powertools/html-library-v3-overflow-dark-2x.png"><img src="docs/assets/agy-powertools/html-library-v3-overflow-dark-2x.png" alt="深色 HTML 库与右上角更多操作菜单" width="100%" /></a>
</td>
</tr>
</table>

点击报告即打开唯一的 **Quick Look** 大幅交互预览，一键下载 `.html` 快照，或精准跳回并高亮原始交付消息。聚焦卡片按 `Space` 预览，`Esc` 返回照片墙。

<p align="center">
  <a href="docs/assets/agy-powertools/html-library-v3-quick-look-2x.png"><img src="docs/assets/agy-powertools/html-library-v3-quick-look-2x.png" alt="Quick Look 大幅交互预览、同名报告版本切换、下载和返回交付消息" width="960" /></a>
</p>
<p align="center">
  <a href="docs/assets/agy-powertools/html-library-v3-delivery-jump-2x.png"><img src="docs/assets/agy-powertools/html-library-v3-delivery-jump-2x.png" alt="从 HTML 库精准跳转到会话中的原始报告交付消息并高亮" width="960" /></a>
</p>

### 跟上自己的 Fork

在 **设置 → 通用 → 更新** 切换到 `Betelgeu/orca`，选择 Releases（检查并下载匹配的安装包）或 Branch（追踪最新提交）；新增功能均支持简体中文。

<p align="center">
  <img src="docs/assets/agy-powertools/fork-updates.png" alt="Fork 仓库更新源、Releases 渠道和更新检查结果示例" width="880" />
</p>

<sub>以上为界面局部截图与效果预览；展示的用量、费用和版本号仅用于说明界面，不代表实际账单或发布承诺。</sub>

---

## 快速开始

使用 Antigravity 功能前，请安装并登录 [agy CLI](https://antigravity.google/docs/getting-started?tab=cli)。

- **Fork**：[分支源码](https://github.com/Betelgeu/orca/tree/Betelgeu/agy-powertools) · [Releases](https://github.com/Betelgeu/orca/releases)
- **设置**：上下文遥测、吞吐量与任务 HUD 默认开启；流光、思考翻译和意图预测可在 AGY 增强工具子页按需开启。

<details>
<summary><strong>本地开发与 macOS 构建</strong></summary>

安装仓库要求的 Node.js 和 pnpm（参见 [贡献指南](.github/CONTRIBUTING.md)）。

```bash
git clone -b Betelgeu/agy-powertools https://github.com/Betelgeu/orca.git
cd orca
pnpm install
pnpm dev
```

本地 macOS Release 构建：

```bash
pnpm run build:mac
```

自动打包宿主架构的 `orcad-template`、DMG 和 ZIP，并记录构建 commit。Apple Silicon 的 App 位于 `dist/mac-arm64/Orca.app`，Intel 位于 `dist/mac/Orca.app`。自用构建不等于正式签名、公证发布。

</details>

<details>
<summary><strong>与官方 Orca 并排安装（macOS）</strong></summary>

退出正在运行的 Orca 后，把新构建的 App 复制为 `/Applications/Orca-AGY.app`（以下为 Apple Silicon 示例，目标路径不存在时使用）。

```bash
cp -R dist/mac-arm64/Orca.app /Applications/Orca-AGY.app
open /Applications/Orca-AGY.app
```

两版共享 `~/Library/Application Support/Orca` 下的设置、账户、工作区和历史记录。**可以并排安装，但不要同时运行**；切换前请完全退出另一版。

</details>

<details>
<summary><strong>限额刷新与其他设置</strong></summary>

- 若提示需要保存账户以读取额度，请前往 **设置 → AI 提供商账户 → Antigravity** 刷新 / 保存账户。Cloud Code 降级仍受服务可用性及账户条件限制。
- AGY 看板支持周配额周期、24h、7d、30d、全部历史，以及参考计价模式和币种。
- 自更新默认使用官方源，需手动切换 Fork 源；Branch 渠道追踪提交，不等同于安装包更新。

</details>

---

## 关于上游 Orca

**Bots inside your agent IDE.** Orca 是开源多智能体 IDE，接入你自己的 CLI Agent、工具及本地或远程机器；在原生聊天和终端之间切换，通过手机或 Slack 随时接管。

<p align="center">
  <a href="https://orca.dev"><img src="docs/assets/readme-hero.jpg" alt="上游 Orca 多智能体工作台与移动端" width="960" /></a>
</p>

- [Orca Bots](https://orca.dev/bots) · [Chat or Terminal](https://orca.dev/docs/agents/native-chat) · [多智能体编排](https://orca.dev/docs/cli/orchestration) · [隔离 Worktrees](https://orca.dev/docs/model/worktrees)
- [远程运行](https://orca.dev/docs/ways-to-run) · [Diff 审查](https://orca.dev/docs/review/annotate-ai-diff) · [Git 集成](https://orca.dev/docs/review/commit-push) · [Design Mode](https://orca.dev/docs/browser/design-mode) · [CLI](https://orca.dev/docs/cli/overview) · [Plugins](https://orca.dev/plugins)
- [移动端 iOS](https://apps.apple.com/us/app/orca-ide/id6766130217) · [Android](https://play.google.com/store/apps/details?id=dev.orca.app) · [APK 0.0.73](https://github.com/stablyai/orca/releases/download/android-v0.0.73/app-release.apk) · [移动端文档](https://orca.dev/docs/mobile)
- [Bot 安全](https://orca.dev/docs/bots/security) · [GitHub & Linear](https://orca.dev/docs/review/linear) · [Tabs、Panes 和 Splits](https://orca.dev/docs/model/tabs-panes-splits)

<p>
  <a href="https://docs.anthropic.com/claude/docs/claude-code"><kbd><img src="docs/assets/claude-logo.svg" alt="Claude Code logo" width="16" valign="middle" /> Claude Code</kbd></a> &nbsp;
  <a href="https://github.com/openai/codex"><kbd><img src="https://www.google.com/s2/favicons?domain=openai.com&sz=64" alt="Codex logo" width="16" valign="middle" /> Codex</kbd></a> &nbsp;
  <a href="https://x.ai/cli"><kbd><img src="https://www.google.com/s2/favicons?domain=x.ai&sz=64" alt="Grok logo" width="16" valign="middle" /> Grok</kbd></a> &nbsp;
  <a href="https://cursor.com/cli"><kbd><img src="https://www.google.com/s2/favicons?domain=cursor.com&sz=64" alt="Cursor logo" width="16" valign="middle" /> Cursor</kbd></a> &nbsp;
  <a href="https://docs.github.com/en/copilot/how-tos/set-up/install-copilot-cli"><kbd><img src="https://www.google.com/s2/favicons?domain=github.com&sz=64" alt="GitHub Copilot logo" width="16" valign="middle" /> GitHub Copilot</kbd></a> &nbsp;
  <a href="https://dev.meta.ai/docs/muse-code"><kbd><img src="src/shared/agent-icons/muse.png" alt="Muse logo" width="16" valign="middle" /> Muse</kbd></a> &nbsp;
  <a href="https://deepseek-harness.github.io/deepseek-harness/"><kbd><img src="src/shared/agent-icons/dsh.png" alt="DeepSeek Harness logo" width="16" valign="middle" /> DeepSeek Harness</kbd></a> &nbsp;
  <a href="https://zcode.z.ai/en/docs"><kbd><img src="src/shared/agent-icons/zcode.png" alt="ZCode logo" width="16" valign="middle" /> ZCode</kbd></a> &nbsp;
  <a href="https://opencode.ai/docs/cli/"><kbd><img src="https://www.google.com/s2/favicons?domain=opencode.ai&sz=64" alt="OpenCode logo" width="16" valign="middle" /> OpenCode</kbd></a> &nbsp;
  <a href="https://mimo.xiaomi.com/coder"><kbd><img src="https://www.google.com/s2/favicons?domain=mimo.xiaomi.com&sz=64" alt="MiMo Code logo" width="16" valign="middle" /> MiMo Code</kbd></a> &nbsp;
  <a href="https://agent.minimax.io/download"><kbd><img src="src/shared/agent-icons/minimax-code.png" alt="MiniMax Code logo" width="16" valign="middle" /> MiniMax Code</kbd></a> &nbsp;
  <a href="https://ampcode.com/manual#install"><kbd><img src="https://www.google.com/s2/favicons?domain=ampcode.com&sz=64" alt="Amp logo" width="16" valign="middle" /> Amp</kbd></a> &nbsp;
  <a href="https://openclaude.gitlawb.com/"><kbd><img src="resources/openclaude-logo.png" alt="OpenClaude logo" width="16" valign="middle" /> OpenClaude</kbd></a> &nbsp;
  <a href="https://antigravity.google/docs/getting-started?tab=cli"><kbd><img src="https://www.google.com/s2/favicons?domain=antigravity.google&sz=64" alt="Antigravity logo" width="16" valign="middle" /> Antigravity</kbd></a> &nbsp;
  <a href="https://pi.dev"><kbd><img src="https://pi.dev/favicon.svg" alt="Pi logo" width="16" valign="middle" /> Pi</kbd></a> &nbsp;
  <a href="https://omp.sh"><kbd><img src="https://omp.sh/favicon.svg" alt="oh-my-pi logo" width="16" valign="middle" /> oh-my-pi</kbd></a> &nbsp;
  <a href="https://hermes-agent.nousresearch.com/docs/"><kbd><img src="https://www.google.com/s2/favicons?domain=nousresearch.com&sz=64" alt="Hermes Agent logo" width="16" valign="middle" /> Hermes Agent</kbd></a> &nbsp;
  <a href="https://devin.ai/cli"><kbd><img src="https://www.google.com/s2/favicons?domain=devin.ai&sz=64" alt="Devin logo" width="16" valign="middle" /> Devin</kbd></a> &nbsp;
  <a href="https://goose-docs.ai/docs/quickstart/"><kbd><img src="https://www.google.com/s2/favicons?domain=goose-docs.ai&sz=64" alt="Goose logo" width="16" valign="middle" /> Goose</kbd></a> &nbsp;
  <a href="https://docs.augmentcode.com/cli/overview"><kbd><img src="https://www.google.com/s2/favicons?domain=augmentcode.com&sz=64" alt="Auggie logo" width="16" valign="middle" /> Auggie</kbd></a> &nbsp;
  <a href="https://github.com/autohandai/code-cli"><kbd><img src="https://www.google.com/s2/favicons?domain=autohand.ai&sz=64" alt="Autohand Code logo" width="16" valign="middle" /> Autohand Code</kbd></a> &nbsp;
  <a href="https://github.com/charmbracelet/crush"><kbd><img src="https://www.google.com/s2/favicons?domain=charm.sh&sz=64" alt="Charm logo" width="16" valign="middle" /> Charm</kbd></a> &nbsp;
  <a href="https://docs.cline.bot/cline-cli/overview"><kbd><img src="https://www.google.com/s2/favicons?domain=cline.bot&sz=64" alt="Cline logo" width="16" valign="middle" /> Cline</kbd></a> &nbsp;
  <a href="https://www.codebuddy.ai/cli"><kbd><img src="https://www.google.com/s2/favicons?domain=codebuddy.ai&sz=64" alt="CodeBuddy logo" width="16" valign="middle" /> CodeBuddy</kbd></a> &nbsp;
  <a href="https://www.codebuff.com/docs/help/quick-start"><kbd><img src="https://www.google.com/s2/favicons?domain=codebuff.com&sz=64" alt="Codebuff logo" width="16" valign="middle" /> Codebuff</kbd></a> &nbsp;
  <a href="https://freebuff.com"><kbd><img src="src/shared/agent-icons/freebuff.png" alt="Freebuff logo" width="16" valign="middle" /> Freebuff</kbd></a> &nbsp;
  <a href="https://commandcode.ai/docs/quickstart"><kbd><img src="https://www.google.com/s2/favicons?domain=commandcode.ai&sz=64" alt="Command Code logo" width="16" valign="middle" /> Command Code</kbd></a> &nbsp;
  <a href="https://docs.continue.dev/cli/quickstart"><kbd><img src="https://www.google.com/s2/favicons?domain=continue.dev&sz=64" alt="Continue logo" width="16" valign="middle" /> Continue</kbd></a> &nbsp;
  <a href="https://docs.factory.ai/cli/getting-started/quickstart"><kbd><img src="docs/assets/droid-logo.svg" alt="Droid logo" width="16" valign="middle" /> Droid</kbd></a> &nbsp;
  <a href="https://kilo.ai/docs/cli"><kbd><img src="https://raw.githubusercontent.com/Kilo-Org/kilocode/main/packages/kilo-vscode/assets/icons/kilo-light.svg" alt="Kilocode logo" width="16" valign="middle" /> Kilocode</kbd></a> &nbsp;
  <a href="https://www.kimi.com/code/docs/en/kimi-code-cli/getting-started.html"><kbd><img src="https://www.google.com/s2/favicons?domain=moonshot.cn&sz=64" alt="Kimi logo" width="16" valign="middle" /> Kimi</kbd></a> &nbsp;
  <a href="https://kiro.dev/docs/cli/"><kbd><img src="https://www.google.com/s2/favicons?domain=kiro.dev&sz=64" alt="Kiro logo" width="16" valign="middle" /> Kiro</kbd></a> &nbsp;
  <a href="https://github.com/mistralai/mistral-vibe"><kbd><img src="https://www.google.com/s2/favicons?domain=mistral.ai&sz=64" alt="Mistral Vibe logo" width="16" valign="middle" /> Mistral Vibe</kbd></a> &nbsp;
  <a href="https://docs.qoder.com/cli/overview"><kbd><img src="src/shared/agent-icons/qoder.png" alt="Qoder logo" width="16" valign="middle" /> Qoder</kbd></a> &nbsp;
  <a href="https://github.com/QwenLM/qwen-code"><kbd><img src="https://www.google.com/s2/favicons?domain=qwenlm.github.io&sz=64" alt="Qwen Code logo" width="16" valign="middle" /> Qwen Code</kbd></a> &nbsp;
  <a href="https://support.atlassian.com/rovo/docs/install-and-run-rovo-dev-cli-on-your-device/"><kbd><img src="https://www.google.com/s2/favicons?domain=atlassian.com&sz=64" alt="Rovo Dev logo" width="16" valign="middle" /> Rovo Dev</kbd></a> &nbsp;
  <kbd>+ any CLI agent</kbd>
</p>

[官方下载](https://orca.dev/download) · [官方 Releases](https://github.com/stablyai/orca/releases/latest) · [文档](https://orca.dev/docs) · [Discord](https://discord.gg/fzjDKHxv8Q) · [X](https://x.com/orca_build) · [隐私与遥测](https://orca.dev/docs/telemetry) · [贡献指南](.github/CONTRIBUTING.md)

<sub>上游多语言 README：<a href="docs/readme/README.zh-CN.md">中文</a> · <a href="docs/readme/README.ja.md">日本語</a> · <a href="docs/readme/README.ko.md">한국어</a> · <a href="docs/readme/README.es.md">Español</a> · <a href="docs/readme/README.fr.md">Français</a> · <a href="docs/readme/README.pt.md">Português</a> · <a href="docs/readme/README.tr.md">Türkçe</a> · <a href="docs/readme/README.ru.md">Русский</a></sub>

## Install

### Desktop — macOS, Windows, Linux

- **[Download from orca.dev](https://orca.dev/download)**
- Or grab a build directly: [macOS Apple Silicon](https://github.com/stablyai/orca/releases/latest/download/orca-macos-arm64.dmg) · [macOS Intel](https://github.com/stablyai/orca/releases/latest/download/orca-macos-x64.dmg) · [Windows (.exe)](https://github.com/stablyai/orca/releases/latest/download/orca-windows-setup.exe) · [Linux AppImage](https://github.com/stablyai/orca/releases/latest/download/orca-linux.AppImage) · [All builds](https://github.com/stablyai/orca/releases/latest)

_Or via a package manager:_

```bash
# macOS (Homebrew)
# Always use the full name; bare `orca` is an unrelated Plotly cask.
brew install --cask stablyai/orca/orca
# Upgrade an existing install
brew upgrade --cask stablyai/orca/orca
# Release candidates (conflicts with the stable cask; uninstall it first)
brew install --cask stablyai/orca/orca@rc

# Arch Linux (AUR) — or stably-orca-git to build from source
yay -S stably-orca-bin
```

### Mobile App — iOS, Android

Pair with your desktop app to monitor and steer your agents from your phone.

- **iOS:** [Download on the App Store](https://apps.apple.com/us/app/orca-ide/id6766130217)
- **Android:** [Google Play](https://play.google.com/store/apps/details?id=dev.orca.app) · [Download APK 0.0.82](https://github.com/stablyai/orca/releases/download/android-v0.0.82/app-release.apk) · [Install guide](https://orca.dev/docs/android-apk)

---

## Community &amp; Support

- **Discord:** Join the community on **[Discord](https://discord.gg/fzjDKHxv8Q)**.
- **Twitter / X:** Follow **[@orca_build](https://x.com/orca_build)** for updates and announcements.
- **WeChat:** [Join the Orca community on WeChat](https://orca.dev/wechat). If the group is full, check back in 24 hours.
- **Feedback &amp; Ideas:** We ship fast. Missing something? [Request a new feature](https://github.com/stablyai/orca/issues).
- **Privacy:** See the [privacy &amp; telemetry docs](https://orca.dev/docs/telemetry) for what anonymous usage data Orca collects and how to opt out.
- **Show Support:** [Star](https://github.com/stablyai/orca) this repo to follow along with our daily ships.

---

## Developing

Want to contribute or run locally? See our [CONTRIBUTING.md](.github/CONTRIBUTING.md) guide.

<a href="https://github.com/stablyai/orca/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=stablyai/orca&max=500&columns=30" alt="Orca contributors" />
</a>

<p align="center">
  <img src="docs/assets/star-history.png" alt="GitHub star history chart for stablyai/orca" width="880" />
</p>

## Signed Builds

Windows code signing sponsored/provided by [SignPath.io](https://signpath.io), certificate by [SignPath Foundation](https://signpath.org).

## License

本项目基于 [stablyai/orca](https://github.com/stablyai/orca)，感谢 Orca 团队和所有 [贡献者](https://github.com/stablyai/orca/graphs/contributors)。上游及本 Fork 均采用 [MIT License](LICENSE)。

上游 Windows 签名由 [SignPath.io](https://signpath.io) 和 [SignPath Foundation](https://signpath.org) 支持。
