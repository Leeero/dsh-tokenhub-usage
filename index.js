/**
 * Host half of the Tencent Cloud TokenHub plan-usage bundle.
 *
 * The gateway the chat models go through (`…/plan/v3`) exposes no usage route,
 * so plan quota is read from the official TokenHub cloud API with a signed
 * (TC3-HMAC-SHA256) `DescribeTokenPlanPersonalPackage` call. This half signs
 * requests, caches the answer, and serves it to the Client half through one
 * same-origin route. Credentials are resolved per operation, so adding or
 * replacing a key takes effect on the next refresh without a restart.
 */
import { createHash, createHmac } from 'node:crypto'
import {
  PRICES_SOURCE,
  PRICES_UPDATED,
  bandAt,
  creditsFor,
  inferPlan,
  priceList,
  resolvePrice,
} from './prices.js'

const API_HOST = 'tokenhub.tencentcloudapi.com'
const API_ENDPOINT = `https://${API_HOST}/`
const API_SERVICE = 'tokenhub'
const API_ACTION = 'DescribeTokenPlanPersonalPackage'
const API_VERSION = '2026-03-22'
const ROUTE_PATH = '/plugin-tokenhub-usage'
const REQUEST_TIMEOUT_MS = 15_000
const BODY_LIMIT_BYTES = 8192
/** Regions that serve this action: Tencent Cloud China and International sites. */
const REGION_CANDIDATES = ['ap-guangzhou', 'ap-singapore']
const PRICE_MODES = ['auto', 'list', 'promo']
const PLAN_TIERS = ['lite', 'standard', 'pro', 'max']
const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/

function sha256Hex(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

function hmacSha256(key, text) {
  return createHmac('sha256', key).update(text, 'utf8').digest()
}

/**
 * Build the signed TC3 request for one API action.
 * @param {{ secretId: string, secretKey: string, token?: string }} secret - resolved credential material.
 * @param {string} body - exact request payload that is sent and hashed.
 * @param {string | undefined} region - optional `X-TC-Region` value.
 * @returns {{ headers: Record<string, string>, body: string }} request parts.
 */
function signRequest(secret, body, region) {
  const timestamp = Math.floor(Date.now() / 1000)
  const date = new Date(timestamp * 1000).toISOString().slice(0, 10)
  const contentType = 'application/json; charset=utf-8'
  const signedHeaders = 'content-type;host'
  const canonicalRequest = [
    'POST',
    '/',
    '',
    `content-type:${contentType}\nhost:${API_HOST}\n`,
    signedHeaders,
    sha256Hex(body),
  ].join('\n')
  const credentialScope = `${date}/${API_SERVICE}/tc3_request`
  const stringToSign = [
    'TC3-HMAC-SHA256',
    String(timestamp),
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n')
  const secretDate = hmacSha256(`TC3${secret.secretKey}`, date)
  const secretService = hmacSha256(secretDate, API_SERVICE)
  const secretSigning = hmacSha256(secretService, 'tc3_request')
  const signature = createHmac('sha256', secretSigning).update(stringToSign, 'utf8').digest('hex')
  const headers = {
    Authorization: `TC3-HMAC-SHA256 Credential=${secret.secretId}/${credentialScope}, `
      + `SignedHeaders=${signedHeaders}, Signature=${signature}`,
    'Content-Type': contentType,
    'X-TC-Action': API_ACTION,
    'X-TC-Version': API_VERSION,
    'X-TC-Timestamp': String(timestamp),
  }
  if (region !== undefined && region !== '') headers['X-TC-Region'] = region
  if (secret.token !== undefined && secret.token !== '') headers['X-TC-Token'] = secret.token
  return { headers, body }
}

function toNumber(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function clampInt(value, fallback, min, max) {
  const parsed = Math.round(Number(value))
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, parsed))
}

/**
 * Keep only the numeric fields of a `priceOverrides` map, so a typo in the plugin
 * config cannot inject non-numbers into a price.
 * @param {unknown} value - the raw config value.
 * @returns {Record<string, Record<string, number>> | undefined} sanitized overrides.
 */
function readOverrides(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined
  const out = {}
  for (const [id, raw] of Object.entries(value)) {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) continue
    const entry = {}
    for (const field of ['input', 'output', 'cacheRead', 'cacheWrite5m', 'cacheWrite1h', 'flat']) {
      const number = Number(raw[field])
      if (raw[field] !== undefined && Number.isFinite(number) && number >= 0) entry[field] = number
    }
    if (Object.keys(entry).length > 0) out[id] = entry
  }
  return Object.keys(out).length > 0 ? out : undefined
}

function count(value) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number : 0
}

/**
 * Normalize one Tencent Cloud timestamp. The packages API answers `YYYY-MM-DD HH:mm:ss`
 * (Beijing time) and `YYYY-MM-DD`, neither of which is the ISO 8601 form the Client parses.
 * @param {unknown} value - raw field value.
 * @param {boolean} dateOnly - treat a bare date as start of that day.
 * @returns {string | null} ISO 8601 string, or null.
 */
function normalizeTimestamp(value, dateOnly) {
  if (typeof value !== 'string' || value === '') return null
  if (dateOnly && /^\d{4}-\d{2}-\d{2}$/.test(value)) return `${value}T00:00:00+08:00`
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)) return `${value.replace(' ', 'T')}+08:00`
  return value
}

/**
 * Flatten the API answer into the shape the Client half renders.
 * @param {Record<string, unknown>} body - the `Response` object of the API answer.
 * @returns {Record<string, unknown>} normalized usage.
 */
function normalizeUsage(body) {
  const totalCredits = toNumber(body.TotalCredits)
  const totalUsed = toNumber(body.TotalUsed)
  const cycleCredits = toNumber(body.CycleCredits)
  const remaining = Math.max(totalCredits - totalUsed, 0)
  const packageStatus = typeof body.PackageStatus === 'string'
    ? body.PackageStatus.toLowerCase()
    : null
  return {
    productType: body.ProductType ?? null,
    packageStatus,
    resourceId: body.PkgId ?? body.ResourceId ?? null,
    totalCredits,
    totalUsed,
    cycleCredits,
    remaining,
    usedPercent: totalCredits > 0 ? Math.min(100, (totalUsed / totalCredits) * 100) : null,
    totalCycles: body.TotalCycles ?? null,
    currentCycle: body.CurrentCycle ?? null,
    remainCycles: body.RemainCycles ?? null,
    startTime: normalizeTimestamp(body.StartTime, false),
    expireTime: normalizeTimestamp(body.ExpireTime, false),
    periodEndDate: normalizeTimestamp(body.PeriodEndDate, true),
    autoRenewFlag: body.AutoRenewFlag ?? null,
    inputToken: toNumber(body.InputToken),
    outputToken: toNumber(body.OutputToken),
    cacheToken: toNumber(body.CacheToken),
    requestId: body.RequestId ?? null,
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > BODY_LIMIT_BYTES) {
        reject(new Error('请求体过大'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

/** @type {string[]} this plugin needs the browser HTTP carrier. */
export const inject = ['webServer']

/**
 * Register the usage route.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {Record<string, unknown>} config - the plugin row's config.
 * @returns {void}
 */
export function apply(ctx, config = {}) {
  const options = {
    productType: typeof config.productType === 'string' && config.productType !== ''
      ? config.productType
      : 'personal',
    region: typeof config.region === 'string' ? config.region : '',
    secretIdRef: typeof config.secretIdRef === 'string' && config.secretIdRef !== ''
      ? config.secretIdRef
      : 'TENCENTCLOUD_SECRET_ID',
    secretKeyRef: typeof config.secretKeyRef === 'string' && config.secretKeyRef !== ''
      ? config.secretKeyRef
      : 'TENCENTCLOUD_SECRET_KEY',
    tokenRef: typeof config.tokenRef === 'string' && config.tokenRef !== ''
      ? config.tokenRef
      : 'TENCENTCLOUD_SESSION_TOKEN',
    refreshSeconds: clampInt(config.refreshSeconds, 60, 15, 3600),
    providerId: typeof config.providerId === 'string' && config.providerId !== ''
      ? config.providerId
      : 'tencent-tokenhub',
    priceMode: PRICE_MODES.includes(config.priceMode) ? config.priceMode : 'auto',
    planTier: PLAN_TIERS.includes(config.planTier) ? config.planTier : '',
    priceOverrides: readOverrides(config.priceOverrides),
    sessionCost: config.sessionCost !== false,
    inputIncludesCache: config.inputIncludesCache === true,
  }

  let cache = { at: 0, payload: null }
  let inflight = null
  // The packages API rejects requests without `X-TC-Region` and answer only for the
  // China (`ap-guangzhou`) and International (`ap-singapore`) sites, so probe and remember.
  let effectiveRegion = options.region !== '' ? options.region : undefined

  const credentials = () => ctx.get('credentials')

  async function resolveRef(ref) {
    const store = credentials()
    if (store !== undefined && typeof store.resolve === 'function') {
      try {
        const resolved = await store.resolve(ref)
        if (resolved !== undefined && typeof resolved.value === 'string' && resolved.value !== '') {
          return resolved.value
        }
      } catch (error) {
        ctx.logger?.warn?.(`tokenhub-usage: 无法解析凭据 ${ref}`, error)
      }
    }
    const fromEnv = process.env[ref]
    return typeof fromEnv === 'string' && fromEnv !== '' ? fromEnv : undefined
  }

  function metadata() {
    return {
      refreshSeconds: options.refreshSeconds,
      productType: options.productType,
      region: effectiveRegion ?? null,
      secretIdRef: options.secretIdRef,
      secretKeyRef: options.secretKeyRef,
      providerId: options.providerId,
      priceMode: options.priceMode,
      route: ROUTE_PATH,
      apiVersion: API_VERSION,
    }
  }

  async function callApi(region, secret, body) {
    let signed
    try {
      signed = signRequest(secret, body, region)
    } catch (error) {
      return { kind: 'error', code: 'SignError', detail: String(error) }
    }
    try {
      const response = await fetch(API_ENDPOINT, {
        method: 'POST',
        headers: signed.headers,
        body: signed.body,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      })
      const text = await response.text()
      let parsed
      try {
        parsed = JSON.parse(text)
      } catch {
        return { kind: 'error', code: 'BadResponse', detail: `HTTP ${response.status}` }
      }
      const responseBody = (parsed !== null && typeof parsed === 'object' && parsed.Response) || {}
      if (responseBody.Error !== undefined && responseBody.Error !== null) {
        const apiError = responseBody.Error
        return {
          kind: 'error',
          code: typeof apiError.Code === 'string' ? apiError.Code : 'UnknownError',
          detail: typeof apiError.Message === 'string' ? apiError.Message : '',
        }
      }
      return { kind: 'ok', response: responseBody }
    } catch (error) {
      const isTimeout = error instanceof Error && (error.name === 'TimeoutError'
        || error.name === 'AbortError')
      return {
        kind: 'error',
        code: isTimeout ? 'Timeout' : 'NetworkError',
        detail: isTimeout
          ? `${REQUEST_TIMEOUT_MS / 1000}s`
          : (error instanceof Error ? error.message : String(error)),
      }
    }
  }

  async function fetchUsage() {
    const [secretId, secretKey, token] = await Promise.all([
      resolveRef(options.secretIdRef),
      resolveRef(options.secretKeyRef),
      resolveRef(options.tokenRef),
    ])
    const missing = []
    if (secretId === undefined) missing.push(options.secretIdRef)
    if (secretKey === undefined) missing.push(options.secretKeyRef)
    const base = { ...metadata(), fetchedAt: new Date().toISOString() }
    if (missing.length > 0) {
      return { ok: false, configured: false, missing, ...base }
    }
    const body = JSON.stringify({ ProductType: options.productType })
    const secret = { secretId, secretKey, token }
    const candidates = effectiveRegion !== undefined ? [effectiveRegion] : REGION_CANDIDATES
    let unpurchased = null
    for (const region of candidates) {
      const outcome = await callApi(region, secret, body)
      if (outcome.kind === 'error') {
        if (outcome.code === 'UnsupportedRegion') continue
        return {
          ok: false,
          configured: true,
          errorCode: outcome.code,
          errorDetail: outcome.detail,
          ...base,
        }
      }
      const usage = normalizeUsage(outcome.response)
      if (usage.totalCredits > 0 || usage.packageStatus !== 'unpurchased') {
        effectiveRegion = region
        return { ...base, ...metadata(), ok: true, configured: true, region, usage }
      }
      if (unpurchased === null) unpurchased = { region, usage }
    }
    if (unpurchased !== null) {
      effectiveRegion = unpurchased.region
      return {
        ...base,
        ...metadata(),
        ok: true,
        configured: true,
        region: unpurchased.region,
        usage: unpurchased.usage,
      }
    }
    return {
      ...base,
      ok: false,
      configured: true,
      errorCode: 'NoRegion',
      errorDetail: 'no supported region answered',
    }
  }

  function getUsage(force) {
    const fresh = Date.now() - cache.at < options.refreshSeconds * 1000
    if (!force && cache.payload !== null && fresh) return Promise.resolve(cache.payload)
    if (inflight !== null) return inflight
    inflight = fetchUsage()
      .then((payload) => {
        cache = { at: Date.now(), payload }
        return payload
      })
      .finally(() => {
        inflight = null
      })
    return inflight
  }

  /**
   * Pick the plan tier and family the price table should be read at. The tier comes
   * from the package's credit total when a usage read succeeded, so the plugin follows
   * a plan change without configuration; `planTier` overrides it when it cannot.
   */
  function planContext() {
    const usage = cache.payload !== null && typeof cache.payload === 'object' ? cache.payload.usage : null
    const totalCredits = usage !== null && typeof usage === 'object' ? usage.totalCredits : undefined
    const inferred = inferPlan(totalCredits, options.productType)
    const tier = options.planTier !== '' ? options.planTier : inferred.tier
    return {
      tier,
      family: inferred.family,
      exact: options.planTier !== '' ? true : inferred.exact,
      totalCredits: usage !== null && typeof usage === 'object' && usage.totalCredits > 0
        ? usage.totalCredits
        : null,
    }
  }

  /** Resolution context shared by the price list and every per-call price. */
  function priceOptions(at) {
    return {
      at,
      tier: planContext().tier,
      mode: options.priceMode,
      overrides: options.priceOverrides,
    }
  }

  /** Cached model ids of the routed provider; the catalog changes rarely. */
  let catalogCache = { at: 0, ids: null }

  /**
   * Model ids the routed provider advertises, so the price pane lists what the user can
   * actually pick instead of every model TokenHub documents.
   * @returns {Promise<string[] | null>} catalog ids, or null when unavailable.
   */
  async function catalogIds() {
    if (Date.now() - catalogCache.at < 600_000) return catalogCache.ids
    const llm = ctx.get('llm')
    if (llm === undefined || llm === null || typeof llm.listModels !== 'function') return null
    let ids = null
    try {
      const models = await llm.listModels(options.providerId)
      if (Array.isArray(models)) {
        const found = models
          .map(model => (model !== null && typeof model === 'object' && typeof model.id === 'string' ? model.id : null))
          .filter(id => id !== null)
        ids = found.length > 0 ? found : null
      }
    } catch (error) {
      ctx.logger?.warn?.('tokenhub-usage: 读取模型目录失败', error)
    }
    catalogCache = { at: Date.now(), ids }
    return ids
  }

  /**
   * Every known model's price in force now, for the Client half and the model-menu pane.
   * @returns {Promise<Record<string, unknown>>} the price catalog answer.
   */
  async function pricesPayload() {
    const at = Date.now()
    const plan = planContext()
    const models = priceList(priceOptions(at))
      .filter(item => item.found === true)
      .map(item => ({ ...item, available: item.mode === 'flat' ? item.tier !== null : true }))
    return {
      ...metadata(),
      at: new Date(at).toISOString(),
      band: bandAt(at),
      currency: '积分',
      unit: '每百万 tokens',
      source: PRICES_SOURCE,
      updated: PRICES_UPDATED,
      plan,
      catalogIds: await catalogIds(),
      models,
    }
  }

  /** Per-Session folds, keyed by Session id; `seq` is the next log offset not yet priced. */
  const sessionFolds = new Map()
  /** In-flight Session reads, so concurrent requests share one fold pass. */
  const sessionReads = new Map()

  /** Make a usage read available so `planContext` can name the plan tier. */
  async function ensureUsage() {
    if (cache.payload !== null) return
    try {
      await getUsage(false)
    } catch (error) {
      ctx.logger?.warn?.('tokenhub-usage: 读取套餐失败，价目按未知档位处理', error)
    }
  }

  function foldKey(plan) {
    return `${plan.tier ?? 'none'}|${plan.family}|${options.priceMode}`
  }

  function emptyFold(key) {
    return { key, seq: 0, calls: 0, credits: 0, byModel: new Map() }
  }

  /**
   * Price one settled `assistant/message` event into a Session fold.
   * @param {ReturnType<typeof emptyFold>} fold - the Session fold to extend.
   * @param {{ data?: unknown, time?: number }} event - one Session event.
   * @param {ReturnType<typeof planContext>} plan - the plan the price is read at.
   */
  function foldUsage(fold, event, plan) {
    const data = event !== null && typeof event === 'object' ? event.data : null
    const usage = data !== null && typeof data === 'object' ? data.usage : undefined
    if (usage === null || typeof usage !== 'object') return
    const source = data.message !== null && typeof data.message === 'object' ? data.message.source : null
    const model = source !== null && typeof source === 'object' && typeof source.model === 'string'
      ? source.model
      : null
    if (model === null) return
    const provider = typeof source.provider === 'string' ? source.provider : ''
    const time = Number(event.time)
    const at = Number.isFinite(time) ? time : Date.now()
    const cacheReadTokens = count(usage.cacheReadTokens)
    const priced = {
      inputTokens: Math.max(0, count(usage.inputTokens) - (options.inputIncludesCache ? cacheReadTokens : 0)),
      outputTokens: count(usage.outputTokens),
      cacheReadTokens,
      cacheWriteTokens: count(usage.cacheWriteTokens),
    }
    const price = resolvePrice(model, { ...priceOptions(at), tier: plan.tier })
    const credits = creditsFor(price, priced)
    const mapKey = `${provider}\u0000${model}`
    let row = fold.byModel.get(mapKey)
    if (row === undefined) {
      row = {
        provider,
        model,
        calls: 0,
        credits: 0,
        inputTokens: 0,
        outputTokens: 0,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        priced: false,
      }
      fold.byModel.set(mapKey, row)
    }
    row.calls += 1
    row.credits += credits
    row.inputTokens += priced.inputTokens
    row.outputTokens += priced.outputTokens
    row.cacheReadTokens += priced.cacheReadTokens
    row.cacheWriteTokens += priced.cacheWriteTokens
    if (price.found === true) row.priced = true
    fold.calls += 1
    fold.credits += credits
  }

  /** The Session's next request: its provider/model and that model's price. */
  function currentSelection(session, plan) {
    let context
    try {
      context = typeof session.requestContext === 'function' ? session.requestContext() : undefined
      if (context === undefined || context === null) {
        const header = typeof session.requestHeader === 'function' ? session.requestHeader() : undefined
        context = header !== undefined && header !== null ? header.config : undefined
      }
    } catch {
      context = undefined
    }
    const model = context !== null && typeof context === 'object' && typeof context.model === 'string'
      ? context.model
      : null
    if (model === null) return null
    const window = Number(context.contextWindow)
    return {
      provider: typeof context.provider === 'string' ? context.provider : null,
      model,
      contextWindow: Number.isFinite(window) ? window : null,
      price: resolvePrice(model, {
        at: Date.now(),
        tier: plan.tier,
        mode: options.priceMode,
        overrides: options.priceOverrides,
      }),
    }
  }

  /**
   * Credits one Session has consumed so far, folded from its own log.
   *
   * DSH 0.4 replaced the synchronous `snapshotEvents` reader with the async
   * `readEvents`; this prefers `readEvents` and keeps `snapshotEvents` only for
   * hosts old enough to lack it.
   * @param {string} sessionId - Session to price.
   * @returns {Promise<Record<string, unknown>>} the Session cost answer.
   */
  async function computeSessionCostPayload(sessionId) {
    if (!options.sessionCost) {
      return { ...metadata(), ok: false, configured: true, errorCode: 'Disabled', errorDetail: 'sessionCost is off' }
    }
    const sessions = ctx.get('sessions')
    const session = sessions !== undefined && sessions !== null && typeof sessions.get === 'function'
      ? sessions.get(sessionId)
      : undefined
    if (session === undefined || session === null) {
      return {
        ...metadata(),
        ok: false,
        configured: true,
        errorCode: 'SessionNotLive',
        errorDetail: 'session is not live in this process',
      }
    }
    const plan = planContext()
    const key = foldKey(plan)
    let fold = sessionFolds.get(sessionId)
    if (fold === undefined || fold.key !== key) fold = emptyFold(key)
    const end = Number(session.seq)
    // A rewound or forked log can hand back an earlier watermark: price it again from zero.
    if (Number.isFinite(end) && end < fold.seq) fold = emptyFold(key)
    let events = []
    let read = false
    try {
      const from = fold.seq
      const to = Number.isFinite(end) ? end : undefined
      if (typeof session.readEvents === 'function') {
        events = await session.readEvents(from, to)
      } else if (typeof session.snapshotEvents === 'function') {
        events = session.snapshotEvents(from, to)
      }
      read = events !== null && events !== undefined && typeof events[Symbol.iterator] === 'function'
    } catch {
      events = []
      read = false
    }
    let nextOffset = fold.seq
    if (read) {
      for (const event of events) {
        if (event === null || typeof event !== 'object' || event.type !== 'assistant/message') continue
        const seq = Number(event.seq)
        if (Number.isFinite(seq)) {
          if (seq < fold.seq) continue
          if (seq + 1 > nextOffset) nextOffset = seq + 1
        }
        foldUsage(fold, event, plan)
      }
      // A failed log read must leave the watermark untouched so the next poll can retry it.
      fold.seq = Number.isFinite(end) ? Math.max(nextOffset, end) : nextOffset
    }
    sessionFolds.set(sessionId, fold)
    const byModel = [...fold.byModel.values()]
      .map(row => ({
        ...row,
        credits: Math.round(row.credits * 100) / 100,
        price: resolvePrice(row.model, {
          at: Date.now(),
          tier: plan.tier,
          mode: options.priceMode,
          overrides: options.priceOverrides,
        }),
      }))
      .sort((left, right) => right.credits - left.credits)
    return {
      ...metadata(),
      ok: true,
      session: sessionId,
      seq: fold.seq,
      calls: fold.calls,
      credits: Math.round(fold.credits * 100) / 100,
      byModel,
      current: currentSelection(session, plan),
      plan,
      at: new Date().toISOString(),
    }
  }

  /**
   * Serialize concurrent cost requests per Session. Async `readEvents` opened a
   * gap the old synchronous fold did not have: two overlapping polls could both
   * price the same events into one shared fold.
   * @param {string} sessionId - Session to price.
   * @returns {Promise<Record<string, unknown>>} the shared Session cost answer.
   */
  function sessionCostPayload(sessionId) {
    const pending = sessionReads.get(sessionId)
    if (pending !== undefined) return pending
    const promise = computeSessionCostPayload(sessionId).finally(() => {
      if (sessionReads.get(sessionId) === promise) sessionReads.delete(sessionId)
    })
    sessionReads.set(sessionId, promise)
    return promise
  }

  function sendJson(res, status, payload) {
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    res.end(JSON.stringify(payload))
  }

  async function saveSecret(req, res) {
    const origin = req.headers.origin
    const host = req.headers.host
    if (typeof origin === 'string' && typeof host === 'string') {
      try {
        if (new URL(origin).host !== host) {
          sendJson(res, 403, { ok: false, errorCode: 'CrossSite', error: 'cross-site request refused' })
          return
        }
      } catch {
        sendJson(res, 403, { ok: false, errorCode: 'CrossSite', error: 'unreadable origin' })
        return
      }
    }
    let body
    try {
      body = JSON.parse(await readBody(req))
    } catch (error) {
      sendJson(res, 400, {
        ok: false,
        errorCode: 'BadRequest',
        error: `invalid request body: ${String(error)}`,
      })
      return
    }

    const writes = []
    const collect = (field, ref, value) => {
      if (typeof value !== 'string') return
      const trimmed = value.trim()
      if (trimmed !== '') writes.push({ field, ref, value: trimmed })
    }
    collect('secretId', options.secretIdRef, body?.secretId)
    collect('secretKey', options.secretKeyRef, body?.secretKey)
    collect('token', options.tokenRef, body?.token)
    // One-field form kept for scripted callers.
    if (writes.length === 0 && typeof body?.field === 'string') {
      const ref = body.field === 'secretId'
        ? options.secretIdRef
        : body.field === 'secretKey'
          ? options.secretKeyRef
          : body.field === 'token'
            ? options.tokenRef
            : undefined
      if (ref === undefined) {
        sendJson(res, 400, { ok: false, errorCode: 'UnknownField', error: `unknown field ${body.field}` })
        return
      }
      collect(body.field, ref, body?.value)
    }
    if (writes.length === 0) {
      sendJson(res, 400, { ok: false, errorCode: 'EmptyValue', error: 'no non-empty value supplied' })
      return
    }

    const store = credentials()
    if (store === undefined || typeof store.set !== 'function') {
      sendJson(res, 500, {
        ok: false,
        errorCode: 'StoreUnavailable',
        error: 'this profile has no writable credential store',
      })
      return
    }
    try {
      for (const write of writes) await store.set(write.ref, write.value)
    } catch (error) {
      sendJson(res, 500, {
        ok: false,
        errorCode: 'SaveFailed',
        error: String(error),
      })
      return
    }
    cache = { at: 0, payload: null }
    // A newly saved key may belong to the other TokenHub region.
    effectiveRegion = options.region !== '' ? options.region : undefined
    sendJson(res, 200, {
      ok: true,
      saved: writes.map(write => write.field),
      payload: await getUsage(true),
    })
  }

  async function handle(req, res) {
    const url = new URL(req.url ?? '/', 'http://plugin.invalid')
    const suffix = url.pathname.slice(ROUTE_PATH.length).replace(/\/+$/, '')
    try {
      if (suffix === '' && (req.method === 'GET' || req.method === 'HEAD')) {
        sendJson(res, 200, { ok: true, payload: await getUsage(url.searchParams.get('force') === '1') })
        return
      }
      if (suffix === '/prices' && (req.method === 'GET' || req.method === 'HEAD')) {
        await ensureUsage()
        sendJson(res, 200, { ok: true, ...(await pricesPayload()) })
        return
      }
      if (suffix === '/session' && (req.method === 'GET' || req.method === 'HEAD')) {
        const id = url.searchParams.get('id') ?? ''
        if (!SESSION_ID_PATTERN.test(id)) {
          sendJson(res, 400, { ok: false, errorCode: 'BadSession', error: '缺少或非法的会话 id' })
          return
        }
        await ensureUsage()
        sendJson(res, 200, await sessionCostPayload(id))
        return
      }
      if (suffix === '/secrets' && req.method === 'POST') {
        await saveSecret(req, res)
        return
      }
      sendJson(res, 404, { ok: false, error: '未知的插件路由' })
    } catch (error) {
      ctx.logger?.warn?.('tokenhub-usage: 路由处理失败', error)
      if (!res.headersSent) sendJson(res, 500, { ok: false, error: `内部错误：${String(error)}` })
      else res.destroy()
    }
  }

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: ROUTE_PATH,
    auth: 'required',
    handler: handle,
  }))
  ctx.logger?.info?.(`tokenhub-usage: 用量路由已注册于 ${ROUTE_PATH}`)
}
