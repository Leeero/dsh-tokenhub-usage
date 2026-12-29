/**
 * Client half of the Tencent Cloud TokenHub plan-usage bundle.
 *
 * A compact trigger in the composer dock plus a menu-surface popover, built to
 * the same measurements as the host's own composer readouts (12px/20px body,
 * `--dsw-specific-menu` surface, `--dsw-elevation-prominent`, `dl` rows), so
 * the panel reads as part of the app rather than as a widget. All visible text
 * goes through the Client locale service.
 */

window.__ModuleLoader__.load({
  id: 'dsh-tokenhub-usage',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const ROUTE = '/plugin-tokenhub-usage'
    const NAMESPACE = 'tokenhub-usage'
    const SAVED_VISIBLE_MS = 3000
    const PANEL_WIDTH = 300
    const PRICES_ROUTE = `${ROUTE}/prices`
    const SESSION_ROUTE = `${ROUTE}/session`
    const BADGE_STYLE_ID = 'thu-model-price-badges'
    const PRICE_REFRESH_MS = 60_000
    /** The model-menu pane this bundle contributes. */
    const PRICE_PANE_KEY = 'tokenhub-price'

    /**
     * Host measurements this panel copies: the composer readouts' trigger
     * (`ContextMeter`) and the shared input/button metrics. Only theme tokens
     * are referenced, never literal colours.
     */
    const STYLES = [
      '@keyframes thu-spin{to{transform:rotate(360deg)}}',
      '.thu-trigger{display:inline-flex;align-items:center;gap:6px;flex:none;padding:1px 8px;',
      'border:none;border-radius:var(--dsw-radius-sm);background:transparent;',
      'color:var(--dsw-alias-label-tertiary);font:inherit;',
      'font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);font-weight:400;',
      'font-variant-numeric:tabular-nums;line-height:20px;white-space:nowrap;cursor:pointer}',
      '.thu-trigger:hover,.thu-trigger[aria-expanded="true"]{background:var(--dsw-alias-interactive-bg-hover);',
      'color:var(--dsw-alias-label-secondary)}',
      '.thu-trigger:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}',
      '.thu-dot{width:6px;height:6px;border-radius:50%;flex:none}',
      '.thu-reading{font-weight:500;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums}',
      '.thu-track{display:flex;width:32px;height:4px;border-radius:999px;flex:none;overflow:hidden;',
      'background:var(--dsw-alias-interactive-bg-hover)}',
      '.thu-fill{height:100%;border-radius:1px}',
      '.thu-chevron{display:inline-flex;transition:transform 120ms ease}',
      '.thu-panel{position:fixed;z-index:1100;box-sizing:border-box;',
      'width:min(300px,calc(100vw - 24px));padding:12px;border:0;border-radius:var(--dsw-radius-lg);',
      'background:var(--dsw-specific-menu,var(--dsw-alias-bg-overlay));',
      'backdrop-filter:var(--dsw-menu-backdrop-filter,none);',
      'box-shadow:var(--dsw-elevation-prominent,0 12px 32px rgb(0 0 0 / 14%));',
      'font-size:12px;line-height:20px;color:var(--dsw-alias-label-secondary);cursor:default;',
      'max-height:calc(100dvh - 24px);overflow-x:hidden;overflow-y:auto}',
      '.thu-head{display:flex;align-items:center;gap:6px}',
      '.thu-headline{color:var(--dsw-alias-label-tertiary)}',
      '.thu-strong{font-weight:500;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums}',
      '.thu-figures{margin-left:auto}',
      '.thu-bar{display:flex;margin:10px 0 12px;height:4px;border-radius:999px;overflow:hidden;',
      'background:var(--dsw-alias-interactive-bg-hover)}',
      '.thu-bar>span{height:100%;border-radius:1px}',
      '.thu-rows{margin:6px 0 0;padding:0}',
      '.thu-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:2px 0}',
      '.thu-row dt{color:var(--dsw-alias-label-secondary);min-width:0}',
      '.thu-row dd{margin:0;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary);text-align:right}',
      '.thu-rule{margin:8px 0;border-top:1px solid var(--dsw-alias-border-l1)}',
      '.thu-error{color:var(--dsw-alias-state-error-primary);line-height:18px}',
      '.thu-hint{color:var(--dsw-alias-label-tertiary);line-height:18px}',
      '.thu-foot{display:flex;align-items:center;gap:8px;margin-top:8px}',
      '.thu-ghost{border:none;background:transparent;color:var(--dsw-alias-brand-primary);font:inherit;',
      'font-size:12px;padding:0 4px;border-radius:var(--dsw-radius-sm);cursor:pointer}',
      '.thu-ghost:hover{background:var(--dsw-alias-interactive-bg-hover)}',
      '.thu-ghost:disabled{opacity:.4;cursor:not-allowed}',
      '.thu-form{display:flex;flex-direction:column;gap:6px}',
      '.thu-label{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}',
      '.thu-field{box-sizing:border-box;width:100%;height:28px;padding:0 8px;',
      'border:0.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-md);',
      'background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);',
      'font:inherit;font-size:12px}',
      '.thu-field::placeholder{color:var(--dsw-alias-label-tertiary)}',
      '.thu-field:focus{outline:none;border-color:var(--dsw-alias-state-business-primary)}',
      '.thu-primary{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:26px;',
      'padding:0 10px;border:none;border-radius:var(--dsw-radius-md);',
      'background:var(--dsw-alias-button-primary-fill);color:var(--dsw-alias-label-primary-foreground);',
      'font:inherit;font-size:12px;cursor:pointer}',
      '.thu-primary:disabled{opacity:.4;cursor:not-allowed}',
      '.thu-spin{animation:thu-spin 900ms linear infinite}',
      '.thu-menu-row{box-sizing:border-box;display:flex;width:100%;align-items:center;gap:8px;',
      'height:28px;padding:0 8px;border:none;border-radius:var(--dsw-radius-sm);background:transparent;',
      'color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;text-align:left;cursor:pointer}',
      '.thu-menu-row:hover,.thu-menu-row:focus-visible{background:var(--dsw-alias-interactive-bg-hover)}',
      '.thu-menu-row:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}',
      '.thu-menu-row:disabled{opacity:.4;cursor:not-allowed}',
      '.thu-menu-label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.thu-menu-value{flex:none;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}',
      '.thu-menu-chevron{flex:none;color:var(--dsw-alias-label-tertiary);font-size:12px}',
      // The host caps a detail pane at 240px and scrolls it inside its own `.groups`, which
      // leaves about 200px here. Header labels and prices therefore live in ONE grid with
      // no column gap, so every price column is exactly as wide as its widest number and
      // the labels sit over their own columns. Sticky cells tile the full width and paint
      // the translucent menu fill over an opaque base, otherwise scrolled rows show through.
      '.thu-pane{box-sizing:border-box;display:flex;flex-direction:column;width:100%;padding:0 8px;',
      'font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
      '.thu-pane-table{display:grid;grid-template-columns:minmax(0,1fr) max-content max-content max-content;',
      'column-gap:0;align-items:baseline;padding-bottom:2px}',
      '.thu-pane-headline,.thu-pane-col,.thu-pane-foot{background-color:var(--dsw-alias-bg-layer-2,#fff);',
      'background-image:linear-gradient(var(--dsw-specific-menu,transparent),var(--dsw-specific-menu,transparent))}',
      '.thu-pane-headline{position:sticky;top:0;z-index:3;grid-column:1 / -1;display:flex;align-items:center;',
      'gap:6px;min-width:0;padding:8px 0 2px;line-height:20px}',
      '.thu-pane-title{min-width:0;font-weight:500;color:var(--dsw-alias-label-primary);',
      'overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.thu-pane-band{flex:none;margin-left:auto;padding:0 6px;border-radius:999px;font-size:11px;',
      'line-height:16px;white-space:nowrap;color:var(--dsw-alias-label-secondary);',
      'background:var(--dsw-alias-interactive-bg-hover)}',
      // `top:30px` is the headline's own height (8 + 20 + 2), so the labels park right under it.
      '.thu-pane-col{position:sticky;top:30px;z-index:2;align-self:stretch;padding:0 0 4px 6px;text-align:right;',
      'font-size:11px;line-height:15px;color:var(--dsw-alias-label-tertiary);',
      'border-bottom:1px solid var(--dsw-alias-border-l1)}',
      '.thu-price-row{display:contents}',
      '.thu-price-name{min-width:0;padding:2px 6px 2px 0;overflow-wrap:break-word}',
      '.thu-price-num,.thu-price-flat{padding:2px 0 2px 6px;text-align:right;white-space:nowrap;font-size:11px;',
      'line-height:16px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary)}',
      '.thu-price-flat{grid-column:2 / -1}',
      '.thu-price-tag{margin-right:4px;color:var(--dsw-alias-label-tertiary)}',
      '.thu-price-none,.thu-price-row[data-unknown="true"] .thu-price-name{color:var(--dsw-alias-label-tertiary)}',
      '.thu-price-note{grid-column:1 / -1;padding:4px 0;color:var(--dsw-alias-label-tertiary);line-height:17px}',
      '.thu-pane-foot{position:sticky;bottom:0;z-index:2;margin:0 -8px;padding:5px 8px 4px;',
      'border-top:1px solid var(--dsw-alias-border-l1);font-size:11px;line-height:15px;',
      'color:var(--dsw-alias-label-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    ].join('')

    const DICTIONARIES = {
      en: {
        label: 'TokenHub',
        loading: 'Loading…',
        unavailable: 'Usage unavailable',
        retry: 'Retry',
        configure: 'Add keys',
        notConfigured: 'no keys',
        used: 'Used',
        remaining: 'Remaining',
        details: 'TokenHub plan details',
        refresh: 'Refresh',
        expand: 'Show plan usage',
        collapse: 'Hide plan usage',
        status: 'Status',
        cycle: 'Cycle',
        cycleValue: '{current} of {total}',
        creditsUsed: 'Used credits',
        creditsRemaining: 'Remaining credits',
        inputTokens: 'Input tokens',
        outputTokens: 'Output tokens',
        cachedTokens: 'Cached tokens',
        expiresAt: 'Expires',
        periodEnd: 'Cycle ends',
        region: 'Region',
        updated: 'Updated {time}',
        stale: 'Stale — last read {time}',
        credentialsTitle: 'Tencent Cloud API keys',
        credentialsHint: 'A CAM sub-account key with QcloudTokenHubReadOnlyAccess (console.cloud.tencent.com/cam/capi).',
        secretId: 'SecretId',
        secretKey: 'SecretKey',
        secretIdPlaceholder: 'AKID…',
        secretKeyPlaceholder: 'Secret key',
        save: 'Save',
        saving: 'Saving…',
        saved: 'Saved',
        missingFields: 'Missing {fields}',
        emptyInput: 'Fill in both SecretId and SecretKey.',
        errorCredential: 'These keys were rejected. Check them and save again.',
        errorPermission: 'These keys lack TokenHub read permission (QcloudTokenHubReadOnlyAccess).',
        errorTimeout: 'The Tencent Cloud API did not answer in time. Retry.',
        errorNetwork: 'Cannot reach tokenhub.tencentcloudapi.com: {detail}',
        errorSign: 'Could not sign the request: {detail}',
        errorService: 'Tencent Cloud returned a temporary error ({detail}).',
        errorGeneric: 'Tencent Cloud returned {code}: {detail}',
        errorStore: 'This profile has no writable credential store.',
        errorSave: 'Could not save the keys: {detail}',
        errorCrossSite: 'The request was refused as cross-site.',
        errorRequest: 'That request was not understood.',
        errorRegion: 'No supported TokenHub region (Guangzhou or Singapore) answered.',
        statusActive: 'Active',
        statusProcessing: 'Processing',
        statusFailed: 'Creation failed',
        statusIsolated: 'Isolated (unpaid)',
        statusDestroyed: 'Destroyed',
        statusUsedUp: 'Credits used up',
        statusStopped: 'Stopped',
        statusUnpurchased: 'Not purchased',
        priceMenuLabel: 'TokenHub prices',
        priceTitle: 'TokenHub credit prices',
        priceUnit: 'credits per 1M tokens',
        priceSeparator: '｜',
        priceFlatShort: 'flat',
        priceInShort: 'in',
        priceOutShort: 'out',
        pricePerMillion: 'per 1M tokens',
        priceMoney: 'In yuan',
        priceMoneyUnit: 'yuan per 1M tokens',
        priceMoneyRate: '20 credits = ¥1',
        pricePlanTotal: 'your plan {credits} credits',
        priceFlat: 'flat rate',
        pricePromoNote: 'limited-time prices',
        priceListPrice: 'list price',
        priceCacheShort: 'cache',
        pricePeak: 'peak hours',
        priceOffPeak: 'off-peak',
        priceTierUnknown: 'plan tier unknown',
        priceCurrentModel: 'Current model',
        priceRate: 'Rate (in｜out｜cache)',
        priceSessionCredits: 'This session',
        priceCredits: 'credits',
        priceSessionCalls: '{calls} calls',
        priceSource: 'Official table {date}',
        priceHint: 'Select a model to see its credit price here.',
        priceOpen: 'Open the credit price list',
        priceNoPrice: 'no price',
      },
      zh: {
        label: 'TokenHub',
        loading: '读取中…',
        unavailable: '读取失败',
        retry: '重试',
        configure: '配置密钥',
        notConfigured: '未配置密钥',
        used: '已用',
        remaining: '剩余',
        details: 'TokenHub 套餐详情',
        refresh: '刷新',
        expand: '展开套餐用量',
        collapse: '收起套餐用量',
        status: '状态',
        cycle: '周期',
        cycleValue: '第 {current} / {total} 期',
        creditsUsed: '已用积分',
        creditsRemaining: '剩余积分',
        inputTokens: '输入 token',
        outputTokens: '输出 token',
        cachedTokens: '缓存命中 token',
        expiresAt: '到期时间',
        periodEnd: '本周期到期',
        region: '区域',
        updated: '更新于 {time}',
        stale: '旧数据 · {time}',
        credentialsTitle: '腾讯云 API 密钥',
        credentialsHint: '需要一个带 QcloudTokenHubReadOnlyAccess 权限的 CAM 子账号密钥。',
        secretId: 'SecretId',
        secretKey: 'SecretKey',
        secretIdPlaceholder: 'AKID…',
        secretKeyPlaceholder: '密钥',
        save: '保存',
        saving: '保存中…',
        saved: '已保存',
        missingFields: '缺少 {fields}',
        emptyInput: 'SecretId 和 SecretKey 都要填写。',
        errorCredential: '这组密钥被拒绝，请检查后重新保存。',
        errorPermission: '这组密钥没有 TokenHub 读取权限（QcloudTokenHubReadOnlyAccess）。',
        errorTimeout: '腾讯云接口超时，请重试。',
        errorNetwork: '无法连接 tokenhub.tencentcloudapi.com：{detail}',
        errorSign: '请求签名失败：{detail}',
        errorService: '腾讯云返回临时错误（{detail}）。',
        errorGeneric: '腾讯云返回 {code}：{detail}',
        errorStore: '当前 profile 没有可写的凭据存储。',
        errorSave: '保存密钥失败：{detail}',
        errorCrossSite: '跨站请求被拒绝。',
        errorRequest: '请求无法识别。',
        errorRegion: '该账号在广州 / 新加坡都没有返回套餐数据。',
        statusActive: '生效中',
        statusProcessing: '处理中',
        statusFailed: '创建失败',
        statusIsolated: '隔离/欠费',
        statusDestroyed: '已销毁',
        statusUsedUp: '额度用尽',
        statusStopped: '已停止',
        statusUnpurchased: '未购买',
        priceMenuLabel: 'TokenHub 价格',
        priceTitle: 'TokenHub 积分抵扣价',
        priceUnit: '每百万 tokens 积分',
        priceSeparator: '｜',
        priceFlatShort: '统一',
        priceInShort: '入',
        priceOutShort: '出',
        pricePerMillion: '每百万 tokens',
        priceMoney: '折合金额',
        priceMoneyUnit: '元 · 每百万 tokens',
        priceMoneyRate: '20 积分 = 1 元',
        pricePlanTotal: '本档 {credits} 积分',
        priceFlat: '统一计价',
        pricePromoNote: '限时优惠价',
        priceListPrice: '刊例价',
        priceCacheShort: '缓存',
        pricePeak: '高峰时段',
        priceOffPeak: '空闲时段',
        priceTierUnknown: '套餐档位未知',
        priceCurrentModel: '当前模型',
        priceRate: '当前单价（入｜出｜缓存）',
        priceSessionCredits: '本会话',
        priceCredits: '积分',
        priceSessionCalls: '{calls} 次调用',
        priceSource: '官方价目 {date}',
        priceHint: '选择模型后，这里显示它的积分价。',
        priceOpen: '打开积分价目表',
        priceNoPrice: '无价目',
      },
    }

    const STATUS_KEYS = {
      active: 'statusActive',
      processing: 'statusProcessing',
      failed: 'statusFailed',
      isolated: 'statusIsolated',
      destroyed: 'statusDestroyed',
      used_up: 'statusUsedUp',
      stopped: 'statusStopped',
      unpurchased: 'statusUnpurchased',
    }

    const TONE_FILL = {
      success: 'var(--dsw-alias-state-success-primary)',
      warn: 'var(--dsw-alias-state-warn-primary)',
      error: 'var(--dsw-alias-state-error-primary)',
      idle: 'var(--dsw-alias-state-idle-primary)',
    }

    const CREDENTIAL_ERROR_CODES = new Set([
      'AuthFailure.SecretIdNotFound',
      'AuthFailure.SignatureFailure',
      'AuthFailure.ExpiredCredential',
      'InvalidCredential',
      'UnauthorizedOperation',
      'AuthFailure.UnauthorizedOperation',
    ])

    /** Whether a locale id selects Chinese formatting (accepts `zh`, `zh-CN`, `zh-Hans`, …). */
    function isChinese(locale) {
      return /^zh/i.test(String(locale))
    }

    function numberFormat(locale, options) {
      try {
        return new Intl.NumberFormat(isChinese(locale) ? 'zh-CN' : undefined, options)
      } catch {
        return new Intl.NumberFormat(undefined, options)
      }
    }

    function formatCount(value, locale) {
      const number = Number(value)
      if (!Number.isFinite(number)) return '—'
      return numberFormat(locale).format(Math.round(number))
    }

    function formatCompact(value, locale) {
      const number = Number(value)
      if (!Number.isFinite(number)) return '—'
      if (Math.abs(number) < 10000) return formatCount(number, locale)
      return numberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(number)
    }

    function formatPercent(value) {
      if (value === null || value === undefined) return '—'
      const percent = Number(value)
      if (!Number.isFinite(percent)) return '—'
      if (percent > 0 && percent < 0.1) return '<0.1'
      return percent < 10 ? percent.toFixed(1) : percent.toFixed(0)
    }

    function formatTime(value, locale, options) {
      if (typeof value !== 'string' || value === '') return '—'
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return value
      const short = options !== undefined && options.short === true
      try {
        return new Intl.DateTimeFormat(isChinese(locale) ? 'zh-CN' : undefined, {
          ...(short ? {} : { year: 'numeric' }),
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        }).format(date)
      } catch {
        return value
      }
    }

    function toneFor(percent) {
      if (percent === null || percent === undefined) return 'idle'
      if (percent >= 90) return 'error'
      if (percent >= 70) return 'warn'
      return 'success'
    }

    /** One credit rate, trimmed: `60`, `8.8`, `0.352`. */
    function formatRate(value) {
      const number = Number(value)
      if (!Number.isFinite(number)) return '—'
      if (number === 0) return '0'
      if (Math.abs(number) >= 100) return String(Math.round(number * 10) / 10).replace(/\.0$/, '')
      return String(Math.round(number * 1000) / 1000)
    }

    /** 1 积分 = 0.05 元 in every 刊例价 column of the official table. */
    const CREDITS_PER_YUAN = 20

    function hasRate(price) {
      return price !== null && typeof price === 'object' && price.found === true
        && price.available !== false
    }

    /**
     * One compact reading for every surface: `8.8｜35.2｜0.352` — 输入、输出、缓存命中
     * in that order, separated by `priceSeparator` with no per-number labels; the legend
     * `入｜出｜缓存` spells out the order once. A flat-priced model is a single number,
     * because one price covers every token type.
     */
    function rowRate(price, t) {
      if (!hasRate(price)) return ''
      if (price.mode === 'flat') return formatRate(price.flat)
      const parts = [formatRate(price.input), formatRate(price.output)]
      if (Number(price.cacheRead) > 0) parts.push(formatRate(price.cacheRead))
      return parts.join(t('priceSeparator'))
    }

    /** 元 per million tokens, so the same price is readable as money. */
    function formatYuan(credits) {
      const number = Number(credits)
      if (!Number.isFinite(number)) return '—'
      return String(Math.round((number / CREDITS_PER_YUAN) * 100) / 100)
    }

    function moneyText(price, t) {
      if (!hasRate(price)) return ''
      if (price.mode === 'flat') return formatYuan(price.flat)
      return [formatYuan(price.input), formatYuan(price.output)].join(t('priceSeparator'))
    }

    /** The row tooltip: the full rate, cache line, and the 刊例价 behind a promo. */
    function priceTooltip(model, t) {
      const parts = []
      if (model.mode === 'flat') {
        parts.push(`${t('priceFlat')} ${formatRate(model.flat)}`)
      } else {
        parts.push(`${t('priceInShort')} ${formatRate(model.input)}`)
        parts.push(`${t('priceOutShort')} ${formatRate(model.output)}`)
        if (Number(model.cacheRead) > 0) parts.push(`${t('priceCacheShort')} ${formatRate(model.cacheRead)}`)
      }
      if (model.priced === 'promo' && model.list !== null && typeof model.list === 'object') {
        const list = model.mode === 'flat'
          ? formatRate(model.flatList)
          : `${formatRate(model.list.input)} / ${formatRate(model.list.output)}`
        parts.push(`${t('priceListPrice')} ${list}`)
      }
      const money = moneyText(model, t)
      if (money !== '') parts.push(`${t('priceMoney')} ¥${money}`)
      const line = `${model.name ?? model.id} · ${parts.join(' · ')}（${t('pricePerMillion')}）`
      return typeof model.note === 'string' && model.note !== '' ? `${line}\n${model.note}` : line
    }

    function cssAttribute(text) {
      return String(text).replace(/\\/g, '\\\\').replace(/"/g, '\\"')
    }

    function cssText(text) {
      return String(text).replace(/\\/g, '\\\\').replace(/"/g, '\\"')
    }

    /**
     * The per-model price on the model label is a stylesheet, not a component.
     *
     * `conversation.input.model.label` is a `single` slot that *replaces* the selector's
     * own label, so occupying it means re-drawing the name and the catalog badge and
     * losing the selector's ellipsis and badge ordering. The model selector instead
     * documents `data-provider-id`/`data-model-id` on that label for style-only
     * contributions, in all three placements (trigger, menu value, option row). One
     * `::after` rule per priced model therefore shows the price beside every model name
     * without touching the selector's markup, focus, search or click handling.
     */
    function badgeCss(payload, fallbackProviderId, t) {
      if (payload === null || typeof payload !== 'object') return ''
      const providerId = typeof payload.providerId === 'string' && payload.providerId !== ''
        ? payload.providerId
        : fallbackProviderId
      const models = Array.isArray(payload.catalogIds) && payload.catalogIds.length > 0
        ? payload.models.filter(model => payload.catalogIds.includes(model.id))
        : payload.models
      const rows = []
      for (const model of models) {
        if (model === null || typeof model !== 'object' || typeof model.id !== 'string') continue
        const text = rowRate(model, t)
        if (text === '') continue
        rows.push(`[data-provider-id="${cssAttribute(providerId)}"][data-model-id="${cssAttribute(model.id)}"]::after{`
          + `content:" ${cssText(text)}"}`)
      }
      if (rows.length === 0) return ''
      return [
        `[data-provider-id="${cssAttribute(providerId)}"][data-model-id]::after{`,
        'margin-left:2px;font-size:.92em;font-weight:400;',
        'color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums;white-space:nowrap}',
        ...rows,
      ].join('\n')
    }

    function writeBadgeCss(css) {
      if (typeof document === 'undefined' || document.head === null) return
      let node = document.getElementById(BADGE_STYLE_ID)
      if (css === '') {
        if (node !== null && node.parentNode !== null) node.parentNode.removeChild(node)
        return
      }
      if (node === null) {
        node = document.createElement('style')
        node.id = BADGE_STYLE_ID
        node.setAttribute('data-tokenhub-usage', 'model-prices')
        document.head.appendChild(node)
      }
      if (node.textContent !== css) node.textContent = css
    }

    function removeBadgeCss() {
      if (typeof document === 'undefined') return
      const node = document.getElementById(BADGE_STYLE_ID)
      if (node !== null && node.parentNode !== null) node.parentNode.removeChild(node)
    }

    /**
     * One shared price read for the whole page: the badge stylesheet, the model-menu row
     * and the plan popover all render from it, so a change of plan tier or of the peak
     * band reaches every surface on the next refresh.
     */
    function createPriceHub() {
      let state = { payload: null, error: null, at: 0 }
      const listeners = new Set()
      return {
        get: () => state,
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        publish(next) {
          state = next
          for (const listener of [...listeners]) {
            try {
              listener()
            } catch (error) {
              console.error('tokenhub-usage: price listener failed', error)
            }
          }
        },
      }
    }

    function usePriceHub(hub) {
      return React.useSyncExternalStore(
        React.useCallback(listener => (hub !== null ? hub.subscribe(listener) : () => {}), [hub]),
        React.useCallback(() => (hub !== null ? hub.get() : null), [hub]),
      )
    }

    /** Whether any listed model actually changes price with the peak band. */
    function bandMatters(payload) {
      if (payload === null || typeof payload !== 'object' || !Array.isArray(payload.models)) return false
      const catalog = Array.isArray(payload.catalogIds) && payload.catalogIds.length > 0
        ? payload.catalogIds
        : null
      return payload.models.some(model => model !== null && typeof model === 'object'
        && model.showsBand === true
        && (catalog === null || catalog.includes(model.id)))
    }

    /** The price state a hub publishes; a hub-less render keeps a stable empty shape. */
    function hubPayload(hub) {
      const state = usePriceHub(hub)
      return state !== null && state.payload !== null && typeof state.payload === 'object'
        ? state.payload
        : null
    }

    function describeFailure(payload, t) {
      const code = typeof payload.errorCode === 'string' ? payload.errorCode : null
      const detail = typeof payload.errorDetail === 'string' ? payload.errorDetail : ''
      if (code === null) return t('unavailable')
      if (CREDENTIAL_ERROR_CODES.has(code)) {
        return code === 'UnauthorizedOperation' || code === 'AuthFailure.UnauthorizedOperation'
          ? t('errorPermission')
          : t('errorCredential')
      }
      if (code === 'Timeout') return t('errorTimeout')
      if (code === 'NetworkError') return t('errorNetwork', { detail })
      if (code === 'SignError') return t('errorSign', { detail })
      if (code === 'FailedOperation' || code === 'InternalError') return t('errorService', { detail })
      if (code === 'NoRegion') return t('errorRegion')
      return t('errorGeneric', { code, detail: detail !== '' ? detail : '—' })
    }

    function describeSaveFailure(body, t) {
      const code = body !== null && typeof body.errorCode === 'string' ? body.errorCode : null
      const detail = body !== null && typeof body.error === 'string' ? body.error : ''
      if (code === 'EmptyValue') return t('emptyInput')
      if (code === 'StoreUnavailable') return t('errorStore')
      if (code === 'SaveFailed') return t('errorSave', { detail })
      if (code === 'CrossSite') return t('errorCrossSite')
      if (code === 'BadRequest' || code === 'UnknownField') return t('errorRequest')
      return detail !== '' ? detail : t('unavailable')
    }

    /** Browser-derived dictionary for the case where the Host locale service is absent. */
    function fallbackDictionary() {
      try {
        return /^zh/i.test(navigator.language) ? DICTIONARIES.zh : DICTIONARIES.en
      } catch {
        return DICTIONARIES.en
      }
    }

    /** Browser-derived locale id, matching {@link fallbackDictionary}. */
    function fallbackLocaleId() {
      try {
        return typeof navigator.language === 'string' && navigator.language !== '' ? navigator.language : 'en'
      } catch {
        return 'en'
      }
    }

    function interpolate(template, params) {
      if (params === undefined) return template
      return template.replace(/\{(\w+)\}/g, (match, key) => (
        params[key] === undefined ? match : String(params[key])
      ))
    }

    /**
     * Translate within this bundle's namespace. The Host locale service owns the
     * active language and the registered dictionaries; this fallback keeps real
     * text on screen instead of raw keys if the service is ever late or missing.
     * @param locale - the Client locale service, when available.
     * @returns a `t(key, params)` function.
     */
    function createTranslate(locale) {
      if (locale !== undefined && locale !== null) {
        try {
          return locale.bind(NAMESPACE)
        } catch (error) {
          console.error('tokenhub-usage: locale bind failed', error)
        }
      }
      const dictionary = fallbackDictionary()
      return (key, params) => interpolate(dictionary[key] ?? DICTIONARIES.en[key] ?? key, params)
    }

    function Chevron({ open }) {
      return h('span', { className: 'thu-chevron', style: open ? { transform: 'rotate(180deg)' } : undefined },
        h('svg', { width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
          h('path', {
            d: 'M4 6l4 4 4-4',
            stroke: 'currentColor',
            strokeWidth: 1.4,
            strokeLinecap: 'round',
            strokeLinejoin: 'round',
          })))
    }

    function Row({ label, value }) {
      return h('div', { className: 'thu-row' },
        h('dt', null, label),
        h('dd', null, value))
    }

    /**
     * The root-menu row the model selector appends below the model and effort rows.
     * A `list` slot with a `menuitem` button; opening the pane is the menu owner's
     * `openPane`, and `data-model-menu-pane` must name the keyed pane this bundle
     * registers at {@link PRICE_PANE_KEY}.
     */
    function PriceMenuRow(props) {
      const t = props.t
      const hub = props.priceHub ?? null
      const payload = hubPayload(hub)
      const locked = props.locked === true
      const openPane = typeof props.openPane === 'function' ? props.openPane : null
      const band = payload !== null && typeof payload.band === 'string' ? payload.band : null
      const value = band === null || !bandMatters(payload)
        ? t('priceUnit')
        : band === 'peak'
          ? t('pricePeak')
          : t('priceOffPeak')
      return h('button', {
        type: 'button',
        role: 'menuitem',
        className: 'thu-menu-row',
        'data-model-menu-pane': PRICE_PANE_KEY,
        disabled: locked || openPane === null,
        title: openPane === null ? t('priceTitle') : t('priceOpen'),
        onClick: (event) => {
          event.preventDefault()
          if (openPane === null) return
          openPane({ key: PRICE_PANE_KEY, title: t('priceTitle') })
        },
      },
      h('span', { className: 'thu-menu-label' }, t('priceMenuLabel')),
      h('span', { className: 'thu-menu-value' }, value),
      h('span', { className: 'thu-menu-chevron', 'aria-hidden': true }, '›'))
    }

    /**
     * The keyed detail pane: the models the routed provider advertises, each with the
     * credit price in force right now.
     *
     * The host caps a detail pane at 240px, so a row is a name plus three right-aligned
     * numbers under their own header labels (入 / 出 / 缓存). The columns line up down
     * the list, which is what makes one price comparable across models without reading
     * every row. Long names wrap instead of truncating: an ellipsis would cut the version
     * suffix that tells two DeepSeek rows apart. A flat-priced model has one price for
     * every token type, so it shows one number tagged `统一`.
     */
    function PricePane(props) {
      const t = props.t
      const hub = props.priceHub ?? null
      const payload = hubPayload(hub)
      const models = payload !== null && Array.isArray(payload.models) ? payload.models : []
      const catalogIds = payload !== null && Array.isArray(payload.catalogIds) && payload.catalogIds.length > 0
        ? payload.catalogIds
        : null
      // The picker's own order, so a model sits in the same place here as in the menu behind.
      const listed = catalogIds === null
        ? models
        : catalogIds
          .map(id => models.find(model => model !== null && typeof model === 'object' && model.id === id))
          .filter(model => model !== undefined)
      const band = payload !== null && typeof payload.band === 'string' ? payload.band : null
      const plan = payload !== null && payload.plan !== null && typeof payload.plan === 'object' ? payload.plan : null
      const promoCount = listed.filter(model => model.priced === 'promo' && hasRate(model)).length

      const source = payload !== null && typeof payload.updated === 'string'
        ? t('priceSource', { date: payload.updated })
        : null
      const head = [
        h('div', { className: 'thu-pane-headline', key: 'head', title: source ?? undefined },
          h('span', { className: 'thu-pane-title' }, t('priceUnit')),
          band === null || !bandMatters(payload)
            ? null
            : h('span', { className: 'thu-pane-band' }, band === 'peak' ? t('pricePeak') : t('priceOffPeak'))),
        h('span', { className: 'thu-pane-col', key: 'col-name' }),
        h('span', { className: 'thu-pane-col', key: 'col-in' }, t('priceInShort')),
        h('span', { className: 'thu-pane-col', key: 'col-out' }, t('priceOutShort')),
        h('span', { className: 'thu-pane-col', key: 'col-cache' }, t('priceCacheShort')),
      ]

      const items = []
      if (listed.length === 0) {
        items.push(h('div', { className: 'thu-price-note', key: 'empty' }, t('priceHint')))
      }
      for (const model of listed) {
        const key = typeof model.id === 'string' ? model.id : String(items.length)
        const name = typeof model.name === 'string' ? model.name : String(model.id)
        const known = hasRate(model)
        const flat = model.mode === 'flat'
        const tip = known ? priceTooltip(model, t) : undefined
        if (flat || !known) {
          items.push(h('div', { className: 'thu-price-row', key, 'data-unknown': !known },
            h('span', { className: 'thu-price-name', title: name }, name),
            h('span', {
              className: known ? 'thu-price-flat' : 'thu-price-flat thu-price-none',
              title: tip,
            }, known
              ? [h('span', { className: 'thu-price-tag', key: 'tag' }, t('priceFlatShort')), formatRate(model.flat)]
              : (flat ? t('priceTierUnknown') : t('priceNoPrice')))))
          continue
        }
        items.push(h('div', { className: 'thu-price-row', key },
          h('span', { className: 'thu-price-name', title: name }, name),
          h('span', { className: 'thu-price-num', title: tip }, formatRate(model.input)),
          h('span', { className: 'thu-price-num', title: tip }, formatRate(model.output)),
          // A model that prices no cache hits has no number to show here, not a zero.
          h('span', {
            className: Number(model.cacheRead) > 0 ? 'thu-price-num' : 'thu-price-num thu-price-none',
            title: tip,
          }, Number(model.cacheRead) > 0 ? formatRate(model.cacheRead) : '—')))
      }

      // One quiet line: what kind of price this is, and the plan it is spent from. The
      // yuan rate and the snapshot date are in the tooltips, where they do not crowd it.
      const foot = []
      if (promoCount > 0) foot.push(t('pricePromoNote'))
      if (plan !== null && Number(plan.totalCredits) > 0) {
        foot.push(t('pricePlanTotal', { credits: formatCount(plan.totalCredits, undefined) }))
      }
      const footText = foot.length > 0 ? foot.join(' · ') : t('priceMoneyRate')
      const footTip = [footText, t('priceMoneyRate'), source].filter(part => part !== null).join(' · ')

      return h('div', { className: 'thu-pane' },
        h('div', { className: 'thu-pane-table', key: 'table' }, [...head, ...items]),
        h('div', { className: 'thu-pane-foot', key: 'foot', title: footTip }, footText))
    }

    function UsageView(props) {
      const t = props.t
      const localeService = props.localeService ?? null
      // Re-render when the Host switches language; the formatters read the id at render time.
      const locale = React.useSyncExternalStore(
        React.useCallback(
          listener => (localeService !== null ? localeService.subscribe(listener) : () => {}),
          [localeService],
        ),
        React.useCallback(
          () => (localeService !== null ? String(localeService.getSnapshot().active) : fallbackLocaleId()),
          [localeService],
        ),
      )
      const Portal = typeof props.useDocumentPortal === 'function' ? props.useDocumentPortal() : null
      const priceHub = props.priceHub ?? null
      const priceState = usePriceHub(priceHub)
      const prices = priceState !== null && priceState.payload !== null && typeof priceState.payload === 'object'
        ? priceState.payload
        : null
      const sessionId = typeof props.sessionId === 'string' && props.sessionId !== '' ? props.sessionId : null

      const [payload, setPayload] = React.useState(null)
      const [status, setStatus] = React.useState('loading')
      const [error, setError] = React.useState(null)
      const [open, setOpen] = React.useState(false)
      const [draftId, setDraftId] = React.useState('')
      const [draftKey, setDraftKey] = React.useState('')
      const [saveState, setSaveState] = React.useState(null)
      const [busy, setBusy] = React.useState(true)
      const [anchor, setAnchor] = React.useState(null)
      const [sessionCost, setSessionCost] = React.useState(null)
      const mounted = React.useRef(true)
      const rootRef = React.useRef(null)
      const panelRef = React.useRef(null)
      const idInput = React.useRef(null)

      React.useEffect(() => () => { mounted.current = false }, [])

      const load = React.useCallback(async (force) => {
        if (mounted.current) setBusy(true)
        try {
          const response = await fetch(`${ROUTE}${force ? '?force=1' : ''}`, {
            headers: { accept: 'application/json' },
            credentials: 'same-origin',
          })
          const body = await response.json().catch(() => null)
          if (!response.ok || body === null || body.ok !== true) {
            throw new Error(body && typeof body.error === 'string' ? body.error : `HTTP ${response.status}`)
          }
          if (!mounted.current) return
          setPayload(body.payload)
          setStatus('ready')
          setError(null)
        } catch (failure) {
          if (!mounted.current) return
          setStatus('error')
          setError(failure instanceof Error ? failure.message : String(failure))
        } finally {
          if (mounted.current) setBusy(false)
        }
      }, [])

      React.useEffect(() => { void load(false) }, [load])

      const refreshMs = (Math.max(15, Number(payload && payload.refreshSeconds) || 60) + 3) * 1000
      React.useEffect(() => {
        const id = setInterval(() => { void load(false) }, refreshMs)
        return () => clearInterval(id)
      }, [refreshMs, load])

      // Session credits are folded from the Session's own log on the Host, so this read
      // follows the plan panel's interval instead of duplicating the log in the browser.
      const loadSession = React.useCallback(async () => {
        if (sessionId === null) return
        try {
          const response = await fetch(`${SESSION_ROUTE}?id=${encodeURIComponent(sessionId)}`, {
            headers: { accept: 'application/json' },
            credentials: 'same-origin',
          })
          const body = await response.json().catch(() => null)
          if (!mounted.current) return
          setSessionCost(body !== null && body.ok === true ? body : null)
        } catch {
          if (mounted.current) setSessionCost(null)
        }
      }, [sessionId])

      React.useEffect(() => { void loadSession() }, [loadSession])

      React.useEffect(() => {
        if (sessionId === null) return
        const id = setInterval(() => { void loadSession() }, refreshMs)
        return () => clearInterval(id)
      }, [sessionId, refreshMs, loadSession])

      React.useEffect(() => {
        if (saveState === null || saveState.status !== 'saved') return
        const id = setTimeout(() => { if (mounted.current) setSaveState(null) }, SAVED_VISIBLE_MS)
        return () => clearTimeout(id)
      }, [saveState])

      const usage = payload && payload.usage ? payload.usage : null
      const notConfigured = payload !== null && payload.configured === false
      const hostError = payload !== null && payload.ok === false && !notConfigured
        ? describeFailure(payload, t)
        : null
      const failing = status === 'error' || hostError !== null
      const keyRejected = payload !== null && payload.ok === false
        && CREDENTIAL_ERROR_CODES.has(payload.errorCode)
      const showForm = notConfigured || keyRejected
      const percent = usage ? usage.usedPercent : null
      const tone = failing ? 'error' : toneFor(percent)
      const reading = percent === null ? '—' : `${formatPercent(percent)}%`

      // The Session's next request, as the Host resolved it, and that model's price.
      const current = sessionCost !== null && sessionCost.current !== null
        && typeof sessionCost.current === 'object'
        ? sessionCost.current
        : null
      const currentPrice = current !== null && current.price !== null && typeof current.price === 'object'
        ? current.price
        : null
      const currentName = currentPrice !== null && typeof currentPrice.name === 'string'
        ? currentPrice.name
        : current !== null && typeof current.model === 'string'
          ? current.model
          : null
      const currentRateText = currentPrice === null ? '' : rowRate(currentPrice, t)
      const currentMoneyText = currentPrice === null ? '' : moneyText(currentPrice, t)

      React.useEffect(() => {
        if (!open || !showForm) return
        const node = idInput.current
        if (node !== null && typeof node.focus === 'function') node.focus()
      }, [open, showForm])

      // Panel geometry follows the trigger, clamped to the window.
      React.useEffect(() => {
        if (!open) return
        const measure = () => {
          const node = rootRef.current
          if (node === null || typeof node.getBoundingClientRect !== 'function') return
          const rect = node.getBoundingClientRect()
          setAnchor({ left: rect.left, top: rect.top })
        }
        measure()
        window.addEventListener('resize', measure)
        window.addEventListener('scroll', measure, true)
        return () => {
          window.removeEventListener('resize', measure)
          window.removeEventListener('scroll', measure, true)
        }
      }, [open])

      // The host's `useDismissOnOutsidePointer` semantics, copied so the panel
      // never fights the composer for a click.
      React.useEffect(() => {
        if (!open) return
        const closeOutside = (event) => {
          const target = event.target
          if (!(target instanceof Node)) return
          if (rootRef.current !== null && rootRef.current.contains(target)) return
          if (panelRef.current !== null && panelRef.current.contains(target)) return
          setOpen(false)
        }
        document.addEventListener('pointerdown', closeOutside)
        return () => { document.removeEventListener('pointerdown', closeOutside) }
      }, [open])

      async function save() {
        const secretId = draftId.trim()
        const secretKey = draftKey.trim()
        if (secretId === '' || secretKey === '') {
          setSaveState({ status: 'error', message: t('emptyInput') })
          return
        }
        setSaveState({ status: 'saving' })
        try {
          const response = await fetch(`${ROUTE}/secrets`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ secretId, secretKey }),
          })
          const body = await response.json().catch(() => null)
          if (!response.ok || body === null || body.ok !== true) {
            throw new Error(response.ok && body === null ? `HTTP ${response.status}` : describeSaveFailure(body, t))
          }
          if (!mounted.current) return
          setPayload(body.payload)
          setStatus('ready')
          setError(null)
          setDraftId('')
          setDraftKey('')
          setSaveState({ status: 'saved' })
        } catch (failure) {
          if (!mounted.current) return
          setSaveState({
            status: 'error',
            message: failure instanceof Error ? failure.message : String(failure),
          })
        }
      }

      function renderTrigger() {
        if (failing) {
          return h(React.Fragment, null,
            h('span', null, t('unavailable')),
            h('span', { className: 'thu-strong' }, t('retry')))
        }
        if (status === 'loading' && payload === null) {
          return h('span', null, t('loading'))
        }
        if (notConfigured) {
          return h(React.Fragment, null,
            h('span', null, t('notConfigured')),
            h('span', { className: 'thu-strong' }, t('configure')))
        }
        if (usage === null) return h('span', null, t('unavailable'))
        return h(React.Fragment, null,
          h('span', { className: 'thu-reading' }, `${t('used')} ${reading}`),
          h('span', {
            className: 'thu-track',
            role: 'progressbar',
            'aria-label': `${t('used')} ${reading}`,
            'aria-valuenow': percent === null ? undefined : Math.round(percent),
            'aria-valuemin': 0,
            'aria-valuemax': 100,
          }, h('span', {
            className: 'thu-fill',
            style: { width: `${percent === null ? 0 : Math.max(percent, percent > 0 ? 3 : 0)}%`, background: TONE_FILL[tone] },
          })),
          h('span', null, `${t('remaining')} ${formatCompact(usage.remaining, locale)}`))
      }

      function renderRows() {
        if (usage === null) return null
        const cycleLabel = usage.currentCycle !== null && usage.totalCycles !== null
          ? t('cycleValue', { current: usage.currentCycle, total: usage.totalCycles })
          : '—'
        const statusLabel = typeof usage.packageStatus === 'string' && STATUS_KEYS[usage.packageStatus] !== undefined
          ? t(STATUS_KEYS[usage.packageStatus])
          : (usage.packageStatus ?? '—')
        return h('dl', { className: 'thu-rows' },
          h(Row, { label: t('status'), value: statusLabel }),
          h(Row, { label: t('cycle'), value: cycleLabel }),
          h(Row, { label: t('periodEnd'), value: formatTime(usage.periodEndDate, locale) }),
          h(Row, { label: t('expiresAt'), value: formatTime(usage.expireTime, locale) }),
          h(Row, { label: t('inputTokens'), value: formatCompact(usage.inputToken, locale) }),
          h(Row, { label: t('outputTokens'), value: formatCompact(usage.outputToken, locale) }),
          h(Row, { label: t('cachedTokens'), value: formatCompact(usage.cacheToken, locale) }),
          currentRateText === ''
            ? null
            : h(Row, { label: t('priceRate'), value: currentRateText }),
          currentMoneyText === ''
            ? null
            : h(Row, { label: t('priceMoney'), value: `${currentMoneyText} ${t('priceMoneyUnit')}` }),
          sessionCost !== null && Number.isFinite(Number(sessionCost.credits))
            ? h(Row, {
              label: t('priceSessionCredits'),
              value: `${numberFormat(locale, { maximumFractionDigits: 2 }).format(Number(sessionCost.credits))} `
                + `${t('priceCredits')} · ${t('priceSessionCalls', { calls: formatCount(sessionCost.calls, locale) })}`,
            })
            : null,
          typeof payload.region === 'string' ? h(Row, { label: t('region'), value: payload.region }) : null)
      }

      function renderPanel() {
        const children = []
        if (usage !== null) {
          children.push(h('div', { className: 'thu-head', key: 'head' },
            h('span', { className: 'thu-headline' }, t('used')),
            h('span', { className: 'thu-strong' }, reading),
            h('span', { className: 'thu-strong thu-figures' },
              `${formatCount(usage.totalUsed, locale)} / ${formatCount(usage.totalCredits, locale)}`)))
          children.push(h('div', { className: 'thu-bar', key: 'bar' },
            h('span', { style: { width: `${percent === null ? 0 : Math.max(percent, 0.5)}%`, background: TONE_FILL[tone] } })))
        }
        if (failing) {
          children.push(h('div', { className: 'thu-error', key: 'error' },
            (status === 'error' ? error : null) || hostError || t('unavailable')))
        }
        if (usage !== null) children.push(renderRows())
        if (showForm) {
          const missing = Array.isArray(payload && payload.missing) ? payload.missing : []
          const labels = missing.map((ref) => {
            if (payload !== null && ref === payload.secretIdRef) return t('secretId')
            if (payload !== null && ref === payload.secretKeyRef) return t('secretKey')
            return ref
          })
          children.push(h('div', { className: 'thu-rule', key: 'rule-form' }))
          children.push(h('form', {
            key: 'form',
            className: 'thu-form',
            onSubmit: (event) => { event.preventDefault(); void save() },
          },
          h('div', { className: 'thu-label' }, t('credentialsTitle')),
          h('div', { className: 'thu-hint' }, t('credentialsHint')),
          labels.length > 0
            ? h('div', { className: 'thu-hint' }, t('missingFields', { fields: labels.join(', ') }))
            : null,
          h('label', { className: 'thu-label', htmlFor: 'thu-secret-id' }, t('secretId')),
          h('input', {
            id: 'thu-secret-id',
            ref: idInput,
            className: 'thu-field',
            type: 'text',
            autoComplete: 'off',
            spellCheck: false,
            placeholder: t('secretIdPlaceholder'),
            value: draftId,
            onChange: event => setDraftId(event.target.value),
          }),
          h('label', { className: 'thu-label', htmlFor: 'thu-secret-key' }, t('secretKey')),
          h('input', {
            id: 'thu-secret-key',
            className: 'thu-field',
            type: 'password',
            autoComplete: 'off',
            placeholder: t('secretKeyPlaceholder'),
            value: draftKey,
            onChange: event => setDraftKey(event.target.value),
          }),
          saveState !== null && saveState.status === 'error'
            ? h('div', { className: 'thu-error' }, saveState.message)
            : null,
          h('div', { className: 'thu-foot' },
            h('button', {
              type: 'submit',
              className: 'thu-primary',
              disabled: saveState !== null && saveState.status === 'saving',
            }, saveState !== null && saveState.status === 'saving' ? t('saving') : t('save')),
            saveState !== null && saveState.status === 'saved'
              ? h('span', { className: 'thu-hint' }, t('saved'))
              : null)))
        }
        children.push(h('div', { className: 'thu-rule', key: 'rule-foot' }))
        children.push(h('div', { className: 'thu-foot', key: 'foot' },
          h('span', { className: 'thu-hint' },
            busy
              ? t('loading')
              : failing && usage !== null
                ? t('stale', { time: formatTime(payload && payload.fetchedAt, locale, { short: true }) })
                : t('updated', { time: formatTime(payload && payload.fetchedAt, locale, { short: true }) })),
          h('button', {
            type: 'button',
            className: 'thu-ghost',
            style: { marginLeft: 'auto' },
            disabled: busy,
            onClick: () => { void load(true) },
          }, t('refresh')),
          busy ? h('span', { className: 'thu-chevron thu-spin' },
            h('svg', { width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
              h('path', {
                d: 'M13.5 8a5.5 5.5 0 1 1-1.7-4M13.5 2.5V6H10',
                stroke: 'currentColor',
                strokeWidth: 1.4,
                strokeLinecap: 'round',
                strokeLinejoin: 'round',
              }))) : null))

        const body = h('div', {
          ref: panelRef,
          className: 'thu-panel',
          role: 'dialog',
          'aria-label': t('details'),
          style: anchor === null
            ? { left: 12, bottom: 80 }
            : {
              left: Math.min(Math.max(12, anchor.left), Math.max(12, window.innerWidth - PANEL_WIDTH - 24)),
              bottom: Math.max(12, window.innerHeight - anchor.top + 8),
              maxHeight: Math.max(200, anchor.top - 20),
            },
        }, children)

        if (Portal === null) return body
        return h(Portal, null, body)
      }

      const titleText = [
        usage !== null && !failing
          ? `${t('used')} ${formatCount(usage.totalUsed, locale)} / ${formatCount(usage.totalCredits, locale)} · `
            + `${t('remaining')} ${formatCount(usage.remaining, locale)}`
          : null,
        currentName === null
          ? null
          : `${t('priceCurrentModel')} ${currentName}${currentRateText === '' ? '' : ` ${currentRateText}`}`,
        sessionCost !== null && Number.isFinite(Number(sessionCost.credits))
          ? `${t('priceSessionCredits')} ${numberFormat(locale, { maximumFractionDigits: 2 })
            .format(Number(sessionCost.credits))} ${t('priceCredits')}`
          : null,
      ].filter(part => part !== null).join(' · ') || undefined

      return h('span', { className: 'thu-root', ref: rootRef, style: { display: 'inline-flex', flex: 'none' } },
        h('button', {
          type: 'button',
          className: 'thu-trigger',
          'aria-haspopup': 'dialog',
          'aria-expanded': open,
          'aria-label': open ? t('collapse') : t('expand'),
          title: titleText ?? t('expand'),
          onClick: () => setOpen(value => !value),
        },
        tone === 'warn' || tone === 'error'
          ? h('span', { className: 'thu-dot', style: { background: TONE_FILL[tone] } })
          : null,
        h('span', null, t('label')),
        renderTrigger(),
        h(Chevron, { open })),
        open ? renderPanel() : null)
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const slots = ctx.slots
        // `locale` is a declared dependency, so `apply` runs only once it exists.
        const locale = ctx.locale ?? ctx.get('locale')
        if (locale !== undefined && locale !== null) {
          for (const [id, dict] of Object.entries(DICTIONARIES)) {
            try {
              ctx.effect(() => locale.register(NAMESPACE, id, dict))
            } catch (error) {
              // One occupant per (namespace, locale): a reload can overlap the previous mount.
              console.error(`tokenhub-usage: dictionary ${id} already registered`, error)
            }
          }
        }
        const t = createTranslate(locale)
        const priceHub = createPriceHub()

        // Styles live on the document: the model-menu row and its pane render inside the
        // selector's own portal, outside this bundle's DOM subtree, where an inline
        // `<style>` element would not reach them.
        ctx.effect(() => {
          if (typeof document === 'undefined' || document.head === null) return () => {}
          const node = document.createElement('style')
          node.id = 'thu-styles'
          node.setAttribute('data-tokenhub-usage', 'styles')
          node.textContent = STYLES
          document.head.appendChild(node)
          return () => {
            if (node.parentNode !== null) node.parentNode.removeChild(node)
          }
        })

        // Model labels carry the price as a stylesheet, so re-reading the catalog each
        // minute is what keeps a model switch, a plan change and a peak-band change in
        // step on every placement without re-rendering the selector's labels.
        ctx.effect(() => {
          let disposed = false
          let painted = null
          // The label text is baked into a stylesheet, so it is repainted on a price
          // refresh *and* on a language change; `t` reads the active locale per call.
          const paint = () => {
            if (painted === null) return
            writeBadgeCss(badgeCss(painted, 'tencent-tokenhub', t))
          }
          const refresh = async () => {
            try {
              const response = await fetch(PRICES_ROUTE, {
                headers: { accept: 'application/json' },
                credentials: 'same-origin',
              })
              const body = await response.json().catch(() => null)
              if (disposed) return
              if (!response.ok || body === null || body.ok !== true) {
                throw new Error(body !== null && typeof body.error === 'string'
                  ? body.error
                  : `HTTP ${response.status}`)
              }
              priceHub.publish({ payload: body, error: null, at: Date.now() })
              painted = body
              paint()
            } catch (error) {
              if (disposed) return
              const previous = priceHub.get().payload
              priceHub.publish({ payload: previous, error: String(error), at: Date.now() })
              if (previous === null) removeBadgeCss()
            }
          }
          const offLocale = locale !== undefined && locale !== null && typeof locale.subscribe === 'function'
            ? locale.subscribe(paint)
            : () => {}
          void refresh()
          const id = setInterval(() => { void refresh() }, PRICE_REFRESH_MS)
          return () => {
            disposed = true
            clearInterval(id)
            offLocale()
            removeBadgeCss()
          }
        })

        const Usage = props => h(UsageView, { ...props, t, localeService: locale ?? null, priceHub })
        slots.inject('conversation.composer.dock', () => slots.register({
          name: 'conversation.composer.dock',
          id: 'tokenhub-plan-usage',
          order: 5,
        }, Usage))

        const PriceRow = props => h(PriceMenuRow, { ...props, t, priceHub })
        slots.inject('conversation.input.model.options', () => slots.register({
          name: 'conversation.input.model.options',
          id: 'tokenhub-price-row',
          order: 20,
        }, PriceRow))

        const PricePaneView = props => h(PricePane, { ...props, t, priceHub })
        slots.inject('conversation.input.model.pane', () => slots.register({
          name: 'conversation.input.model.pane',
          key: PRICE_PANE_KEY,
        }, PricePaneView))
      },
    }
  },
})
