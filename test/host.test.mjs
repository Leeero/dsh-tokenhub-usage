import assert from 'node:assert/strict'
import test from 'node:test'

import { apply } from '../index.js'
import { creditsFor, resolvePrice } from '../prices.js'

const AT = Date.parse('2026-12-21T10:00:00+08:00')
const round2 = value => Math.round(value * 100) / 100

function expectedCredits(...answers) {
  const price = resolvePrice('hy4', { at: AT, mode: 'list' })
  let total = 0
  for (const answer of answers) total += creditsFor(price, answer)
  return round2(total)
}

function assistantEvent(seq, model, usage) {
  return {
    type: 'assistant/message',
    seq,
    time: AT,
    data: {
      message: { source: { kind: 'model', provider: 'tencent-tokenhub', model } },
      usage,
    },
  }
}

function responseStub() {
  return {
    statusCode: 0,
    body: '',
    headersSent: false,
    writeHead(status) {
      this.statusCode = status
      this.headersSent = true
    },
    end(body = '') {
      this.body += body
      this.headersSent = true
    },
    destroy() {},
  }
}

function hostHarness(sessions) {
  let route
  const services = new Map([['sessions', sessions]])
  const ctx = {
    logger: { info() {}, warn() {} },
    get(name) {
      return services.get(name)
    },
    effect(callback) {
      return callback()
    },
    webServer: {
      register(value) {
        route = value
        return () => {}
      },
    },
  }
  apply(ctx, {
    secretIdRef: 'TEST_TOKENHUB_SECRET_ID',
    secretKeyRef: 'TEST_TOKENHUB_SECRET_KEY',
    tokenRef: 'TEST_TOKENHUB_SESSION_TOKEN',
    priceMode: 'list',
    refreshSeconds: 60,
    sessionCost: true,
  })
  return route
}

async function getJson(route, path) {
  const res = responseStub()
  await route.handler({ url: path, method: 'GET', headers: {} }, res)
  return { status: res.statusCode, body: JSON.parse(res.body) }
}

function sessionService(session) {
  return {
    get(id) {
      return id === 'session-1' ? session : undefined
    },
  }
}

const SESSION_PATH = '/plugin-tokenhub-usage/session?id=session-1'
const FIRST_USAGE = {
  inputTokens: 1_000_000,
  outputTokens: 500_000,
  cacheReadTokens: 250_000,
  cacheWriteTokens: 0,
}
const SECOND_USAGE = { outputTokens: 1_000_000 }
const FIRST_CREDITS = expectedCredits(FIRST_USAGE)
const SECOND_CREDITS = expectedCredits(FIRST_USAGE, SECOND_USAGE)

test('Host 0.4 path: async readEvents folds seq 0 and then only new events', async () => {
  const state = {
    events: [assistantEvent(0, 'hy4', FIRST_USAGE)],
    reads: [],
  }
  const session = {
    get seq() {
      return state.events.length
    },
    async readEvents(from = 0, to = state.events.length) {
      state.reads.push([from, to])
      await new Promise(resolve => setTimeout(resolve, 5))
      return state.events.slice(from, to)
    },
    requestContext() {
      return { provider: 'tencent-tokenhub', model: 'deepseek-v4.1-flash-1214', contextWindow: 1_024_000 }
    },
  }
  const route = hostHarness(sessionService(session))

  const first = await getJson(route, SESSION_PATH)
  assert.equal(first.status, 200)
  assert.equal(first.body.ok, true)
  assert.equal(first.body.calls, 1)
  assert.ok(FIRST_CREDITS > 0)
  assert.equal(first.body.credits, FIRST_CREDITS)
  assert.equal(first.body.seq, 1)
  assert.equal(first.body.byModel[0].model, 'hy4')
  assert.equal(first.body.byModel[0].cacheReadTokens, 250_000)
  assert.equal(first.body.current.model, 'deepseek-v4.1-flash-1214')
  assert.deepEqual(state.reads, [[0, 1]])

  state.events.push(assistantEvent(1, 'hy4', SECOND_USAGE))
  const second = await getJson(route, SESSION_PATH)
  assert.equal(second.body.ok, true)
  assert.equal(second.body.calls, 2)
  assert.equal(second.body.credits, SECOND_CREDITS)
  assert.equal(second.body.seq, 2)
  assert.equal(second.body.byModel[0].calls, 2)
  assert.deepEqual(state.reads, [[0, 1], [1, 2]])
})

test('Host 0.3 fallback: synchronous snapshotEvents still works', async () => {
  const reads = []
  const events = [assistantEvent(0, 'hy4', FIRST_USAGE)]
  const session = {
    get seq() {
      return events.length
    },
    snapshotEvents(from = 0, to = events.length) {
      reads.push([from, to])
      return events.slice(from, to)
    },
    requestContext() {
      return { provider: 'tencent-tokenhub', model: 'hy4' }
    },
  }
  const route = hostHarness(sessionService(session))
  const answer = await getJson(route, SESSION_PATH)

  assert.equal(answer.body.ok, true)
  assert.equal(answer.body.calls, 1)
  assert.equal(answer.body.credits, FIRST_CREDITS)
  assert.equal(answer.body.seq, 1)
  assert.deepEqual(reads, [[0, 1]])
})

test('a failed async log read does not skip events on the next poll', async () => {
  let fail = true
  const reads = []
  const events = [assistantEvent(0, 'hy4', FIRST_USAGE)]
  const session = {
    get seq() {
      return events.length
    },
    async readEvents(from = 0, to = events.length) {
      reads.push([from, to])
      if (fail) throw new Error('transient read failure')
      return events.slice(from, to)
    },
    requestContext() {
      return { provider: 'tencent-tokenhub', model: 'hy4' }
    },
  }
  const route = hostHarness(sessionService(session))

  const failed = await getJson(route, SESSION_PATH)
  assert.equal(failed.body.ok, true)
  assert.equal(failed.body.calls, 0)
  assert.equal(failed.body.credits, 0)
  assert.equal(failed.body.seq, 0)

  fail = false
  const retried = await getJson(route, SESSION_PATH)
  assert.equal(retried.body.calls, 1)
  assert.equal(retried.body.credits, FIRST_CREDITS)
  assert.equal(retried.body.seq, 1)
  assert.deepEqual(reads, [[0, 1], [0, 1]])
})

test('overlapping requests share one async fold and do not double-count', async () => {
  let readCount = 0
  const events = [assistantEvent(0, 'hy4', FIRST_USAGE)]
  const session = {
    get seq() {
      return events.length
    },
    async readEvents(from = 0, to = events.length) {
      readCount += 1
      await new Promise(resolve => setTimeout(resolve, 20))
      return events.slice(from, to)
    },
    requestContext() {
      return { provider: 'tencent-tokenhub', model: 'hy4' }
    },
  }
  const route = hostHarness(sessionService(session))
  const [left, right] = await Promise.all([
    getJson(route, SESSION_PATH),
    getJson(route, SESSION_PATH),
  ])

  assert.equal(readCount, 1)
  assert.equal(left.body.credits, FIRST_CREDITS)
  assert.equal(right.body.credits, FIRST_CREDITS)
  assert.equal(left.body.calls, 1)
  assert.equal(right.body.calls, 1)
})
