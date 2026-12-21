# TokenHub 套餐用量与模型价格 / TokenHub plan usage & model prices

在 DSH 输入框下方显示腾讯云 TokenHub 套餐的实时用量，并在模型选择器里直接标出每个模型的积分抵扣单价。

Shows the live quota of the current Tencent Cloud TokenHub plan under the composer, and
prints each model's credit price right in the model selector.

## 它做什么 / What it shows

### 1. 输入框下方的用量横条 / Plan meter

![套餐用量浮层](docs/screenshots/plan-panel.png)

插件在**输入框下方**加一条横条（默认收起，与宿主自己的读数同一行）：

```
TokenHub  已用 62%  [████░░]  剩 122万 积分            ↻  ⌄
```

- 点横条（`展开套餐用量`）打开浮层：再点一次、按 Esc、或点浮层外都收起
- 点 `↻`（`刷新`）立即重新读取，不受 60 秒缓存限制
- 浮层是菜单面（`--dsw-specific-menu` + `--dsw-elevation-prominent`），与宿主「上下文已用」浮层同宽同字号（300px / 12px / 20px 行高），不挤压输入框或宿主控件
- 横条：已用百分比 + 4px 进度条 + 剩余积分（悬停看「已用 / 总量 · 剩余 · 当前模型单价 · 本会话积分」）
- 浮层明细（`dl` 两列，与宿主读数一致）：状态、周期、本周期到期、到期时间、输入 / 输出 / 缓存命中 token、**当前单价**、**折合金额**、**本会话已用积分**、区域
- 当前模型不再重复显示（输入框上就有），浮层只给**单价** `入 12 · 出 48` 和折算金额，每行都保证单行不换行
- 浮层页脚：更新时间 + 刷新（读取中显示旋转指示）
- 定时刷新（默认 60 秒）与手动刷新

### 2. 模型选择器里的单价 / Price on every model

模型选择器的三个位置（输入框上的触发键、菜单当前值、菜单里每一行）都会在每个模型名后面多显示一截积分价，例如 `Hy4  入60 出180`：

- 分 token 类型计价的模型分别标 `入`（输入）和 `出`（输出）
- 按档位统一计价的模型（Auto、DeepSeek 原厂直供、GLM-5.2、Hy3）标 `统一`，只有一个数
- 单价是**积分 / 百万 tokens**，且是当前**实际抵扣价**：限时优惠生效时显示优惠价，高峰时段落在高峰价
- 数值每分钟重读一次，换模型、换套餐档位、跨语言、跨越峰谷整点都会跟着变
- 悬停在模型名上仍是 selector 自己的完整模型名

价格是**纯样式**实现的：`conversation.input.model.label` 是 selector 自带的替换槽，占用它就要重画模型名和目录 badge，因此这里不替换组件，而是按 selector 文档化的 `data-provider-id` / `data-model-id` 属性注入 `::after` 规则（每条规则一个模型），模型名、省略号、焦点、搜索、点击全部仍由 selector 自己负责。

Prices are painted with a stylesheet, not by replacing the label component, so the
selector keeps owning the name, ellipsis, focus, search and clicks.

### 3. 模型菜单里的价目表 / Price pane in the model menu

模型菜单底部多一行 `TokenHub 价格`（显示当前是高峰 / 空闲时段），点开是一张价目表：

![模型菜单里的积分价目表](docs/screenshots/price-pane.png)

- 只列出**当前 `tencent-tokenhub` 路由实际可选的模型**（读 `llm.listModels`），不是把文档里所有模型都铺上去
- **只有一条滚动条**：面板自己不滚，交给宿主 `.groups` 那个唯一的滚动容器；模型多时列表在它里面滚
- **边距对齐其他浮层**：宿主菜单只有 4px 内边距，面板再补 8px，合起来 12px，与「套餐用量」浮层一致；右侧不再压着滚动条
- 表头与页脚**吸顶 / 吸底**（`position: sticky`），滚动时图例和「20 积分 = 1 元」这类口径一直在；表头吸顶后带一条分割线
- 表头：`每百万 tokens 积分` + 时段胶囊（只当有模型真的受峰谷影响时出现）；下一行图例 `入 = 输入 · 出 = 输出 · 本档 1,980 积分`
- 每行**单行**：模型名（省略号 + 悬停看全名）与右对齐的同列单价 `入8.8 出35.2`、`统一11`，一律不换行
- 未知档位的统一计价模型显示 `套餐档位未知`（三级色）
- 页脚：`限时优惠价`、`统一计价 · {档位}`、`20 积分 = 1 元`、`官方价目 {日期}`
- 悬停任意一行：完整口径 + `缓存` 单价 + **刊例价**（优惠价时的原价）+ 折合金额 + 该模型特殊规则（如 `minimax-m3` 输入超 512k 整档计价）

## 数据来源 / Data source

用量来自腾讯云 API `DescribeTokenPlanPersonalPackage`（版本 `2026-03-22`，TC3-HMAC-SHA256 签名）。
托管网关 `…/plan/v3` 本身不提供用量接口，所以必须调用腾讯云 API。

价格来自官方文档 [Token Plan 个人版积分用量抵扣规则](https://cloud.tencent.com/document/product/1823/133811)
（快照日期见 `prices.js` 的 `PRICES_UPDATED`）。腾讯云**没有**提供价目 API，所以价目是
`prices.js` 里的快照数据，不是实时抓取：

- 分 token 类型计价：`input / output / cacheRead / cacheWrite`，各模型每百万 tokens 的积分价
- 按档位统一计价：`lite / standard / pro / max` 各一列单价
- 峰谷：周一至周五（北京时间）09:00–12:00、14:00–18:00 为高峰，其余与周末为空闲；只影响文档里标了峰谷的 DeepSeek 模型（高峰价是空闲价的 2 倍）
- 限时优惠：文档里有优惠行的模型，默认按优惠价显示（`priceMode: auto`），`list` 可强制显示刊例价
- 阶梯：`minimax-m3` 输入超过 512k tokens 时整次请求按高档价计

档位（Lite / Standard / Pro / Max）由套餐接口返回的 `TotalCredits` 反推
（通用 780 / 1980 / 5980 / 11980，Hy 560 / 1560 / 4760 / 9360），因此换套餐后无需改配置；
反推不准或读不到用量时，用 `planTier` 指定。

## 配置 / Configuration

1. 在腾讯云 CAM（`console.cloud.tencent.com/cam/capi`）创建一个密钥，授予
   `QcloudTokenHubReadOnlyAccess` 权限。
2. 点输入框下方的横条展开浮层，把 SecretId / SecretKey 填进两个输入框，点 `保存`。
   也可以改用环境变量 / 凭据库名：`TENCENTCLOUD_SECRET_ID`、`TENCENTCLOUD_SECRET_KEY`
   （临时密钥另配 `TENCENTCLOUD_SESSION_TOKEN`）。

未配置时横条显示 `未配置腾讯云密钥`，插件不会发起任何请求；模型单价仍然显示
（分 token 类型计价的模型与档位无关），按档位统一计价的模型会显示 `套餐档位未知`。

配置项（`cordis.patch.yml` 的插件行 `config`）：

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `productType` | `personal` | 套餐类型：`personal` 或 `personal-hunyuan` |
| `refreshSeconds` | `60` | 缓存与轮询间隔（15–3600 秒） |
| `region` | 空（自动） | 该接口**必须**带 `X-TC-Region`，且只支持 `ap-guangzhou`（中国站）与 `ap-singapore`（国际站）。留空时插件按这两个顺序探测并记住可用的那个；填了就用填的那个 |
| `secretIdRef` | `TENCENTCLOUD_SECRET_ID` | SecretId 的凭据名 |
| `secretKeyRef` | `TENCENTCLOUD_SECRET_KEY` | SecretKey 的凭据名 |
| `tokenRef` | `TENCENTCLOUD_SESSION_TOKEN` | 可选临时密钥 token 的凭据名 |
| `providerId` | `tencent-tokenhub` | 走 TokenHub 的 DSH 路由名；决定单价标在哪个 provider 的模型名后面，也决定价目表列哪些模型 |
| `priceMode` | `auto` | `auto` = 有优惠行就用优惠价；`list` = 强制刊例价；`promo` = 强制优惠价 |
| `planTier` | 空（自动反推） | `lite` / `standard` / `pro` / `max`；只影响按档位统一计价的模型 |
| `priceOverrides` | 空 | 按 model id 覆盖单价：`{ hy4: { input: 60, output: 180, cacheRead: 3 } }`，字段只接受非负数字 |
| `sessionCost` | `true` | 是否在 Host 侧按会话日志折算「本会话已用积分」（`false` 时不读会话日志） |
| `inputIncludesCache` | `false` | 若某提供方把缓存命中算进 `inputTokens`，置 `true` 以免重复计价 |

## 边界 / Limits

- 凭据在每次读取时解析，保存后无需重启，下一次刷新即生效。
- 密钥通过本机 DSH 凭据库保存；插件不会把密钥写进配置或日志。
- 接口返回的 `PackageStatus` 是大写（`ACTIVE`），时间戳是 `YYYY-MM-DD HH:mm:ss`（东八区）而非 ISO 8601，插件已在 Host 侧归一化。
- 面板按 `refreshSeconds` 轮询（实际间隔比缓存多 3 秒，避免总是命中缓存）；到下次刷新前数字不会自己变化，可以用 `刷新` 手动触发。
- 读取失败时会保留上一次成功的数字，并注明「以下为……的旧数据」。
- 套餐类型默认按个人版（`productType: personal`）查询；团队版 / 混元版个人套餐需要改这一项。
- **价目是快照**：腾讯云调价、上新模型或结束限时优惠后，需要更新 `prices.js`（或用 `priceOverrides` 临时覆盖）。未收录的模型不显示单价，但用量照常。
- 「本会话已用积分」是**估算**：按会话日志里每次 `assistant/message` 的 usage 与该次请求所在时段的单价折算，不含失败重试中被平台提前中断的计费差异，也不含套餐外按量计费。
- `/model` 命令弹窗里的模型行用的是命令弹窗自己的渲染 API，不带单价；只有输入框旁的模型选择器三个位置显示。
- 浮层里点 `保存` 会清缓存并重新读一次用量。

## 实现备注 / Implementation

- Host 半：`index.js`（签名、缓存、路由）+ `prices.js`（价目快照与规则引擎）
- 路由（同源、需认证）：
  - `GET /plugin-tokenhub-usage` — 套餐用量
  - `GET /plugin-tokenhub-usage/prices` — 价目表（含档位、时段、可选用模型 id）
  - `GET /plugin-tokenhub-usage/session?id=<sessionId>` — 该会话的积分消耗（按模型分组）
  - `POST /plugin-tokenhub-usage/secrets` — 保存密钥
- Client 半：`client.js`
  - `conversation.composer.dock` — 用量横条 + 浮层（含当前模型单价、本会话积分）
  - `conversation.input.model.options` — 模型菜单里的 `TokenHub 价格` 行
  - `conversation.input.model.pane` — 价目表面板（key `tokenhub-price`）
  - `<style id="thu-model-price-badges">` — 模型名后的单价（按 `data-provider-id` / `data-model-id` 生成规则）
- 价目只在 client 侧每分钟重读一次 `/prices`，不额外消耗腾讯云配额（档位读自已缓存的套餐结果）。
