<div align="center">
  <img src="./icon.svg" width="56" height="56" alt="dsh-tokenhub-usage icon" />
  <h1>dsh-tokenhub-usage</h1>
  <p><b>腾讯云 TokenHub 的套餐用量与模型积分价，直接长在 DSH 的输入框和模型菜单里</b></p>
  <p>Plan usage and per-model credit prices for Tencent Cloud TokenHub, inside DeepSeek Harness</p>

  <p>
    <a href="https://www.npmjs.com/package/dsh-tokenhub-usage"><img alt="npm version" src="https://img.shields.io/npm/v/dsh-tokenhub-usage" /></a>
    <a href="https://www.npmjs.com/package/dsh-tokenhub-usage"><img alt="npm downloads" src="https://img.shields.io/npm/dm/dsh-tokenhub-usage" /></a>
    <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-yellow.svg" /></a>
    <a href="https://github.com/Leeero/dsh-tokenhub-usage/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/Leeero/dsh-tokenhub-usage" /></a>
    <img alt="DSH 0.3.0-rc.2+" src="https://img.shields.io/badge/DSH-0.3.0--rc.2%2B-4d6bfe" />
    <img alt="Platform: web" src="https://img.shields.io/badge/platform-web-6b7280" />
  </p>

  <p>
    <a href="#功能">功能</a> ·
    <a href="#安装">安装</a> ·
    <a href="#上架插件市场">上架市场</a> ·
    <a href="#配置">配置</a> ·
    <a href="#工作原理">工作原理</a> ·
    <a href="#价目规则">价目规则</a> ·
    <a href="#已知边界">已知边界</a> ·
    <a href="#开发与验证">开发</a> ·
    <a href="#english">English</a>
  </p>
</div>

---

腾讯云 TokenHub 的 Token Plan 是**积分制**：不同模型每百万 tokens 的积分价不同，同一个模型还分输入 / 输出 / 缓存命中，DeepSeek 系列分峰谷时段，多数模型有刊例价和限时优惠两套价，统一计价的模型还按套餐档位（Lite / Standard / Pro / Max）取价。

而这条链路上两个数据源都是缺的：

- 聊天走的托管网关（`…/plan/v3`）**没有**用量接口
- 腾讯云 API **没有**价目接口，价目只存在于 HTML 文档

这个插件把两头都补齐了：Host 半用 CAM 密钥签名调 `DescribeTokenPlanPersonalPackage` 拿套餐额度，并内置一份官方价目快照 + 规则引擎；Client 半把「还剩多少积分」和「这个模型多贵」放到你实际做决定的位置——输入框下方和模型选择器里。

## 功能

**1. 套餐用量横条（输入框下方）**

```
TokenHub  已用 62%  [████░░]  剩 122万 积分            ↻  ⌄
```

点开是浮层：状态、周期、本周期到期、到期时间、输入 / 输出 / 缓存命中 token、**当前单价**、**折合金额**、**本会话已用积分**、区域；页脚是更新时间和手动刷新。默认 60 秒自动刷新，失败时保留上一次的读数并标注为旧数据。

**2. 模型选择器里的单价**

模型名后面直接跟着它的积分价，输入框触发键、菜单当前值、菜单里每一行三处都生效：

- `Hy4  入60 出180`：分 token 类型计价的模型，`入` = 输入、`出` = 输出
- `Auto  统一11`：按档位统一计价的模型（Auto、DeepSeek 原厂直供、GLM-5.2、Hy3）
- 显示的是**当前实际抵扣价**：限时优惠生效就是优惠价，走进高峰时段就是高峰价；每分钟重读一次，换模型 / 换套餐 / 跨整点都跟着变

价格是**纯样式**实现：`conversation.input.model.label` 是 selector 自带的替换槽，占它就得重画模型名和目录 badge、丢掉省略号和焦点语义。所以这里不替换组件，而是按 selector 文档化的 `data-provider-id` / `data-model-id` 注入 `::after` 规则（每个模型一条），模型名、省略号、焦点、搜索、点击全部仍由 selector 自己负责。

**3. 模型菜单里的价目表**

菜单底部多一行 `TokenHub 价格`，点开是价目表：

- 只列**当前路由实际可选**的模型（读 `llm.listModels`），不是把文档里所有模型铺满
- 只有一条滚动条（交给宿主 `.groups` 那个唯一的滚动容器），表头吸顶、页脚吸底
- 每行单行：模型名 + 右对齐同列单价 `入8.8 出35.2`
- 悬停任意一行：`缓存` 单价、**刊例价**（优惠价时的原价）、折合金额、该模型特殊规则（如 `minimax-m3` 输入超 512k 整档计价）

## 截图

![模型菜单里的积分价目表](docs/screenshots/price-pane.png)

![套餐用量浮层](docs/screenshots/plan-panel.png)

## 安装

这是一个 DSH **bundle**（Host 半 + Client 半 + 一条 `cordis.patch.yml` 行），装进某个 profile 后对该 profile 的所有会话生效。

**方式 A：Plugins 页添加本地目录（推荐）**

1. 拿到目录：`git clone https://github.com/Leeero/dsh-tokenhub-usage.git`
2. DSH 打开 **Plugins → Add plugin**，指向刚克隆的目录
3. 在弹出的行里确认 `dsh-tokenhub-usage` 已启用，然后**重启 DSH**

**方式 B：命令行装进 profile**

```sh
# 从 npm 装（推荐）
dsh plugin --profile <profile 名> add dsh-tokenhub-usage

# 从 GitHub 装（跟主干最新提交，不需要 npm）
dsh plugin --profile <profile 名> add github:Leeero/dsh-tokenhub-usage
```

拆开看这两行：

| 片段 | 含义 |
| --- | --- |
| `dsh plugin` | DSH 的插件命令，本身不做安装，**把后面的参数原样转给 pnpm**，在 profile 目录里执行 |
| `--profile <profile 名>` | 装到哪个 profile。取值就是 `~/.dsh/profiles/` 下的目录名（例如 `desktop`、`web`），`<...>` 是占位符，要换成真实名字 |
| `add <spec>` | pnpm 的 `add`：下载包装进该 profile 的 `node_modules`，并记进它的 `package.json` 依赖 |
| `dsh-tokenhub-usage` | npm 包名，pnpm 从 registry 解析版本 |
| `github:owner/repo` | pnpm 的 Git 协议：直接装仓库默认分支，不经过 npm；依赖会记成 `github:Leeero/dsh-tokenhub-usage` |

两种装法的差别只在「以后怎么更新」：npm 装法是换版本号（`add dsh-tokenhub-usage@1.3.1`），Git 装法是把新提交拉下来；DSH 插件页的「更新」对 Git 依赖按提交比较。

> `add` 只负责**装**，不会自动把 bundle 选进 profile 的 `dsh.profile.bundles`。所以装完还要在 **Plugins** 页把 `dsh-tokenhub-usage` 这一行打开（或确认它是启用状态），然后重启 DSH。

> `dsh plugin add` 不会装「发布不满 24 小时」的版本（pnpm 会静默落到 24h 前的最新版）；想马上试刚发的版本，写明确版本号，例如 `dsh-tokenhub-usage@1.3.0`。

> **重启是必须的**：Client 半的 bundle 在 DSH 启动时构建，只改文件不会自动重载（除非你同时跑着 `pnpm run dev:web` 那套开发 watcher）。

## 上架插件市场

插件市场来自精选列表 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)：数据是 `data/plugins/*.yml`（一个插件一个文件），同一份数据生成 format-1 索引 `https://cdn.jsdelivr.net/npm/dsh-plugin-catalog/index.json`，DSH 内置的 **Discover** 与 [dsh-market](https://github.com/dsh-market/dsh-market) 都读它。

收录提交要的就是**一个文件**：把 [`docs/market/Leeero__dsh-tokenhub-usage.yml`](docs/market/Leeero__dsh-tokenhub-usage.yml) 复制到那个仓库的 `data/plugins/` 下提 PR（不要手工改它的 README——README 由脚本从 YAML 生成）。

该列表的硬门槛，本仓库的现状：

- `package.json` 声明 `dsh.bundle` manifest —— ✅
- 仓库创建满 1 天、含可用代码 —— ✅（当天提交会被 gate 挡一次，稍后自动重跑）
- 仓库带 `dsh-plugin` topic —— ✅
- 位图 icon（SVG 不收）—— ✅ `assets/icon-180.png`
- 市场截图 `screenshots.json` —— ✅ 指向 `docs/screenshots/` 里的两张
- 描述必须与代码一致（评审会对着源码核）—— 见上方功能表

> 已发布到 npm：[`dsh-tokenhub-usage`](https://www.npmjs.com/package/dsh-tokenhub-usage)。列表的 npm 映射由 registry 按 `repository` 字段自动关联，条目里不需要写 `npm:`。

## 配置

密钥只存 DSH 凭据库，不写进配置、不进日志、不随仓库分发。

1. 在 [腾讯云 CAM](https://console.cloud.tencent.com/cam/capi) 建一个密钥，授予 `QcloudTokenHubReadOnlyAccess`（只读，够用）
2. 点输入框下方的横条展开浮层，把 SecretId / SecretKey 填进去，点 `保存`（保存后立即生效，不用重启）
3. 也可以不用界面：设环境变量 `TENCENTCLOUD_SECRET_ID` / `TENCENTCLOUD_SECRET_KEY`（临时密钥另配 `TENCENTCLOUD_SESSION_TOKEN`）

配置项（profile 补丁里那一行的 `config`）：

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `productType` | `personal` | 套餐类型：`personal` 或 `personal-hunyuan` |
| `refreshSeconds` | `60` | 缓存与轮询间隔（15–3600 秒） |
| `region` | 空（自动） | 该接口**必须**带 `X-TC-Region`，且只支持 `ap-guangzhou`（中国站）/ `ap-singapore`（国际站）。留空时按这两个顺序探测并记住可用的那个 |
| `secretIdRef` | `TENCENTCLOUD_SECRET_ID` | SecretId 的凭据名 |
| `secretKeyRef` | `TENCENTCLOUD_SECRET_KEY` | SecretKey 的凭据名 |
| `tokenRef` | `TENCENTCLOUD_SESSION_TOKEN` | 可选临时密钥 token 的凭据名 |
| `providerId` | `tencent-tokenhub` | 走 TokenHub 的 DSH 路由名；决定单价标在哪个 provider 的模型名后、价目表列哪些模型 |
| `priceMode` | `auto` | `auto` = 有优惠行就用优惠价；`list` = 强制刊例价；`promo` = 强制优惠价 |
| `planTier` | 空（自动反推） | `lite` / `standard` / `pro` / `max`；只影响按档位统一计价的模型 |
| `priceOverrides` | 空 | 按 model id 覆盖单价：`{ hy4: { input: 60, output: 180 } }`，字段仅接受非负数字 |
| `sessionCost` | `true` | 是否按会话日志折算「本会话已用积分」（`false` 时不读会话日志） |
| `inputIncludesCache` | `false` | 若某提供方把缓存命中算进 `inputTokens`，置 `true` 以免重复计价 |

## 工作原理

**Host 半**（`index.js` + `prices.js`）注册四条同源、需认证的路由：

| 路由 | 作用 |
| --- | --- |
| `GET /plugin-tokenhub-usage` | 套餐用量：签名调用 `DescribeTokenPlanPersonalPackage`（`2026-03-22`，TC3-HMAC-SHA256），带缓存与区域探测 |
| `GET /plugin-tokenhub-usage/prices` | 价目表：档位 + 当前时段 + 每个模型的生效单价 + 当前路由可选的模型 id |
| `GET /plugin-tokenhub-usage/session?id=…` | 该会话的积分消耗：fold 会话日志里每次 `assistant/message` 的 usage，按**该次请求所在时段**的单价折算，按模型分组 |
| `POST /plugin-tokenhub-usage/secrets` | 保存 CAM 密钥到 DSH 凭据库（拒绝跨站请求） |

**Client 半**（`client.js`）占三个槽：

| 槽 | 作用 |
| --- | --- |
| `conversation.composer.dock` | 用量横条 + 详情浮层 |
| `conversation.input.model.options` | 模型菜单里的 `TokenHub 价格` 行 |
| `conversation.input.model.pane` | 价目表面板（key `tokenhub-price`） |

模型名后的单价不是槽，是 `<style id="thu-model-price-badges">` 里按模型生成的 `::after` 规则。价目只在 Client 侧每分钟重读一次 `/prices`，不额外消耗腾讯云配额。

## 价目规则

价目来自官方文档 [Token Plan 个人版积分用量抵扣规则](https://cloud.tencent.com/document/product/1823/133811)，快照日期见 `prices.js` 的 `PRICES_UPDATED`（当前 **2026-12-15**）。腾讯云没有价目 API，所以这是**快照数据**，不是实时抓取。

| 规则 | 处理方式 |
| --- | --- |
| 分 token 类型差异计价（2026-08-31 及以后上架） | `input / output / cacheRead / cacheWrite`（5m、1h）分别计价，与档位无关 |
| 按档位统一计价（2026-08-31 前上架：Auto、DeepSeek 原厂直供、GLM-5.2、Hy3） | `lite / standard / pro / max` 各一列，所有 token 同一单价 |
| 峰谷时段 | 周一至周五 09:00–12:00、14:00–18:00（北京时间）为高峰，其余与周末为空闲；只影响文档里标了峰谷的 DeepSeek 模型，高峰价是空闲价的 2 倍 |
| 限时优惠 | 文档里有优惠行的模型默认按优惠价显示（`priceMode: auto`），`list` 可切回刊例价 |
| 阶梯 | `minimax-m3` 输入超过 512k tokens 时整次请求按高档价计 |
| 套餐档位 | 由 `DescribeTokenPlanPersonalPackage` 返回的 `TotalCredits` 反推（通用 780 / 1980 / 5980 / 11980，Hy 560 / 1560 / 4760 / 9360），换套餐不用改配置 |
| 积分 ⇄ 金额 | 官方价目每行都同时标积分和元，全表都是 **20 积分 = 1 元**；插件用这个比例给出「折合金额」 |

**价目更新**：腾讯云调价、上新模型或结束优惠后，改 `prices.js` 里的条目（`PRICES_UPDATED` 一起改），或用 `priceOverrides` 临时覆盖。文档里个别空单元格（DeepSeek-V4-Pro 原厂直供、GLM-5.2 的档位列）按同表上一行补齐并标了 `inferred: true`。

## 已知边界

- **价目是快照**，不是实时价；未收录的模型不显示单价，但用量照常统计
- **`/model` 命令弹窗**里的模型行走命令弹窗自己的渲染 API，不带单价；只有组合框旁的模型选择器三处显示
- **「本会话已用积分」是估算**：按会话日志的 usage × 当次时段单价折算，不含平台侧中断重试的计费差异，也不含套餐外按量计费
- 面板按 `refreshSeconds` 轮询（实际间隔比缓存多 3 秒），两次刷新之间数字不会自己跳；可用 `刷新` 手动触发
- 接口返回的 `PackageStatus` 是大写（`ACTIVE`）、时间戳是东八区 `YYYY-MM-DD HH:mm:ss` 而非 ISO 8601，Host 侧已归一化
- 团队版 / 混元版套餐需改 `productType`；价目表是按**个人版**文档建的

## 开发与验证

```
index.js     Host 半：签名、缓存、四条路由、会话日志 fold
prices.js    价目快照 + 规则引擎（纯数据 + 纯函数，可单独 node 跑）
client.js    Client 半：横条、浮层、模型菜单行、价目表、单价样式表
```

`prices.js` 不依赖 DSH 运行时，可以直接验证规则：

```sh
node --input-type=module -e "
import { resolvePrice, creditsFor, inferPlan } from './prices.js'
console.log(resolvePrice('hy4', { at: Date.parse('2026-12-21T10:00:00+08:00') }))
console.log(creditsFor(resolvePrice('hy4', {}), { inputTokens: 1e6, outputTokens: 5e5 }))
console.log(inferPlan(1980, 'personal'))
"
```

Client 半也可以用最小 hooks 运行时 + 真实 `STYLES` 渲染成 HTML，在 240px（宿主菜单宽度）里截图核对，不必每次都重启 DSH。

改完 Client 半记得重启 DSH 才能看到（bundle 在启动时构建）。

## License

[MIT](LICENSE) © 2026 Leeero

价目数字来自腾讯云官方文档，仅作事实引用；本插件与腾讯云无隶属关系，套餐扣减以控制台为准。

---

<a id="english"></a>

## English

A DeepSeek Harness bundle that shows your Tencent Cloud **TokenHub** plan usage and each model's **credit price**, where you actually need them.

- **Plan meter** under the composer: used percentage, credits remaining, cycle, expiry, token counts, current model rate, yuan equivalent, and the credits this session has spent.
- **Price on every model**: the model selector prints `入60 出180` (input/output credits per 1M tokens) after each model name, using the selector's documented `data-model-id` style hook instead of replacing its label component.
- **Price pane** in the model menu: only the models your route actually offers, one scrollbar, sticky header/footer, list price and yuan conversion in the row tooltip.

**Why**: the plan gateway (`…/plan/v3`) exposes no usage route, and Tencent Cloud publishes no price API — prices live only in an HTML document. The Host half signs `DescribeTokenPlanPersonalPackage` with a CAM key and ships a snapshot of the official credit table plus the rule engine (split vs. flat pricing, peak hours, limited-time rows, input-length tiers, plan-tier inference). It also folds each Session's own log into credits.

**Install** (in a DSH profile): clone this repo and add the directory through **Plugins → Add plugin**, then restart DSH.

**Configuration**: create a CAM key with `QcloudTokenHubReadOnlyAccess`, paste it into the panel once (or set `TENCENTCLOUD_SECRET_ID` / `TENCENTCLOUD_SECRET_KEY`). Optional config: `providerId`, `priceMode` (`auto`/`list`/`promo`), `planTier`, `priceOverrides`, `sessionCost`, `inputIncludesCache`, `refreshSeconds`, `productType`, `region`.

**Limits**: prices are a dated snapshot (see `PRICES_UPDATED` in `prices.js`); session credits are an estimate; the `/model` command popup rows do not show prices.

Licensed under [MIT](LICENSE). Price figures are facts quoted from Tencent Cloud documentation; this bundle is not affiliated with Tencent Cloud.
