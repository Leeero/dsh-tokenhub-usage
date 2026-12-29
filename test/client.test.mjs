import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'

const CLIENT_PATH = new URL('../client.js', import.meta.url)

test('manifest keeps the DSH 0.3.x and 0.4.x compatibility range', async () => {
  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(manifest.dsh.client.platform, 'web')
  assert.match(manifest.engines.dsh, /\^0\.3\.0-rc\.2/)
  assert.match(manifest.engines.dsh, /\^0\.4\.0-rc\.1/)
})

test('Client bundle parses and registers the DSH 0.4 conversation/model slots', async () => {
  const source = await readFile(CLIENT_PATH, 'utf8')
  let definition
  vm.runInNewContext(source, {
    window: {
      __ModuleLoader__: {
        load(value) {
          definition = value
        },
      },
    },
  }, { filename: 'client.js' })

  assert.equal(definition.id, 'dsh-tokenhub-usage')

  const React = {
    Fragment: 'Fragment',
    createElement(type, props, ...children) {
      return { type, props, children }
    },
    useSyncExternalStore() {},
    useCallback(callback) {
      return callback
    },
    useRef(value) {
      return { current: value }
    },
    useState(value) {
      return [value, () => {}]
    },
    useEffect() {},
  }
  const plugin = definition.factory(requested => {
    assert.equal(requested, 'react')
    return React
  })
  assert.deepEqual([...plugin.inject], ['slots', 'locale'])

  const injections = []
  const registrations = []
  const locale = {
    register() {
      return () => {}
    },
    bind() {
      return key => key
    },
    subscribe() {
      return () => {}
    },
    getSnapshot() {
      return { active: 'zh-CN' }
    },
  }
  const ctx = {
    locale,
    slots: {
      inject(name, callback) {
        injections.push(name)
        return callback()
      },
      register(options) {
        registrations.push(options)
        return () => {}
      },
    },
    effect() {
      return () => {}
    },
    get(name) {
      return name === 'locale' ? locale : undefined
    },
  }

  plugin.apply(ctx)

  assert.deepEqual(injections, [
    'conversation.composer.dock',
    'conversation.input.model.options',
    'conversation.input.model.pane',
  ])
  assert.deepEqual(registrations.map(value => value.name), injections)
  assert.equal(registrations[0].id, 'tokenhub-plan-usage')
  assert.equal(registrations[1].id, 'tokenhub-price-row')
  assert.equal(registrations[2].key, 'tokenhub-price')
})
