/**
 * TokenHub credit price catalog and the rule engine the bundle prices calls with.
 *
 * Tencent Cloud documents two ways a Token Plan 个人版 subscription deducts 积分:
 *
 * - `split` — 2026-08-31 及以后上架的模型：输入、输出、缓存命中、缓存写入分别按
 *   每百万 tokens 计价；价格与 Lite/Standard/Pro/Max 档位无关。
 * - `flat`  — 2026-08-31 之前上架的模型（Auto、DeepSeek 原厂直供、GLM-5.2、Hy3）：
 *   不区分 token 类型，所有 token 一个价，但每个档位的价格不同。
 *
 * Two modifiers layer on top of the table price: 峰谷时段 (只影响部分 DeepSeek 模型，
 * 高峰是真 2 倍价) and 限时优惠 (a documented promo row per model). This module keeps
 * the list price, the promo price and the bands as data, then resolves the one price
 * in force at a given instant so callers never read the table themselves.
 *
 * The numbers are a snapshot of the official 积分抵扣价 table, not a live feed:
 * 腾讯云没有提供价目 API，只有 HTML 文档。`pricesSource`/`pricesUpdated` record where
 * this snapshot came from; `PRICE_OVERRIDES` and the plugin's `priceOverrides` config
 * exist because the snapshot will age.
 */

/** Official page the snapshot was read from. */
export const PRICES_SOURCE = 'https://cloud.tencent.com/document/product/1823/133811'
/** Date the snapshot's table was last updated on that page. */
export const PRICES_UPDATED = '2026-12-15'

/** 套餐档位 → 该档位的积分总额（用于从 DescribeTokenPlanPersonalPackage 反推档位）。 */
export const PLAN_TIERS = {
  general: { lite: 780, standard: 1980, pro: 5980, max: 11980 },
  hy: { lite: 560, standard: 1560, pro: 4760, max: 9360 },
}

/** 峰谷时段：周一至周五 09:00–12:00、14:00–18:00（北京时间）为高峰。 */
const PEAK_HOURS = [[9, 12], [14, 18]]
const BEIJING_OFFSET_MS = 8 * 3600 * 1000

/**
 * @typedef {{ input: number, output: number, cacheRead: number, cacheWrite5m?: number, cacheWrite1h?: number }} SplitPrice
 * @typedef {{ list: SplitPrice, promo?: SplitPrice }} BandPrice
 * @typedef {{ lite: number, standard: number, pro: number, max: number }} TierPrice
 * @typedef {{
 *   name: string,
 *   ids: string[],
 *   mode: 'split' | 'flat',
 *   bands?: Record<'offPeak' | 'peak', BandPrice>,
 *   flat?: TierPrice,
 *   flatPromo?: TierPrice,
 *   inputTiers?: Array<{ upTo?: number, above?: number, bands: Record<'offPeak' | 'peak', BandPrice> }>,
 *   promoUntil?: string,
 *   note?: string,
 *   inferred?: true,
 * }} PriceEntry
 */

/**
 * 分 token 类型差异积分计价。`bands.offPeak` 同时是「不分时段」模型的唯一价格行。
 * @type {PriceEntry[]}
 */
const SPLIT_ENTRIES = [
  {
    name: 'Hy4 flash',
    ids: ['hy4-flash'],
    mode: 'split',
    bands: {
      offPeak: { list: { input: 10, output: 40, cacheRead: 0.4 }, promo: { input: 8.8, output: 35.2, cacheRead: 0.352 } },
    },
    promoUntil: '2026-12-31T23:59:59+08:00',
  },
  {
    name: 'Hy4',
    ids: ['hy4', 'hy4-preview'],
    mode: 'split',
    bands: {
      offPeak: { list: { input: 120, output: 360, cacheRead: 6 }, promo: { input: 60, output: 180, cacheRead: 3 } },
    },
    promoUntil: '2026-12-31T23:59:59+08:00',
  },
  {
    name: 'DeepSeek-V4.1-Flash-1214',
    ids: ['deepseek-v4.1-flash-1214'],
    mode: 'split',
    bands: {
      offPeak: { list: { input: 20, output: 80, cacheRead: 0.4 }, promo: { input: 6, output: 24, cacheRead: 0.12 } },
      peak: { list: { input: 40, output: 160, cacheRead: 0.8 }, promo: { input: 12, output: 48, cacheRead: 0.24 } },
    },
  },
  {
    name: 'DeepSeek-V4.1-Flash-1017',
    ids: ['deepseek-v4.1-flash-1017'],
    mode: 'split',
    bands: {
      offPeak: { list: { input: 20, output: 80, cacheRead: 0.4 }, promo: { input: 6, output: 24, cacheRead: 0.12 } },
      peak: { list: { input: 40, output: 160, cacheRead: 0.8 }, promo: { input: 12, output: 48, cacheRead: 0.24 } },
    },
  },
  {
    name: 'DeepSeek-V4-Pro 0813 正式版',
    ids: ['deepseek-v4-pro-0813'],
    mode: 'split',
    bands: {
      offPeak: { list: { input: 90, output: 270, cacheRead: 3 }, promo: { input: 63, output: 189, cacheRead: 2.1 } },
      peak: { list: { input: 180, output: 540, cacheRead: 6 }, promo: { input: 63, output: 189, cacheRead: 2.1 } },
    },
  },
  {
    name: 'DeepSeek-V4.1-Flash-1214 原厂直供',
    ids: ['deepseek/deepseek-flash'],
    mode: 'split',
    bands: {
      offPeak: { list: { input: 20, output: 80, cacheRead: 0.4 } },
      peak: { list: { input: 40, output: 160, cacheRead: 0.8 } },
    },
  },
  {
    name: 'GLM-5.4',
    ids: ['glm-5.4'],
    mode: 'split',
    bands: {
      offPeak: { list: { input: 160, output: 560, cacheRead: 40 }, promo: { input: 128, output: 448, cacheRead: 32 } },
    },
  },
  {
    name: 'GLM-5.3-Flash',
    ids: ['glm-5.3-flash'],
    mode: 'split',
    bands: {
      offPeak: { list: { input: 16, output: 56, cacheRead: 4.6 }, promo: { input: 10.4, output: 36.4, cacheRead: 2.99 } },
    },
  },
  {
    name: 'GLM-5.3',
    ids: ['glm-5.3', 'glm-5-3'],
    mode: 'split',
    bands: {
      offPeak: { list: { input: 160, output: 560, cacheRead: 40 }, promo: { input: 64, output: 224, cacheRead: 16 } },
    },
  },
  {
    name: 'Kimi K3.1 Pro',
    ids: ['kimi-k3.1-pro'],
    mode: 'split',
    bands: {
      offPeak: {
        list: { input: 260, output: 1360, cacheRead: 26, cacheWrite5m: 260, cacheWrite1h: 520 },
        promo: { input: 169, output: 884, cacheRead: 16.9, cacheWrite5m: 169, cacheWrite1h: 338 },
      },
    },
  },
  {
    name: 'Kimi K3',
    ids: ['kimi-k3'],
    mode: 'split',
    bands: {
      offPeak: {
        list: { input: 400, output: 2000, cacheRead: 40, cacheWrite5m: 400, cacheWrite1h: 800 },
        promo: { input: 240, output: 1200, cacheRead: 24, cacheWrite5m: 240, cacheWrite1h: 480 },
      },
    },
    note: '2026-11-20 起缓存写入也计入积分抵扣',
  },
  {
    name: 'Kimi K2.8 Preview',
    ids: ['kimi-k2.8-preview'],
    mode: 'split',
    bands: {
      offPeak: { list: { input: 130, output: 540, cacheRead: 34 }, promo: { input: 104, output: 432, cacheRead: 27.2 } },
    },
  },
  {
    name: 'Kimi K2.7 Code',
    ids: ['kimi-k2.7-code'],
    mode: 'split',
    bands: {
      offPeak: { list: { input: 130, output: 540, cacheRead: 26 }, promo: { input: 104, output: 432, cacheRead: 20.8 } },
    },
  },
  {
    name: 'MiniMax-M4-Highspeed',
    ids: ['minimax-m4-highspeed'],
    mode: 'split',
    bands: { offPeak: { list: { input: 200, output: 800, cacheRead: 12 } } },
  },
  {
    name: 'MiniMax-M4',
    ids: ['minimax-m4'],
    mode: 'split',
    bands: { offPeak: { list: { input: 100, output: 400, cacheRead: 6 } } },
  },
  {
    name: 'MiniMax-M3.1-Flash',
    ids: ['minimax-m3.1-flash'],
    mode: 'split',
    bands: {
      offPeak: { list: { input: 20, output: 80, cacheRead: 2 }, promo: { input: 18, output: 72, cacheRead: 1.8 } },
    },
  },
  {
    name: 'MiniMax-M3',
    ids: ['minimax-m3', 'minimax-m-3-0'],
    mode: 'split',
    inputTiers: [
      { upTo: 512000, bands: { offPeak: { list: { input: 42, output: 168, cacheRead: 8.4 } } } },
      { above: 512000, bands: { offPeak: { list: { input: 84, output: 336, cacheRead: 16.8 } } } },
    ],
    note: '输入超过 512k tokens 时整次请求按高档价计',
  },
  {
    name: 'MiMo-V2.6-Flash',
    ids: ['mimo-v2.6-flash'],
    mode: 'split',
    bands: { offPeak: { list: { input: 20, output: 40, cacheRead: 0.4 } } },
  },
  {
    name: 'Step 5',
    ids: ['step-5'],
    mode: 'split',
    bands: {
      offPeak: { list: { input: 140, output: 400, cacheRead: 14 }, promo: { input: 77, output: 220, cacheRead: 7.7 } },
    },
  },
]

/**
 * 按档位统一计价：所有 token 同一单价，Lite / Standard / Pro / Max 各一列。
 * @type {PriceEntry[]}
 */
const FLAT_ENTRIES = [
  {
    name: 'Auto',
    ids: ['tc-code-latest'],
    mode: 'flat',
    flat: { lite: 22.285, standard: 19.8, pro: 18.687, max: 18.43 },
    flatPromo: { lite: 11, standard: 11, pro: 11, max: 11 },
  },
  {
    name: 'DeepSeek-V4-Flash 正式版 原厂直供',
    ids: ['deepseek-v4-flash-202605', 'deepseek/deepseek-v4-flash-0731', 'deepseek/deepseek-v4-flash'],
    mode: 'flat',
    flat: { lite: 22.285, standard: 19.8, pro: 18.687, max: 18.43 },
  },
  {
    name: 'DeepSeek-V4-Pro 正式版 原厂直供',
    ids: ['deepseek-v4-pro-202606', 'deepseek/deepseek-v4-pro-0813', 'deepseek/deepseek-v4-pro'],
    mode: 'flat',
    flat: { lite: 22.285, standard: 19.8, pro: 18.687, max: 18.43 },
    inferred: true,
  },
  {
    name: 'GLM-5.2',
    ids: ['glm-5.2', 'glm-5-2'],
    mode: 'flat',
    flat: { lite: 22.285, standard: 19.8, pro: 18.687, max: 18.43 },
    inferred: true,
  },
  {
    name: 'Hy3',
    ids: ['hy3', 'hy3-preview'],
    mode: 'flat',
    flat: { lite: 16, standard: 15.6, pro: 14.875, max: 14.4 },
  },
]

/** Every entry, in document order. */
export const PRICE_ENTRIES = [...SPLIT_ENTRIES, ...FLAT_ENTRIES]

/** model id → entry, built once. */
const BY_ID = new Map()
for (const entry of PRICE_ENTRIES) {
  for (const id of entry.ids) BY_ID.set(id, entry)
}

/**
 * Whether an instant falls in the 高峰 band of the DeepSeek peak/off-peak rule.
 * @param {number} at - epoch milliseconds.
 * @returns {'peak' | 'offPeak'} the band in force.
 */
export function bandAt(at = Date.now()) {
  const beijing = new Date(at + BEIJING_OFFSET_MS)
  const day = beijing.getUTCDay()
  if (day === 0 || day === 6) return 'offPeak'
  const hour = beijing.getUTCHours()
  const peak = PEAK_HOURS.some(([from, to]) => hour >= from && hour < to)
  return peak ? 'peak' : 'offPeak'
}

/**
 * Infer the plan tier and family from the credits a package reports.
 * @param {unknown} totalCredits - `TotalCredits` of DescribeTokenPlanPersonalPackage.
 * @param {string} productType - configured product type (`personal` / `personal-hunyuan`).
 * @returns {{ tier: 'lite'|'standard'|'pro'|'max'|null, family: 'general'|'hy', exact: boolean }}
 */
export function inferPlan(totalCredits, productType) {
  const family = productType === 'personal-hunyuan' ? 'hy' : 'general'
  const credits = Number(totalCredits)
  const table = PLAN_TIERS[family]
  if (!Number.isFinite(credits) || credits <= 0) return { tier: null, family, exact: false }
  let best = null
  for (const [tier, amount] of Object.entries(table)) {
    const distance = Math.abs(amount - credits)
    if (best === null || distance < best.distance) best = { tier, distance }
  }
  return { tier: best.tier, family, exact: best.distance <= Math.max(1, credits * 0.02) }
}

function pickBands(entry, inputTokens) {
  if (Array.isArray(entry.inputTiers)) {
    const tokens = Number.isFinite(inputTokens) ? inputTokens : 0
    for (const tier of entry.inputTiers) {
      if (tier.upTo !== undefined && tokens <= tier.upTo) return { bands: tier.bands, tier: tier }
      if (tier.above !== undefined && tokens > tier.above) return { bands: tier.bands, tier: tier }
    }
    return { bands: entry.inputTiers[0].bands, tier: entry.inputTiers[0] }
  }
  return { bands: entry.bands, tier: null }
}

function clonePrice(price) {
  return price === undefined ? undefined : {
    input: price.input,
    output: price.output,
    cacheRead: price.cacheRead,
    ...(price.cacheWrite5m === undefined ? {} : { cacheWrite5m: price.cacheWrite5m }),
    ...(price.cacheWrite1h === undefined ? {} : { cacheWrite1h: price.cacheWrite1h }),
  }
}

/**
 * Resolve the price in force for one model at one instant.
 * @param {string} modelId - catalog model id.
 * @param {{
 *   at?: number,
 *   tier?: 'lite'|'standard'|'pro'|'max'|null,
 *   mode?: 'auto'|'list'|'promo',
 *   inputTokens?: number,
 *   overrides?: Record<string, Partial<import('./prices.js').SplitPrice> & { flat?: number }>,
 * }} [options] - resolution context.
 * @returns {(Record<string, unknown> & { found: true }) | { found: false }} the resolved price.
 */
export function resolvePrice(modelId, options = {}) {
  const entry = BY_ID.get(modelId)
  if (entry === undefined) return { found: false }
  const at = Number.isFinite(options.at) ? options.at : Date.now()
  const band = bandAt(at)
  const priceMode = options.mode ?? 'auto'
  // A documented 限时优惠 row is the price in force today; `promoUntil` only bounds it
  // when the document states an end, and `list` keeps the 刊例价 readable beside it.
  const promoActive = priceMode === 'promo'
    || (priceMode === 'auto' && (entry.promoUntil === undefined || at < Date.parse(entry.promoUntil)))

  const base = {
    found: true,
    id: modelId,
    name: entry.name,
    mode: entry.mode,
    band,
    showsBand: entry.bands !== undefined && entry.bands.peak !== undefined,
    list: undefined,
    promo: undefined,
    priceMode,
    promoUntil: entry.promoUntil ?? null,
    note: entry.note ?? null,
    inferred: entry.inferred === true,
  }

  if (entry.mode === 'flat') {
    const tier = options.tier ?? null
    if (tier === null || entry.flat === undefined) {
      return { ...base, tier, priced: 'unavailable', unavailable: 'tier-unknown', flat: null, flatList: entry.flat ?? null }
    }
    const list = entry.flat[tier]
    const promo = entry.flatPromo?.[tier]
    const override = options.overrides?.[modelId]
    const effective = promoActive && promo !== undefined ? promo : list
    const flatOverride = override !== undefined && Number.isFinite(Number(override.flat))
      ? Number(override.flat)
      : null
    return {
      ...base,
      tier,
      priced: flatOverride !== null ? 'override' : promoActive && promo !== undefined ? 'promo' : 'list',
      flat: flatOverride ?? effective,
      flatList: list,
      flatPromo: promo ?? null,
    }
  }

  const { bands, tier: inputTier } = pickBands(entry, options.inputTokens ?? 0)
  const bandPrice = bands[band] ?? bands.offPeak
  const list = clonePrice(bandPrice.list)
  const promo = clonePrice(bandPrice.promo)
  const override = options.overrides?.[modelId]
  const effective = (promoActive && promo !== undefined ? promo : list) ?? list
  const merged = override === undefined ? effective : { ...effective, ...override }
  return {
    ...base,
    inputTier: inputTier === null ? null : {
      ...(inputTier.upTo === undefined ? {} : { upTo: inputTier.upTo }),
      ...(inputTier.above === undefined ? {} : { above: inputTier.above }),
    },
    priced: override !== undefined ? 'override' : promoActive && promo !== undefined ? 'promo' : 'list',
    input: merged?.input ?? 0,
    output: merged?.output ?? 0,
    cacheRead: merged?.cacheRead ?? 0,
    cacheWrite5m: merged?.cacheWrite5m ?? null,
    cacheWrite1h: merged?.cacheWrite1h ?? null,
    list,
    promo,
  }
}

function count(value) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number : 0
}

/**
 * Credits one call consumes under one resolved price.
 * Cache reads and writes are priced with their own line when the model has one;
 * a model without a cache-write line prices writes at its cache-read line, and a
 * flat model prices every token the same.
 * @param {Record<string, unknown>} price - a resolved price.
 * @param {{ inputTokens?: number, outputTokens?: number, cacheReadTokens?: number, cacheWriteTokens?: number }} usage - one call's usage.
 * @returns {number} credits, unrounded.
 */
export function creditsFor(price, usage) {
  if (price === null || typeof price !== 'object' || price.found !== true) return 0
  const input = count(usage?.inputTokens)
  const output = count(usage?.outputTokens)
  const cacheRead = count(usage?.cacheReadTokens)
  const cacheWrite = count(usage?.cacheWriteTokens)
  if (price.mode === 'flat') {
    const flat = Number(price.flat)
    if (!Number.isFinite(flat)) return 0
    return (input + output + cacheRead + cacheWrite) * flat / 1e6
  }
  const inRate = Number(price.input) || 0
  const outRate = Number(price.output) || 0
  const readRate = Number(price.cacheRead) || 0
  const writeRate = Number.isFinite(Number(price.cacheWrite5m)) && price.cacheWrite5m !== null
    ? Number(price.cacheWrite5m)
    : readRate
  return (input * inRate + output * outRate + cacheRead * readRate + cacheWrite * writeRate) / 1e6
}

/**
 * Resolved prices for every model the catalog knows, keyed by model id.
 * Aliases share one entry, so every id appears.
 * @param {Parameters<typeof resolvePrice>[1]} [options] - resolution context.
 * @returns {Array<Record<string, unknown>>} one resolved price per id.
 */
export function priceList(options = {}) {
  const { overrides, ...rest } = options
  const out = []
  for (const entry of PRICE_ENTRIES) {
    for (const id of entry.ids) {
      out.push(resolvePrice(id, { ...rest, ...(overrides === undefined ? {} : { overrides }) }))
    }
  }
  return out
}
