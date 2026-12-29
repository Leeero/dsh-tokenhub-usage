![A plan-usage gauge and the plan-details panel above the usage bar under the composer](preview.svg)

## Two readings: what the plan has left, and what each model costs

**Usage** — the bar under the composer shows the plan's used percentage, a 4px gauge and the remaining credits. Open it for status, cycle, expiry, input / output / cached tokens and region.

**Price** — every model in the composer's model selector carries its current credit rate right after its name, such as `Hy4 8.8｜35.2｜0.352`. For split-priced models the numbers are **input｜output｜cache-hit** credits per million tokens; a model that prices no cache hit omits the third number. Flat-priced models (Auto, DeepSeek direct, GLM-5.2, Hy3) show a single number in the selector and a `flat` tag in the price pane. The rate is the price in force: the limited-time price while a promo runs, the peak price inside peak hours.

## Where the numbers come from

A snapshot of the official 积分抵扣价 table (Token Plan 个人版积分用量抵扣规则), shipped with the plugin: split per token type, flat per plan tier, peak/off-peak hours (Mon–Fri 09:00–12:00 and 14:00–18:00 Beijing time), limited-time rows, and `minimax-m3`'s 512k input tier.

The plan tier (Lite / Standard / Pro / Max) is inferred from the credit total the quota API returns, so a plan change needs no configuration. A model missing from the snapshot shows no price while usage still counts. Tencent Cloud publishes no price API, so a reprice or a new model needs an updated snapshot in the bundle, or a per-model override.

## Panel and price list

- The details popover adds the current model with its price, and this session's credits folded from the session log.
- The model menu gains a `TokenHub 价格` row that opens a price list for the models the routed provider offers (or the bundled priced set when that catalog is unavailable). Prices sit in aligned input / output / cache columns; flat-tier models show one number marked `flat`, and a model with no cache price shows `—`. When applicable, the footer calls out limited-time prices and the plan's credit total, while the full list price, yuan equivalent, snapshot date and special rules stay in the price-cell and header tooltips.

## Configuration

Create a CAM key with `QcloudTokenHubReadOnlyAccess` and paste it into the panel once, or set `TENCENTCLOUD_SECRET_ID` / `TENCENTCLOUD_SECRET_KEY`.
