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
    <img alt="DSH ^0.3.0-rc.2 || ^0.4.0-rc.1" src="https://img.shields.io/badge/DSH-%5E0.3.0--rc.2%20%7C%7C%20%5E0.4.0--rc.1-4d6bfe" />
    <img alt="Platform: web" src="https://img.shields.io/badge/platform-web-6b7280" />
  </p>

  <p>
    <a href="#功能">功能</a> ·
    <a href="#安装">安装</a> ·
    <a href="#插件市场">插件市场</a> ·
    <a href="#配置">配置</a> ·
    <a href="#工作原理">工作原理</a> ·
    <a href="#价目规则">价目规则</a> ·
    <a href="#已知边界">已知边界</a> ·
    <a href="#开发">开发</a> ·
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

- `Hy4  8.8｜35.2｜0.352`：分 token 类型计价的模型，依次是**输入｜输出｜缓存命中**
- `Auto  11`：按档位统一计价的模型（Auto、DeepSeek 原厂直供、GLM-5.2、Hy3）只有一个价，所以只有一个数
- 显示的是**当前实际抵扣价**：限时优惠生效就是优惠价，走进高峰时段就是高峰价；每分钟重读一次，换模型 / 换套餐 / 跨整点都跟着变

价格用 selector 文档化的 `data-provider-id` / `data-model-id` 注入 `::after` 样式实现，不替换它的 label 组件——模型名、省略号、焦点、搜索、点击仍由 selector 自己负责。

**3. 模型菜单里的价目表**

菜单底部多一行 `TokenHub 价格`，点开是价目表：

- 优先只列**当前路由实际可选**的模型（读 `llm.listModels`），并按**模型选择器自己的顺序**排列——在菜单里排第几，价目表里就排第几；提供方目录读不到时回退到内置价目表收录的模型
- 只有一条滚动条（交给宿主 `.groups` 那个唯一的滚动容器），标题与列名吸顶、页脚吸底
- 价格排成**三列**，列名 `入` `出` `缓存` 就在各自数字的正上方，数字右对齐、同列对齐，可以纵向比较
- 统一计价的模型只有一个价，显示成一个数并标 `统一`；未知档位显示 `套餐档位未知`
- 长模型名**换行而不截断**：省略号会切掉区分两个 DeepSeek 版本的后缀
- 页脚只有一行 `限时优惠价 · 本档 1,980 积分`；`20 积分 = 1 元` 与快照日期放在表头、页脚的悬停提示里
- 吸顶 / 吸底的条用不透明底色：菜单表面本身只有 94% 不透明，直接拿来当背景会透出滚过去的行
- 悬停任意价格单元格：完整口径、**刊例价**（优惠价时的原价）、折合金额、该模型特殊规则（如 `minimax-m3` 输入超 512k 整档计价）

宿主把详情面板宽度固定在 240px（`width: min(240px, 100vw - 24px)`），扣掉内边距和滚动条约剩 200px——这就是长名字要换行的原因，不是排版疏忽。

## 截图

![模型菜单里的积分价目表](docs/screenshots/price-pane.png)

![套餐用量浮层](docs/screenshots/plan-panel.png)

## 安装

这是一个 DSH **bundle**（Host 半 + Client 半 + 一条 `cordis.patch.yml` 行），装进某个 profile 后对该 profile 的所有会话生效。支持 **DSH 0.3.0-rc.2 起的 0.3.x，以及 0.4.0-rc.1 起的 0.4.x**（`engines.dsh: ^0.3.0-rc.2 || ^0.4.0-rc.1`）。三种装法任选一种。

> **DSH 0.4 兼容更新（1.5.0）**：会话积分改用异步 `session.readEvents()`，并在旧宿主上保留同步 `snapshotEvents()` 兜底；并发轮询会合并为同一次异步折叠，日志读取失败时不会推进游标、跳过未计价事件。

**方式 A：从 npm 装（一行命令）**

```sh
dsh plugin --profile <profile 名> add dsh-tokenhub-usage
```

`dsh plugin` 本身不做安装，它把参数转给 pnpm、在 profile 目录里执行。拆开看：

| 片段 | 含义 |
| --- | --- |
| `dsh plugin` | DSH 的插件子命令，纯转发给 pnpm |
| `--profile <profile 名>` | 装到哪个 profile，取值是 `~/.dsh/profiles/` 下的目录名（如 `desktop`、`web`）；`<…>` 是占位符 |
| `add <spec>` | pnpm 的 `add`：下载包、写进该 profile 的 `node_modules` 与 `package.json` |
| `dsh-tokenhub-usage` | npm 包名，pnpm 从 registry 解析版本 |
| `github:owner/repo` | pnpm 的 Git 协议：装仓库默认分支，不经过 npm |

装完还要在 **Plugins** 页把 `dsh-tokenhub-usage` 这一行打开（`add` 只负责装，不会自动选进 `dsh.profile.bundles`），然后重启 DSH。

**方式 B：Plugins 页添加本地目录**

1. `git clone https://github.com/Leeero/dsh-tokenhub-usage.git`
2. **Plugins → Add plugin**，指向克隆下来的目录
3. 确认 `dsh-tokenhub-usage` 已启用，重启 DSH

**方式 C：从 Git 装（不需要 npm）**

```sh
dsh plugin --profile <profile 名> add github:Leeero/dsh-tokenhub-usage
```

跟主干最新提交；代价是以后更新按 commit 比较，而不是版本号。

> pnpm 会跳过「发布不满 24 小时」的版本，静默落到一天前的最新版；要立刻装刚发的版本请写全版本号，例如 `dsh-tokenhub-usage@1.5.0`。

> 重启是必须的：Client 半在 DSH 启动时构建，刷新页面不会加载新版。

## 插件市场

市场列表读的是精选列表 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 生成的 format-1 索引，[dsh-market](https://github.com/dsh-market/dsh-market) 与 DSH 内置 **Discover** 读的是同一份。

- 装了 dsh-market：直接在市场里搜 `dsh-tokenhub-usage`
- 用内置 Discover：先 **Plugins → Discover → Index sources** 加上
  `https://cdn.jsdelivr.net/npm/dsh-plugin-catalog/index.json`，再搜

收录条目已提交（[PR #25238](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/25238)），合并后索引一天内刷新；在那之前用上面的 A / B / C 安装。条目本身和维护说明在 [`docs/market/`](docs/market/README.md)。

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

## 开发

```
index.js     Host 半：TC3 签名、缓存、四条路由、会话日志 fold
prices.js    价目快照 + 规则引擎（纯数据 + 纯函数，不依赖 DSH 运行时）
client.js    Client 半：横条、浮层、模型菜单行、价目表、单价样式表
```

`prices.js` 可以直接用 node 验证规则，不必启动 DSH：

```sh
node --input-type=module -e "
import { resolvePrice, creditsFor, inferPlan } from './prices.js'
console.log(resolvePrice('hy4', { at: Date.parse('2026-12-21T10:00:00+08:00') }))
console.log(creditsFor(resolvePrice('hy4', {}), { inputTokens: 1e6, outputTokens: 5e5 }))
console.log(inferPlan(1980, 'personal'))
"
```

改了 Client 半要重启 DSH 才生效（bundle 在启动时构建）。

## License

[MIT](LICENSE) © 2026 Leeero

价目数字来自腾讯云官方文档，仅作事实引用；本插件与腾讯云无隶属关系，套餐扣减以控制台为准。

---

<a id="english"></a>

## English

A DeepSeek Harness bundle that shows your Tencent Cloud **TokenHub** plan usage and each model's **credit price**, where you actually need them.

- **Plan meter** under the composer: used percentage, credits remaining, cycle, expiry, token counts, current model rate, yuan equivalent, and the credits this session has spent.
- **Price on every model**: the model selector prints `8.8｜35.2｜0.352` after each model name — input, output and cache-hit credits per 1M tokens, in that order — through the selector's documented `data-model-id` style hook instead of replacing its label component.
- **Price pane** in the model menu: the models your route actually offers (falling back to the bundled price table when the provider catalog is unavailable), aligned input/output/cache columns, one scrollbar, sticky header/footer, and list price plus yuan conversion in the price-cell tooltips.

**Why**: the plan gateway (`…/plan/v3`) exposes no usage route, and Tencent Cloud publishes no price API — prices live only in an HTML document. The Host half signs `DescribeTokenPlanPersonalPackage` with a CAM key and ships a snapshot of the official credit table plus the rule engine (split vs. flat pricing, peak hours, limited-time rows, input-length tiers, plan-tier inference). It also folds each Session's own log into credits.

**Install**: `dsh plugin --profile <profile> add dsh-tokenhub-usage`, enable the row under **Plugins**, then restart DSH (or add the cloned directory through **Plugins → Add plugin**). Supports DSH 0.3.x from 0.3.0-rc.2 and DSH 0.4.x from 0.4.0-rc.1.

**Configuration**: create a CAM key with `QcloudTokenHubReadOnlyAccess`, paste it into the panel once (or set `TENCENTCLOUD_SECRET_ID` / `TENCENTCLOUD_SECRET_KEY`). Optional config: `providerId`, `priceMode` (`auto`/`list`/`promo`), `planTier`, `priceOverrides`, `sessionCost`, `inputIncludesCache`, `refreshSeconds`, `productType`, `region`.

**Limits**: prices are a dated snapshot (see `PRICES_UPDATED` in `prices.js`); session credits are an estimate; the `/model` command popup rows do not show prices.

Licensed under [MIT](LICENSE). Price figures are facts quoted from Tencent Cloud documentation; this bundle is not affiliated with Tencent Cloud.
