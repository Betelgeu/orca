<h1 align="center">
  <a href="https://github.com/Betelgeu/orca"><img src="resources/build/icon.png" alt="Orca AGY Powertools" width="64" valign="middle" /></a> Orca · AGY Powertools
</h1>

<p align="center">
  <strong>Customized fork of <a href="https://github.com/stablyai/orca">stablyai/orca</a> on branch <code>Betelgeu/agy-powertools</code></strong><br />
  深度增强 Antigravity (AGY) 原生遥测、斜杠命令与会话分支、Cloud Code 限额降级、Antigravity/Cursor 用量统计、Fork 自更新与简体中文体验的 Orca 定制分支。
</p>

<p align="center">
  <a href="https://github.com/Betelgeu/orca/tree/Betelgeu/agy-powertools"><img src="https://img.shields.io/badge/fork-Betelgeu%2Forca-08C?style=flat&amp;logo=github" alt="Fork: Betelgeu/orca" /></a>
  <a href="https://github.com/Betelgeu/orca/tree/Betelgeu/agy-powertools"><img src="https://img.shields.io/badge/branch-Betelgeu%2Fagy--powertools-6366F1?style=flat" alt="Branch: Betelgeu/agy-powertools" /></a>
  <a href="https://github.com/stablyai/orca"><img src="https://img.shields.io/badge/upstream-stablyai%2Forca-1F2937?style=flat" alt="Upstream: stablyai/orca" /></a>
  <img src="https://img.shields.io/badge/license-MIT-08C?style=flat" alt="License: MIT" />
  <img src="https://img.shields.io/badge/macOS%20%7C%20Windows%20%7C%20Linux-4493F8?style=flat-square" alt="Supported platforms: macOS, Windows, and Linux" />
</p>

<p align="center">
  <a href="#fork-新增特性总览--whats-new-in-this-fork">特性总览</a> ·
  <a href="#agy-powertools-原生集成--native-agy-powertools">AGY Powertools</a> ·
  <a href="#agy-斜杠命令与会话分支--agy-slash-commands--fork">AGY 命令</a> ·
  <a href="#antigravity--cursor-限额与用量统计--quota--usage-analytics">限额与统计</a> ·
  <a href="#fork-仓库自更新--fork-repository-updates">Fork 自更新</a> ·
  <a href="#本地构建安装与并行使用--local-build--install">构建与安装</a> ·
  <a href="#已知说明与注意事项--known-notes--limitations">已知说明</a> ·
  <a href="#关于上游-orca--about-upstream-orca">上游 Orca</a>
</p>

---

## Fork 新增特性总览 / What's New in This Fork

本仓库 `Betelgeu/agy-powertools` 分支基于上游 [stablyai/orca](https://github.com/stablyai/orca) 构建，在完整保留 Orca 多智能体 IDE 能力（Bots、Native Chat/Terminal、Orchestration、Remote/SSH/VM、Mobile App、Parallel Worktrees、Design Mode 等）的基础上，新增并落地了以下核心能力：

| 模块 / Module                     | 核心能力 / Highlights                                                                                                          | 入口 / Entry Point                                                             | 默认状态 / Default                                    |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ | ----------------------------------------------------- |
| **AGY Powertools 遥测与界面**     | 输入框多色上下文分布环、吞吐量火花线、悬浮任务进度 HUD（3D 粒子球 + 20 点矩阵进度条）、每周配额周期分析与 53 周热力图          | Antigravity 对话输入框 & `设置 → AI 提供商账号 → Antigravity → AGY Powertools` | 核心遥测与 HUD **默认开启**；流光与 Beta **默认关闭** |
| **AGY 斜杠命令与会话分支**        | `/btw`、`/side`、`/fork` 及常用 AGY 工作流命令，支持 Worker 隔离的 SQLite 轨迹库与 `brain/` 目录克隆                           | Antigravity Native Chat 输入 `/`                                               | **默认开启**                                          |
| **统一限额栏 & Cloud Code 降级**  | 左下角统一展示 Antigravity `5h` / `Weekly` / 模型池限额；macOS 系统代理继承；地区受限时自动降级直连 `retrieveUserQuotaSummary` | 窗口左下角 Usage 状态栏                                                        | **默认开启**                                          |
| **Antigravity & Cursor 用量统计** | 在「设置 → 统计和使用情况」新增一等公民 **Antigravity** 与 **Cursor** 视图，并纳入 **总览（Overview）**                        | `设置 → 统计和使用情况`                                                        | 需在面板中启用对应 Provider 扫描                      |
| **Fork 仓库自更新源**             | 支持在官方源与 Fork 源（默认 `Betelgeu/orca`）间切换，支持 **Releases** 安装包匹配下载与 **Branch** 提交追踪                   | `设置 → 通用 → 更新`                                                           | 默认 `official`，可手动切换为 `fork`                  |
| **简体中文（`zh-CN`）完整本地化** | 全量覆盖 AGY Powertools、任务 HUD、统计分析、限额提示、斜杠命令描述与 Fork 更新设置                                            | `设置 → 通用 → 语言`                                                           | 随界面语言自动生效                                    |
| **本地 macOS Release 打包增强**   | `pnpm run build:mac` 自动构建并打包宿主架构 `orcad-template`，支持以 `Orca-AGY.app` 与官方 `Orca.app` 共存并共享数据目录       | `pnpm run build:mac`                                                           | 开箱即用                                              |

---

## AGY Powertools 原生集成 / Native AGY Powertools

AGY Powertools 直接读取 Antigravity 本地原生轨迹数据库（`~/.gemini/antigravity`、`~/.gemini/antigravity-cli` / `$ANTIGRAVITY_CLI_DATA_DIR`）与会话 `brain/` 产物，通过独立 SQLite Worker、Protobuf 解码器与 `window.api.agyPowertools` IPC 桥接向渲染层提供实时数据。

### 1. Composer 实时遥测（上下文多色分布 + 吞吐量火花线）

- **多色上下文窗口分布（Context Breakdown Popover）**：在 Antigravity 对话输入框工具栏旁展示分段环形用量指示器，点击可展开详细分布面板：
  - 按语义类别多色拆分：**系统提示词（System Prompt）**、**子智能体（Subagents）**、**技能（Skills）**、**规则（Rules）**、**系统工具（System Tools）**、**附件与文件（Attachments & Files）**、**对话消息（Chat Messages）**、**其他上下文（Other Context）** 与 **剩余空间（Free Space）**。
  - 展示已用/总上下文 Token、缓存命中率（Cache Reuse）与新增输入占比、上下文压缩次数（Compactions），以及数据来源（优先读取 AGY 原生数据库遥测，缺失时平滑回退到 Provider/估算用量）。
- **吞吐量火花线（Recent Throughput Sparkline）**：实时绘制近期轮次的生成速度（tokens/sec）迷你折线图与延迟统计。
- **限额展示统一收敛**：配额信息统一收敛在窗口左下角 Usage 状态栏，避免输入框区域重复渲染冗余配额环。

### 2. 输入框上方悬浮任务进度 HUD（Floating Task Progress HUD）

- **自动显隐与悬停展开**：当 Antigravity 正在执行推理、工具调用或子智能体任务时，输入框上方自动出现紧凑悬浮进度徽章；会话空闲时自动隐藏，不遮挡阅读区域。
- **实时任务面板**：悬停或点击悬浮徽章即可展开完整进度面板：
  - 实时阶段标签（`Thinking` / `Running tool` / `Streaming` / `Waiting` / `Error`）与当前步骤标题。
  - 轻量级 **3D 投影粒子球（3D Particle Sphere）**，随当前智能体运行阶段动态响应。
  - **20 点矩阵进度条（20-Dot Matrix Progress Bar）** 与可滚动步骤清单。
  - **子智能体状态汇总（Subagents Summary）**；在 Bot Activity / Chat Workers 视图中亦支持卡片模式与窄版固定（`botHudPinnedNarrow`）。

### 3. 设置子页面整合与分析仪表盘

AGY Powertools 已整合进 **设置 → AI 提供商账号 → Antigravity → AGY Powertools & Analytics**（`Settings → AI Provider Accounts → Antigravity → AGY Powertools & Analytics`），不再占用顶层设置侧栏：

- **多周期用量与费用分析（AGY Analytics Dashboard）**：
  - 时间范围支持：`Weekly Quota Cycle`（每周配额周期）、`24h`、`7d`、`30d`、`All Recorded History`。
  - 计价模式支持 `standard` / `promo`，币种支持 `USD`、`CNY`、`EUR`、`GBP`、`JPY`、`HKD`、`TWD`、`KRW`。
  - 包含 KPI 趋势卡片、**53 周活跃热力图**（可切换 Tokens / Requests 维度）、**模型用量分布环形图** 与 **模型健康度表**（`Healthy` / `Degraded` / `Limited` / `Idle`、延迟、24 时段活跃条、Token/费用与配额重置倒计时）。

### 4. 可选视觉动效与 Beta AI 功能（默认关闭）

所有实验性与装饰性能力均**默认关闭**，可在 AGY Powertools 设置子页按需单独开启：

- **工作态输入框边缘流光（Working Input Glow）**：Antigravity 运行时沿输入框边框呈现贴合式流动微光；可选配色方案 `gemini` / `aurora` / `accent` / `quota`，速度可在 `0.50x`–`2.00x` 间调节。
- **思考过程翻译（Thinking Process Translation · Beta）**：翻译推理面板内容，同时通过 Markdown 掩码机制保护代码块、文件路径与代码标识符不被破坏；支持 **双语对照（`bilingual`）** 或 **替换显示（`replace`）**，目标语言支持 `zh-CN`、`zh-TW`、`en`、`ja`、`ko`、`de`、`fr`。
- **输入框意图预测（Input Box Intent Prediction · Beta）**：在输入框内联预测下一步可能发送的追问（按 `Tab` 采纳，按 `Esc` 忽略）。

<details>
<summary><strong>AGY Powertools 配置项一览（<code>settings.agyPowertools</code>）</strong></summary>

| 配置键 / Key                  | 默认值 / Default | 说明 / Description                                                        |
| ----------------------------- | ---------------- | ------------------------------------------------------------------------- |
| `enabled`                     | `true`           | AGY Powertools 总开关                                                     |
| `composerContextBreakdown`    | `true`           | 输入框多色上下文窗口分布环与弹出面板                                      |
| `composerThroughputSparkline` | `true`           | 输入框近期吞吐量（tokens/sec）火花线与延迟统计                            |
| `botHudEnabled`               | `true`           | 输入框上方悬浮任务进度 HUD（空闲自动隐藏）                                |
| `botHudParticleSphere`        | `true`           | HUD 内 3D 投影粒子球动画                                                  |
| `botHudPinnedNarrow`          | `false`          | 卡片模式下固定窄版 HUD                                                    |
| `analyticsRange`              | `'weeklyQuota'`  | 分析时间范围（`'weeklyQuota' \| '24h' \| '7d' \| '30d' \| 'all'`）        |
| `pricingMode`                 | `'standard'`     | 费用估算档位（`'standard' \| 'promo'`）                                   |
| `currency`                    | `'USD'`          | 展示币种（`USD` / `CNY` / `EUR` / `GBP` / `JPY` / `HKD` / `TWD` / `KRW`） |
| `workingInputGlow`            | `false`          | 工作态输入框边缘流动微光                                                  |
| `workingInputGlowPalette`     | `'gemini'`       | 流光配色（`'gemini' \| 'aurora' \| 'accent' \| 'quota'`）                 |
| `workingInputGlowSpeed`       | `100`            | 流光旋转速度百分比（`25`–`200`，UI 预设 `50/75/100/150/200`）             |
| `betaThinkingTranslation`     | `false`          | 思考过程翻译（Beta）                                                      |
| `betaThinkingDisplayMode`     | `'bilingual'`    | 翻译展示模式（`'bilingual' \| 'replace'`）                                |
| `betaThinkingTargetLang`      | `'zh-CN'`        | 思考翻译与意图预测目标语言                                                |
| `betaInputIntentPrediction`   | `false`          | 输入框下一步意图预测（Beta）                                              |

</details>

---

## AGY 斜杠命令与会话分支 / AGY Slash Commands & Fork

在 Antigravity Native Chat 中输入 `/` 即可呼出完整的 AGY 斜杠命令补全，并新增基于独立 SQLite Worker 的原生会话分支能力：

| 命令 / Command                                                                              | 分类 / Category  | 说明与实际行为 / Description                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/btw`、`/side`                                                                             | 会话旁路提问     | 在当前对话旁新建一个带完整上下文的分支会话（Side Chat），用于随时插入旁路问题而不污染主线对话                                                                                                                                    |
| `/fork`                                                                                     | 原生会话分支     | 从最新回复分叉出独立对话；底层由 `forkAntigravityConversationStore` 复制轨迹 `.db`（含 `-wal`/`-shm`）及关联 `brain/<sessionId>` 目录，并在独立 SQLite Worker 中重写新的 Session / Trajectory UUID，使新会话保留上下文并独立演进 |
| `/compact`、`/clear`、`/new`                                                                | 上下文与会话管理 | 压缩当前上下文、清空上下文或开启新对话                                                                                                                                                                                           |
| `/status`、`/model`、`/plan`、`/help`                                                       | 状态与模式控制   | 查看会话配置与用量、切换模型、切换到 Plan 模式、显示可用命令                                                                                                                                                                     |
| `/goal`、`/schedule`、`/grill-me`、`/boost`、`/learn`、`/teamwork`、`/browser`、`/artifact` | AGY 工作流命令   | 直通透传给 Antigravity 智能体的文本驱动工作流命令，覆盖长程目标、定时任务、方案拷问、深度规划、经验沉淀、多智能体协作、浏览器操作与 Artifact 管理                                                                                |

---

## Antigravity / Cursor 限额与用量统计 / Quota & Usage Analytics

### 1. 左下角统一限额状态栏 & 弹出面板

- 在 Orca 窗口左下角 Usage 状态栏及弹出面板中，统一展示 Antigravity 的 **`5h limit`（5 小时窗口）**、**`Weekly limit`（周配额窗口）** 以及各模型池配额，并自动去重避免单池与汇总窗口重复显示。
- **macOS 系统代理自动继承**：当环境未显式配置代理变量时，Orca 会通过 `scutil --proxy` 自动解析 macOS 系统代理（HTTP / HTTPS / SOCKS 及 `ExceptionsList` 转 Go 兼容 `NO_PROXY` CIDR/域名后缀规则）并注入到 `agy` CLI 执行环境。

### 2. Cloud Code 直接用量接口降级链路（Direct Quota Fallback）

当部分地区或网络出口下执行 `agy /usage` 返回地区资格错误（如 `eligibility check failed` / `not currently available in your location`）时，Orca 会自动触发直连 Cloud Code 配额降级链路：

1. **无弹窗凭据解析（Prompt-Free Credential Resolution）**：优先从 Orca 内置的 Antigravity Account Vault（或静默原生凭据后端）读取 OAuth 凭据，**绝不触发 macOS Keychain 密码授权弹窗**。
2. **过期令牌隔离刷新**：当访问令牌临近过期或返回 `401` 时，使用隔离的 CLI 进程安全刷新令牌（带 60 秒冷却保护）并回写 Vault。
3. **直连 Cloud Code 配额 API**（自动走 Orca 已配置代理或环境代理）：
   - `POST https://daily-cloudcode-pa.googleapis.com/v1internal:loadCodeAssist`（解析所属 Cloud Code Project）
   - `POST https://daily-cloudcode-pa.googleapis.com/v1internal:retrieveUserQuotaSummary`（获取实时配额摘要并映射回状态栏）

> **首次配置提示**：如果 macOS 上遇到地区限制且状态栏提示 `Save account to read quota`（需保存账号以读取配额），请打开 **设置 → AI 提供商账号 → Antigravity** 并点击一次 **刷新 / 保存账号（Refresh / Save Account）**，将凭据存入 Orca Vault 后即可自动静默读取配额。

### 3. 设置 → 统计和使用情况（Antigravity & Cursor 一等公民统计）

在 **设置 → 统计和使用情况（Stats & Usage）** 中，**Antigravity** 与 **Cursor** 已作为一等公民与 Claude、Codex、OpenCode、Muse、Grok 并列，并同步汇总至 **总览（Overview）** 页面的每日活跃热图、Token 构成条与各 Provider 排行：

- **Antigravity 用量扫描器**（独立后台扫描 Worker，支持增量与 WAL 变化感知）：
  - 自动扫描 `~/.gemini/antigravity` 与 `~/.gemini/antigravity-cli`（支持 `GEMINI_HOME` / `ANTIGRAVITY_CLI_DATA_DIR` 环境变量）下的对话轨迹数据库，并按工作区路径归因。
- **Cursor 用量扫描器**（独立后台扫描 Worker，按优先级多源合并）：
  - 自动发现并解析三类本地数据源：
    1. Cursor 桌面端状态数据库（`state.vscdb`）
    2. Cursor CLI ACP 会话库（`~/.cursor/acp-sessions/*/store.db`）
    3. Cursor 项目对话转录文件（`~/.cursor/projects/*/agent-transcripts/*/*.jsonl`）
  - 支持 `CURSOR_CONFIG_DIR` 自定义配置目录，并支持本地路径与 `vscode-remote://ssh-remote+...` 远程工作区归因。

---

## Fork 仓库自更新 / Fork Repository Updates

在 **设置 → 通用 → 更新（Settings → General → Updates）** 中新增了 **Fork 仓库更新源（Fork Repository Update Source）**，可在不脱离上游更新框架的前提下追踪本 Fork 或任意 GitHub Fork 仓库：

- **更新源切换**：支持在 **Official（`stablyai/orca` 官方自动更新）** 与 **Fork Repository** 间切换（Fork 仓库默认指向 `Betelgeu/orca`，默认分支为 `Betelgeu/agy-powertools`）。
- **双追踪渠道**：
  - **Releases 渠道**：检查目标 Fork 仓库的 GitHub Releases（支持勾选是否包含 Prerelease），按当前操作系统与 CPU 架构自动匹配对应安装包资源，支持一键下载并打开。
  - **Branch 渠道**：将本地构建提交（`ORCA_BUILD_COMMIT` / `git rev-parse HEAD`）与目标分支最新提交对比，展示最新 Commit 信息并提供 GitHub Compare 对比链接。
- **GitHub API 认证**：自动复用 `GITHUB_TOKEN`、`GH_TOKEN` 或本地 `gh auth token`，避免未认证 API 限流。

---

## 简体中文（`zh-CN`）本地化 / Simplified Chinese Localization

本分支在 [src/renderer/src/i18n/locales/zh.json](src/renderer/src/i18n/locales/zh.json) 中为全部新增能力补齐了完整的简体中文翻译，包括：

- AGY Powertools 设置子页、多周期分析仪表盘、53 周热力图、模型健康度表与分布图；
- 输入框上下文多色分布面板（所有语义分类标签）、吞吐量火花线与悬浮任务进度 HUD；
- Antigravity `/btw`、`/side`、`/fork` 及工作流斜杠命令描述；
- Antigravity 与 Cursor 统计分析面板及总览页文案；
- Cloud Code 限额降级状态与错误排查指引；
- Fork 仓库自更新设置与检查结果卡片。

---

## 本地构建、安装与并行使用 / Local Build & Install

### 环境要求 / Prerequisites

- Node.js、pnpm（与仓库锁文件一致）
- 若需使用 Antigravity 相关能力，需本机已安装并登录 `agy` CLI（`antigravity`）；详见 [CONTRIBUTING.md](.github/CONTRIBUTING.md)。

### 开发模式运行 / Run in Development

```bash
git clone -b Betelgeu/agy-powertools https://github.com/Betelgeu/orca.git
cd orca
pnpm install
pnpm dev
```

### 本地 macOS Release 构建（含宿主架构 `orcad-template`）

```bash
pnpm run build:mac
```

本分支对 [config/scripts/desktop-distribution/macos/build-mac-local.mjs](config/scripts/desktop-distribution/macos/build-mac-local.mjs) 与 `orcad-template` 打包流程做了专门优化：

- **自动内置宿主架构 `orcad-template`**：本地执行 `pnpm run build:mac` 时会自动为当前宿主架构（`darwin-arm64` 或 `darwin-x64`）构建并打入 `orcad-template`（含压缩、Browser 引用与校验），无需全平台交叉构建即可拥有完整的本地 daemon / 远端模板能力。若需跳过，可设置 `ORCA_SKIP_LOCAL_ORCAD_TEMPLATE=1`。
- **本地构建身份标识**：默认打包宿主架构的 `dmg` 与 `zip` 产物，并自动写入带时间戳与短 Commit SHA 的本地版本号（如 `1.4.214-local.<timestamp>.<sha>`）以及 `ORCA_BUILD_COMMIT`，便于 Fork 自更新的 Branch 追踪准确识别当前版本。
- **构建产物位置**：
  - Apple Silicon (`arm64`): `dist/mac-arm64/Orca.app`、`dist/orca-macos-arm64.dmg`、`dist/orca-macos-arm64.zip`
  - Intel (`x64`): `dist/mac/Orca.app`、`dist/orca-macos-x64.dmg`、`dist/orca-macos-x64.zip`

### 以 `Orca-AGY.app` 与官方 Orca 并行安装（共用历史数据）

因为本 Fork 保留了与官方一致的 `productName`（`Orca`）和 `appId`（`com.stablyai.orca`），你可以将本地构建产物重命名为 `Orca-AGY.app` 安装到 `/Applications/`，与官方 `/Applications/Orca.app` 并存且无缝共用全部工作区、设置、账号与历史记录：

```bash
# Apple Silicon 示例（Intel 机器路径为 dist/mac/Orca.app）
rm -rf /Applications/Orca-AGY.app
cp -R dist/mac-arm64/Orca.app /Applications/Orca-AGY.app
open /Applications/Orca-AGY.app
```

- **数据共用目录**：`~/Library/Application Support/Orca`（工作区列表、本地设置、账号 Vault、会话记录等与官方 Orca 互通）。
- **重要提醒**：请**不要同时启动**官方 `Orca.app` 与 `Orca-AGY.app`，以免共享用户数据目录与后台 daemon 产生锁竞争或状态冲突；切换版本前请先完全退出另一个实例。

### 其他平台本地构建 / Windows & Linux Builds

```bash
# Windows
pnpm run build:win

# Linux
pnpm run build:linux
```

---

## 已知说明与注意事项 / Known Notes & Limitations

1. **Cloud Code 直连配额降级的 Vault 凭据要求**：在 macOS 上为了避免后台轮询频繁弹出 Keychain 授权框，直连 Cloud Code 降级不会触发交互式 Keychain 读取。若遇到地区受限且尚未保存账号，请前往 **设置 → AI 提供商账号 → Antigravity** 执行一次 **刷新 / 保存账号**。
2. **网络出口地区要求**：若系统或代理出口 IP 所在地区不被 `daily-cloudcode-pa.googleapis.com` 支持，即使触发降级仍会返回地区不可用提示，需将 `googleapis.com` 流量路由至支持地区或检查 Google 账号地区。
3. **本地 macOS 构建签名与模板范围**：`pnpm run build:mac` 面向本地/自用打包，默认仅打包当前宿主架构（`darwin-arm64` 或 `darwin-x64`）的 `orcad-template`，且未配置苹果开发者签名/公证环境变量时为未签名或 ad-hoc 签名构建（完整正式发布签名流程请使用 `pnpm run build:mac:release`）。
4. **并行安装互斥运行**：`/Applications/Orca-AGY.app` 与官方 `/Applications/Orca.app` 共用 `~/Library/Application Support/Orca`，请避免双开。
5. **Beta 与流光开关默认值**：`Working Input Glow`、`Thinking Process Translation (Beta)` 和 `Input Box Intent Prediction (Beta)` 默认关闭，可按需在 AGY Powertools 设置子页手动开启。

---

## 关于上游 Orca / About Upstream Orca

本项目是开源多智能体 IDE **[stablyai/orca](https://github.com/stablyai/orca)** 的定制 Fork，衷心感谢上游 Orca 团队及所有社区贡献者。

<p align="center">
  <a href="https://github.com/stablyai/orca"><img src="https://img.shields.io/github/stars/stablyai/orca?style=flat&amp;label=upstream%20%E2%98%85&amp;color=08C" alt="Upstream GitHub stars" /></a>
  <a href="https://github.com/stablyai/orca/releases"><img src="docs/assets/readme-downloads.svg" alt="Upstream total downloads across all releases" /></a>
  <a href="https://discord.gg/fzjDKHxv8Q"><img src="https://img.shields.io/badge/Discord-5865F2?logo=discord&amp;logoColor=white" alt="Join the Orca Discord" /></a>
  <a href="https://x.com/orca_build"><img src="https://img.shields.io/badge/X-000000?logo=x&amp;logoColor=white" alt="Follow Orca on X" /></a>
</p>

<p align="center">
  <sub>上游官方多语言 README：<a href="docs/readme/README.zh-CN.md">中文</a> · <a href="docs/readme/README.ja.md">日本語</a> · <a href="docs/readme/README.ko.md">한국어</a> · <a href="docs/readme/README.es.md">Español</a> · <a href="docs/readme/README.fr.md">Français</a> · <a href="docs/readme/README.pt.md">Português</a> · <a href="docs/readme/README.tr.md">Türkçe</a> · <a href="docs/readme/README.ru.md">Русский</a></sub>
</p>

<p align="center">
  <img src="docs/assets/readme-hero.jpg" alt="Orca desktop app with a coordinator agent running worker agents in parallel workspaces, and the Orca mobile app in the corner" width="900" />
</p>

### 上游核心能力 / Upstream Orca Capabilities

- **[Orca Bots](https://orca.dev/bots)**：在 Slack、Linear、GitHub 中触发自动化机器人并产出可审查 PR，支持定时任务与 Markdown 记忆文件（`SOUL.md` / `MEMORY.md`）。
- **[Chat or Terminal](https://orca.dev/docs/agents/native-chat)**：任意 CLI Agent 均可在 Native Chat UI 与原始终端之间无缝切换而不丢失上下文。
- **[Orchestrate Agents](https://orca.dev/docs/cli/orchestration)**：主协调智能体自动拆分任务、在隔离 Worktree 中拉起 Worker 智能体并汇总结果。
- **[Run Anywhere](https://orca.dev/docs/ways-to-run)** & **[Mobile App](https://orca.dev/docs/mobile)**：支持 Remote Orca Server、SSH 宿主机、按 Worktree 隔离的云端环境，以及 [iOS](https://apps.apple.com/us/app/orca-ide/id6766130217) / [Android](https://play.google.com/store/apps/details?id=dev.orca.app) 移动端伴侣应用。
- **[Review AI Output](https://orca.dev/docs/review/annotate-ai-diff)** & **[Git Integration](https://orca.dev/docs/review/commit-push)**：逐行 Diff 批注反馈、自动起草 Commit/PR、GitHub & Linear 原生任务列表。
- **[Parallel Worktrees](https://orca.dev/docs/model/worktrees)**、**[Design Mode](https://orca.dev/docs/browser/design-mode)**、**[Orca CLI](https://orca.dev/docs/cli/overview)**、**[Plugins](https://orca.dev/plugins)**、**[Split Anything](https://orca.dev/docs/model/tabs-panes-splits)**、**[Automations](https://orca.dev/docs/cli/automations)** 与 **[Computer Use](https://orca.dev/docs/cli/computer-use)**。

### 支持的 CLI 智能体 / Supported Agents

兼容任何可在终端运行的 CLI 智能体，内置一等支持包括：

<p>
  <a href="https://antigravity.google/docs/getting-started?tab=cli"><kbd><img src="https://www.google.com/s2/favicons?domain=antigravity.google&amp;sz=64" alt="Antigravity logo" width="16" valign="middle" /> Antigravity</kbd></a> &nbsp;
  <a href="https://docs.anthropic.com/claude/docs/claude-code"><kbd><img src="docs/assets/claude-logo.svg" alt="Claude Code logo" width="16" valign="middle" /> Claude Code</kbd></a> &nbsp;
  <a href="https://github.com/openai/codex"><kbd><img src="https://www.google.com/s2/favicons?domain=openai.com&amp;sz=64" alt="Codex logo" width="16" valign="middle" /> Codex</kbd></a> &nbsp;
  <a href="https://cursor.com/cli"><kbd><img src="https://www.google.com/s2/favicons?domain=cursor.com&amp;sz=64" alt="Cursor logo" width="16" valign="middle" /> Cursor</kbd></a> &nbsp;
  <a href="https://x.ai/cli"><kbd><img src="https://www.google.com/s2/favicons?domain=x.ai&amp;sz=64" alt="Grok logo" width="16" valign="middle" /> Grok</kbd></a> &nbsp;
  <a href="https://docs.github.com/en/copilot/how-tos/set-up/install-copilot-cli"><kbd><img src="https://www.google.com/s2/favicons?domain=github.com&amp;sz=64" alt="GitHub Copilot logo" width="16" valign="middle" /> GitHub Copilot</kbd></a> &nbsp;
  <a href="https://dev.meta.ai/docs/muse-code"><kbd><img src="src/shared/agent-icons/muse.png" alt="Muse logo" width="16" valign="middle" /> Muse</kbd></a> &nbsp;
  <a href="https://deepseek-harness.github.io/deepseek-harness/"><kbd><img src="src/shared/agent-icons/dsh.png" alt="DeepSeek Harness logo" width="16" valign="middle" /> DeepSeek Harness</kbd></a> &nbsp;
  <a href="https://zcode.z.ai/en/docs"><kbd><img src="src/shared/agent-icons/zcode.png" alt="ZCode logo" width="16" valign="middle" /> ZCode</kbd></a> &nbsp;
  <a href="https://opencode.ai/docs/cli/"><kbd><img src="https://www.google.com/s2/favicons?domain=opencode.ai&amp;sz=64" alt="OpenCode logo" width="16" valign="middle" /> OpenCode</kbd></a> &nbsp;
  <a href="https://mimo.xiaomi.com/coder"><kbd><img src="https://www.google.com/s2/favicons?domain=mimo.xiaomi.com&amp;sz=64" alt="MiMo Code logo" width="16" valign="middle" /> MiMo Code</kbd></a> &nbsp;
  <a href="https://ampcode.com/manual#install"><kbd><img src="https://www.google.com/s2/favicons?domain=ampcode.com&amp;sz=64" alt="Amp logo" width="16" valign="middle" /> Amp</kbd></a> &nbsp;
  <a href="https://openclaude.gitlawb.com/"><kbd><img src="resources/openclaude-logo.png" alt="OpenClaude logo" width="16" valign="middle" /> OpenClaude</kbd></a> &nbsp;
  <a href="https://pi.dev"><kbd><img src="https://pi.dev/favicon.svg" alt="Pi logo" width="16" valign="middle" /> Pi</kbd></a> &nbsp;
  <a href="https://omp.sh"><kbd><img src="https://omp.sh/favicon.svg" alt="oh-my-pi logo" width="16" valign="middle" /> oh-my-pi</kbd></a> &nbsp;
  <a href="https://docs.factory.ai/cli/getting-started/quickstart"><kbd><img src="docs/assets/droid-logo.svg" alt="Droid logo" width="16" valign="middle" /> Droid</kbd></a> &nbsp;
  <a href="https://freebuff.com"><kbd><img src="src/shared/agent-icons/freebuff.png" alt="Freebuff logo" width="16" valign="middle" /> Freebuff</kbd></a> &nbsp;
  <kbd>+ any CLI agent</kbd>
</p>

### 上游官方安装与社区链接 / Official Orca Links

- **官方下载**：[orca.dev/download](https://orca.dev/download) · [GitHub Releases](https://github.com/stablyai/orca/releases/latest) · Homebrew `brew install --cask stablyai/orca/orca`
- **官方社区**：[Discord](https://discord.gg/fzjDKHxv8Q) · [X (@orca_build)](https://x.com/orca_build) · [隐私与遥测说明](https://orca.dev/docs/telemetry) · [贡献指南](.github/CONTRIBUTING.md)
- **Signed Builds**：Upstream Windows code signing sponsored/provided by [SignPath.io](https://signpath.io), certificate by [SignPath Foundation](https://signpath.org).

## License

Orca and this fork are free and open source under the [MIT License](LICENSE).
