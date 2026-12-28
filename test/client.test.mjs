import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const clientSource = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const createElement = (type, props, ...children) => ({
  type,
  props: props ?? {},
  children: children.flat(Infinity),
})
const reactStub = {
  createElement,
  useEffect() {},
  useId: () => 'test-id',
  useRef: () => ({ current: null }),
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
}

function loadClient(react = reactStub) {
  let definition
  const context = {
    console,
    window: {
      __ModuleLoader__: {
        load(value) { definition = value },
      },
    },
    fetch: async () => ({ ok: true, status: 200, json: async () => ({ version: '0.3.0-rc.4' }) }),
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    AbortController,
    Intl,
  }
  context.globalThis = context
  vm.runInNewContext(clientSource, context, { filename: 'client.js' })
  assert.equal(definition.id, 'dsh-update-indicator')
  const module = definition.factory((name) => {
    assert.equal(name, 'react')
    return react
  })
  return { module, internals: module.__internals, context }
}

const loadedClient = loadClient()
const clientModule = loadedClient.module
const internals = loadedClient.internals
const clientContext = loadedClient.context

function expand(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return null
  if (Array.isArray(node)) return node.map(expand).filter((entry) => entry !== null)
  if (typeof node !== 'object') return node
  if (typeof node.type === 'function') {
    return expand(node.type({ ...node.props, children: node.children.map(expand).filter((entry) => entry !== null) }))
  }
  return {
    ...node,
    children: node.children.map(expand).filter((entry) => entry !== null),
  }
}

function nodes(node) {
  const result = []
  const visit = (entry) => {
    if (entry === null || entry === undefined || typeof entry === 'boolean') return
    if (Array.isArray(entry)) {
      for (const child of entry) visit(child)
      return
    }
    if (typeof entry !== 'object') return
    result.push(entry)
    for (const child of entry.children ?? []) visit(child)
  }
  visit(expand(node))
  return result
}

function textOf(node) {
  const pieces = []
  const visit = (entry) => {
    if (entry === null || entry === undefined || typeof entry === 'boolean') return
    if (Array.isArray(entry)) {
      for (const child of entry) visit(child)
      return
    }
    if (typeof entry !== 'object') {
      pieces.push(String(entry))
      return
    }
    for (const child of entry.children ?? []) visit(child)
  }
  visit(expand(node))
  return pieces.join(' ')
}

function findNode(node, predicate) {
  return nodes(node).find(predicate)
}

function fakeStorage(initial) {
  const values = new Map(Object.entries(initial ?? {}))
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null },
    setItem(key, value) { values.set(key, String(value)) },
    values,
  }
}

function jsonResponse(version, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() { return { version } },
  }
}

function makeT(dictionary) {
  return (key, params = {}) => (dictionary[key] ?? key).replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? `{${name}}`))
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

test('semver comparison handles stable and prerelease versions', () => {
  const cases = [
    ['0.2.2-rc.5', '0.2.2', -1],
    ['0.3.0-rc.4', '0.3.0-rc.5', -1],
    ['0.3.0-rc.10', '0.3.0-rc.2', 1],
    ['0.3.0-alpha', '0.3.0-beta', -1],
    ['0.3.0-1', '0.3.0-alpha', -1],
    ['0.3.0', '0.3.0', 0],
    ['0.3.0+build.1', '0.3.0+build.2', 0],
    ['1.0.0', '0.9.9', 1],
    ['v0.3.0-rc.5', '0.3.0-rc.5', 0],
  ]
  for (const [left, right, expected] of cases) {
    assert.equal(internals.compareSemver(left, right), expected, `${left} vs ${right}`)
  }
  assert.equal(internals.compareSemver('not-a-version', '0.3.0'), null)
  assert.equal(internals.parseSemver('0.3'), null)
  assert.equal(internals.parseSemver('1.0.0-01'), null)
  assert.equal(internals.compareSemver('1.0.0-99999999999999999999', '1.0.0-100000000000000000000'), -1)
})

test('update classification treats a newer host as current and rejects invalid versions', () => {
  assert.equal(internals.classifyUpdate('0.2.2-rc.5', '0.2.2'), 'available')
  assert.equal(internals.classifyUpdate('0.3.0-rc.4', '0.3.0-rc.4'), 'current')
  assert.equal(internals.classifyUpdate('0.4.0', '0.3.0-rc.4'), 'current')
  assert.equal(internals.classifyUpdate('0.4.0-alpha.1', '0.3.0-rc.4'), 'current')
  assert.equal(internals.classifyUpdate('0.3.0-rc.4', '0.4.0-alpha.1'), 'available')
  assert.equal(internals.classifyUpdate(null, '0.3.0'), 'unknown')
  assert.equal(internals.classifyUpdate('0.3.0', 'invalid'), 'unknown')
})

test('installed version reads the boot release with a safe fallback', () => {
  assert.equal(internals.readInstalledVersion({ __DSH_BOOT__: { release: { version: '0.3.0-rc.4' } } }), '0.3.0-rc.4')
  assert.equal(internals.readInstalledVersion({}), null)
  assert.equal(internals.readInstalledVersion({ __DSH_BOOT__: { release: { version: 42 } } }), null)
  const throwing = {}
  Object.defineProperty(throwing, '__DSH_BOOT__', { get() { throw new Error('blocked') } })
  assert.equal(internals.readInstalledVersion(throwing), null)
})

test('cache validation ignores corrupt, invalid, and throwing storage', () => {
  const storage = fakeStorage()
  const key = internals.CACHE_KEY
  assert.equal(internals.readCache(storage), null)
  storage.setItem(key, 'not json')
  assert.equal(internals.readCache(storage), null)
  storage.setItem(key, JSON.stringify({ latest: 'next', checkedAt: 100 }))
  assert.equal(internals.readCache(storage), null)
  storage.setItem(key, JSON.stringify({ latest: '0.3.0', checkedAt: 'today' }))
  assert.equal(internals.readCache(storage), null)
  storage.setItem(key, JSON.stringify({ latest: '0.3.0', checkedAt: 1e20 }))
  assert.equal(internals.readCache(storage), null)
  storage.setItem(key, JSON.stringify({ latest: '0.3.0', checkedAt: 100 }))
  assert.equal(internals.readCache(storage).latest, '0.3.0')
  assert.equal(internals.readCache(storage).checkedAt, 100)
  const throwing = { getItem() { throw new Error('denied') }, setItem() { throw new Error('denied') } }
  assert.equal(internals.readCache(throwing), null)
  assert.doesNotThrow(() => internals.writeCache(throwing, { latest: '0.3.0', checkedAt: 100 }))
  assert.equal(typeof internals.formatTimestamp(1e20, 'en'), 'string')
})

test('fetchLatestVersion requests only the npm latest manifest', async () => {
  const calls = []
  const version = await internals.fetchLatestVersion(async (url, init) => {
    calls.push({ url, init })
    return jsonResponse('0.3.0-rc.5')
  }, { timeoutMs: 100 })
  assert.equal(version, '0.3.0-rc.5')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, internals.REGISTRY_LATEST_URL)
  assert.equal(calls[0].init.headers.Accept, 'application/json')
  assert.equal(calls[0].init.cache, 'no-store')
  assert.equal(calls[0].url.includes('next'), false)
})

test('fetchLatestVersion classifies HTTP, invalid, and network errors', async () => {
  await assert.rejects(
    internals.fetchLatestVersion(async () => jsonResponse('', 503), { timeoutMs: 100 }),
    (error) => error.code === 'http' && error.status === 503,
  )
  await assert.rejects(
    internals.fetchLatestVersion(async () => ({ ok: true, status: 200, async json() { return { 'dist-tags': { latest: '0.3.0' } } } }), { timeoutMs: 100 }),
    (error) => error.code === 'invalid',
  )
  await assert.rejects(
    internals.fetchLatestVersion(async () => ({ ok: true, status: 200, async json() { throw new SyntaxError('not json') } }), { timeoutMs: 100 }),
    (error) => error.code === 'invalid',
  )
  await assert.rejects(
    internals.fetchLatestVersion(async () => { throw new TypeError('offline') }, { timeoutMs: 100 }),
    (error) => error.code === 'network',
  )
})

test('fetchLatestVersion aborts a slow registry response as a timeout', async () => {
  const fetchImpl = () => new Promise(() => {})
  await assert.rejects(
    internals.fetchLatestVersion(fetchImpl, { timeoutMs: 10 }),
    (error) => error.code === 'timeout',
  )
})

test('store loads cache, checks on demand, writes cache, and classifies update', async () => {
  let currentNow = 2_000
  const storage = fakeStorage({
    [internals.CACHE_KEY]: JSON.stringify({ latest: '0.3.0-rc.4', checkedAt: 1_000 }),
  })
  let fetchCalls = 0
  const store = internals.createUpdateStore({
    currentVersion: '0.3.0-rc.4',
    fetchImpl: async () => {
      fetchCalls += 1
      return jsonResponse('0.3.0')
    },
    storage,
    now: () => currentNow,
    staleAfterMs: 5_000,
  })
  const initial = store.getSnapshot()
  assert.equal(initial.latest, '0.3.0-rc.4')
  assert.equal(initial.kind, 'current')
  assert.equal(initial.stale, false)
  assert.equal(internals.deriveIndicatorState(initial), 'current')

  await store.check()
  assert.equal(fetchCalls, 1)
  const checked = store.getSnapshot()
  assert.equal(checked.latest, '0.3.0')
  assert.equal(checked.kind, 'available')
  assert.equal(checked.checkedAt, 2_000)
  assert.equal(checked.checking, false)
  assert.equal(checked.error, null)
  assert.deepEqual(JSON.parse(storage.getItem(internals.CACHE_KEY)), { latest: '0.3.0', checkedAt: 2_000 })
  assert.equal(internals.deriveIndicatorState(checked), 'available')
})

test('store preserves a cached result when the registry fails and marks stale cache', async () => {
  let currentNow = 1_000
  const storage = fakeStorage()
  const store = internals.createUpdateStore({
    currentVersion: '0.3.0-rc.4',
    fetchImpl: async () => jsonResponse('0.3.0-rc.5'),
    storage,
    now: () => currentNow,
    staleAfterMs: 5_000,
  })
  await store.check()
  assert.equal(store.getSnapshot().kind, 'available')
  currentNow = 7_000
  const failing = internals.createUpdateStore({
    currentVersion: '0.3.0-rc.4',
    fetchImpl: async () => { throw new TypeError('offline') },
    storage,
    now: () => currentNow,
    staleAfterMs: 5_000,
  })
  assert.equal(failing.getSnapshot().stale, true)
  await failing.check()
  const snapshot = failing.getSnapshot()
  assert.equal(snapshot.error.code, 'network')
  assert.equal(snapshot.latest, '0.3.0-rc.5')
  assert.equal(snapshot.kind, 'available')
  assert.equal(snapshot.stale, true)
  assert.equal(internals.deriveIndicatorState(snapshot), 'error')
})

test('manual retry clears an error after a later successful check', async () => {
  let shouldFail = true
  const store = internals.createUpdateStore({
    currentVersion: '0.3.0-rc.4',
    fetchImpl: async () => {
      if (shouldFail) return jsonResponse('', 502)
      return jsonResponse('0.3.0-rc.4')
    },
    storage: fakeStorage(),
    now: () => 5_000,
  })
  await store.check()
  assert.equal(store.getSnapshot().error.code, 'http')
  assert.equal(store.getSnapshot().error.status, 502)
  shouldFail = false
  await store.check()
  assert.equal(store.getSnapshot().error, null)
  assert.equal(store.getSnapshot().kind, 'current')
})

test('polling starts immediately, uses the bounded interval, and disposes cleanly', async () => {
  let intervalCallback = null
  let intervalDelay = null
  let clearedInterval = null
  let calls = 0
  const store = internals.createUpdateStore({
    currentVersion: '0.3.0-rc.4',
    fetchImpl: async () => {
      calls += 1
      return jsonResponse('0.3.0-rc.4')
    },
    storage: fakeStorage(),
    now: () => 1_000,
    pollIntervalMs: 12_345,
    setIntervalImpl: (callback, delay) => {
      intervalCallback = callback
      intervalDelay = delay
      return 42
    },
    clearIntervalImpl: (id) => { clearedInterval = id },
  })
  store.startPolling()
  assert.equal(intervalDelay, 12_345)
  await tick()
  assert.equal(calls, 1)
  intervalCallback()
  await tick()
  assert.equal(calls, 2)
  store.dispose()
  assert.equal(clearedInterval, 42)
  await store.check()
  assert.equal(calls, 2)
})

test('indicator state prioritizes checking and errors over stale successful data', () => {
  assert.equal(internals.deriveIndicatorState({ checking: true, error: null, kind: 'available' }), 'checking')
  assert.equal(internals.deriveIndicatorState({ checking: false, error: { code: 'http', status: 500 }, kind: 'current' }), 'error')
  assert.equal(internals.deriveIndicatorState({ checking: false, error: null, kind: 'available' }), 'available')
  assert.equal(internals.deriveIndicatorState({ checking: false, error: null, kind: 'current' }), 'current')
  assert.equal(internals.deriveIndicatorState({ checking: false, error: null, kind: 'unknown' }), 'unknown')
})

test('details store returns an identity-stable snapshot for useSyncExternalStore', () => {
  const store = internals.createDetailsStore()
  const first = store.getSnapshot()
  assert.equal(store.getSnapshot(), first)
  assert.equal(first.open, false)
  store.setOpen(true)
  const second = store.getSnapshot()
  assert.equal(store.getSnapshot(), second)
  assert.notEqual(second, first)
  assert.equal(second.open, true)
  store.setOpen(true)
  assert.equal(store.getSnapshot(), second)
})

test('locale dictionaries cover every DSH language with identical keys', () => {
  const enKeys = Object.keys(internals.en).sort()
  assert.deepEqual([...internals.SUPPORTED_LOCALES].sort(), ['de', 'en', 'es', 'fr', 'ja', 'pt', 'ru', 'zh'])
  for (const locale of internals.SUPPORTED_LOCALES) {
    assert.deepEqual(Object.keys(internals[locale]).sort(), enKeys, `keys for ${locale}`)
  }
  assert.match(internals.en['action.updateAvailable'], /Update available/)
  assert.match(internals.zh['action.updateAvailable'], /可用更新/)
  assert.match(internals.ja['action.updateAvailable'], /更新があります/)
  assert.match(internals.es['action.updateAvailable'], /Actualización disponible/)
  assert.match(internals.fr['action.updateAvailable'], /Mise à jour disponible/)
  assert.match(internals.de['action.updateAvailable'], /Update verfügbar/)
  assert.match(internals.ru['action.updateAvailable'], /обновление/i)
  assert.match(internals.pt['action.updateAvailable'], /Atualização disponível/)
  assert.match(internals.en['dialog.guidance'], /never downloads/i)
  assert.match(internals.zh['dialog.guidance'], /不会下载/)
  assert.match(internals.ja['dialog.guidance'], /再起動しません/)
  assert.match(internals.es['dialog.guidance'], /nunca descarga/)
  assert.match(internals.fr['dialog.guidance'], /ne télécharge/)
  assert.match(internals.de['dialog.guidance'], /lädt nichts herunter/)
  assert.match(internals.ru['dialog.guidance'], /не скачивает/i)
  assert.match(internals.pt['dialog.guidance'], /nunca baixa/)
})

test('plugin locale follows every DSH interface language and defaults to English', () => {
  for (const locale of internals.SUPPORTED_LOCALES) {
    assert.equal(internals.resolvePluginLocale(locale), locale)
    assert.equal(internals.resolvePluginLocale(`${locale}-REGION`), locale)
  }
  assert.equal(internals.resolvePluginLocale('ZH-Hans'), 'zh')
  assert.equal(internals.resolvePluginLocale('PT-br'), 'pt')
  assert.equal(internals.resolvePluginLocale('it'), 'en')
  assert.equal(internals.resolvePluginLocale('uk-UA'), 'en')
  assert.equal(internals.resolvePluginLocale(''), 'en')
  assert.equal(internals.resolvePluginLocale(undefined), 'en')
})

test('sidebar indicator exposes accessible labels and state-specific status', () => {
  const t = makeT(internals.en)
  const snapshot = {
    currentVersion: '0.3.0-rc.4',
    latest: '0.3.0-rc.5',
    checkedAt: 1_000,
    kind: 'available',
    checking: false,
    error: null,
    stale: false,
  }
  const useUpdate = (selector) => selector(snapshot)
  const useDetails = (selector) => selector({ open: false })
  const tree = internals.SidebarIndicator({
    wide: true,
    t,
    useUpdate,
    useDetails,
    openDetails() {},
  })
  const button = findNode(tree, (node) => node.type === 'button')
  assert.equal(button.props.className, 'dui-sidebar-button')
  assert.equal(button.props['aria-haspopup'], 'dialog')
  assert.equal(button.props['aria-expanded'], false)
  assert.match(button.props['aria-label'], /Update available\. Current 0\.3\.0-rc\.4, latest 0\.3\.0-rc\.5\./)
  assert.equal(button.props.title, undefined)
  assert.equal(button.props['aria-describedby'], undefined)
  assert.equal(typeof button.props.onFocus, 'function')
  assert.equal(typeof button.props.onMouseEnter, 'function')
  const label = findNode(tree, (node) => node.props?.className === 'dui-sidebar-label')
  assert.equal(textOf(label), 'Update available')
  assert.ok(findNode(tree, (node) => node.props?.className === 'dui-dot dui-dot--available'))

  const collapsed = internals.SidebarIndicator({
    wide: false,
    t,
    useUpdate,
    useDetails,
    openDetails() {},
  })
  assert.equal(findNode(collapsed, (node) => node.type === 'button').props.className, 'dui-sidebar-button dui-rail')
  assert.equal(findNode(collapsed, (node) => node.props?.className === 'dui-sidebar-label'), undefined)

  const errorTree = internals.SidebarIndicator({
    wide: true,
    t,
    useUpdate: (selector) => selector({ ...snapshot, error: { code: 'network' } }),
    useDetails,
    openDetails() {},
  })
  assert.ok(findNode(errorTree, (node) => node.props?.className === 'dui-dot dui-dot--error'))
  assert.match(findNode(errorTree, (node) => node.type === 'button').props['aria-label'], /Update check failed/)
})

test('General Settings row shows versions, checked time, and Check now; errors remain distinct', () => {
  const t = makeT(internals.en)
  const base = {
    currentVersion: '0.3.0-rc.4',
    latest: '0.3.0-rc.5',
    checkedAt: 1_000,
    kind: 'available',
    checking: false,
    error: null,
    stale: false,
  }
  const available = internals.SettingsRow({
    t,
    useUpdate: (selector) => selector(base),
    checkNow: async () => {},
    getLocale: () => 'en',
  })
  const availableText = textOf(available)
  assert.match(availableText, /DSH updates/)
  assert.match(availableText, /Current version/)
  assert.match(availableText, /Latest version/)
  assert.match(availableText, /Last checked/)
  assert.match(availableText, /0\.3\.0-rc\.4/)
  assert.match(availableText, /0\.3\.0-rc\.5/)
  assert.match(availableText, /Check now/)
  const checkButton = findNode(available, (node) => node.type === 'button')
  assert.equal(checkButton.props.disabled, false)
  assert.equal(findNode(available, (node) => node.props?.role === 'alert'), undefined)
  assert.ok(findNode(available, (node) => node.props?.className?.includes('dui-inline-dot')))
  const npmLink = findNode(available, (node) => node.type === 'a')
  assert.equal(npmLink.props.href, internals.NPM_PACKAGE_URL)
  assert.equal(npmLink.props.target, '_blank')
  assert.equal(npmLink.props.rel, 'noopener noreferrer')

  const checking = internals.SettingsRow({
    t,
    useUpdate: (selector) => selector({ ...base, checking: true }),
    checkNow: async () => {},
    getLocale: () => 'en',
  })
  assert.equal(findNode(checking, (node) => node.type === 'button').props.disabled, true)
  assert.match(textOf(checking), /Checking…/)

  const failed = internals.SettingsRow({
    t,
    useUpdate: (selector) => selector({ ...base, error: { code: 'http', status: 503 }, stale: true }),
    checkNow: async () => {},
    getLocale: () => 'en',
  })
  const alert = findNode(failed, (node) => node.props?.role === 'alert')
  assert.ok(alert)
  assert.match(textOf(alert), /Could not check npm latest/)
  assert.match(textOf(alert), /HTTP 503/)
  assert.match(textOf(alert), /last successful result/)

  const stale = internals.SettingsRow({
    t,
    useUpdate: (selector) => selector({ ...base, stale: true }),
    checkNow: async () => {},
    getLocale: () => 'en',
  })
  assert.match(textOf(stale), /more than 24 hours ago/)
})

test('details dialog exposes versions, npm link, manual command, and retry state', () => {
  const t = makeT(internals.en)
  const base = {
    currentVersion: '0.3.0-rc.4',
    latest: '0.3.0-rc.5',
    checkedAt: 1_000,
    kind: 'available',
    checking: false,
    error: null,
    stale: false,
  }
  const closed = internals.DetailsDialog({
    t,
    useUpdate: (selector) => selector(base),
    useDetails: (selector) => selector({ open: false }),
    checkNow: async () => {},
    closeDetails() {},
    getLocale: () => 'en',
  })
  assert.equal(closed, null)

  const tree = internals.DetailsDialog({
    t,
    useUpdate: (selector) => selector(base),
    useDetails: (selector) => selector({ open: true }),
    checkNow: async () => {},
    closeDetails() {},
    getLocale: () => 'en',
  })
  const text = textOf(tree)
  assert.match(text, /DSH update status/)
  assert.match(text, /A newer DSH release is available on npm latest/)
  assert.match(text, /0\.3\.0-rc\.4/)
  assert.match(text, /0\.3\.0-rc\.5/)
  assert.match(text, /npm install -g @deepseek-ai\/dsh@latest/)
  assert.match(text, /If DSH was installed globally with npm/)
  assert.match(text, /never downloads, installs, or restarts anything/)
  assert.match(text, /Check now/)
  const dialog = findNode(tree, (node) => node.props?.role === 'dialog')
  assert.equal(dialog.props['aria-modal'], 'true')
  assert.equal(dialog.props.tabIndex, -1)
  const npmLink = findNode(tree, (node) => node.type === 'a')
  assert.equal(npmLink.props.href, internals.NPM_PACKAGE_URL)
  assert.equal(npmLink.props.target, '_blank')
  assert.equal(npmLink.props.rel, 'noopener noreferrer')
  assert.ok(findNode(tree, (node) => node.props?.role === 'alert') === undefined)

  const failed = internals.DetailsDialog({
    t,
    useUpdate: (selector) => selector({ ...base, error: { code: 'network' }, stale: true }),
    useDetails: (selector) => selector({ open: true }),
    checkNow: async () => {},
    closeDetails() {},
    getLocale: () => 'en',
  })
  assert.ok(findNode(failed, (node) => node.props?.role === 'alert'))
  assert.match(textOf(failed), /Network error while contacting the npm registry/)
  assert.match(textOf(failed), /showing the last successful result/)
  assert.match(textOf(failed), /more than 24 hours ago/)
})

test('sidebar indicator has distinct checking, current, and unknown states', () => {
  const t = makeT(internals.en)
  const base = {
    currentVersion: '0.3.0-rc.4',
    latest: '0.3.0-rc.4',
    checkedAt: 1_000,
    kind: 'current',
    checking: false,
    error: null,
    stale: false,
  }
  const details = (selector) => selector({ open: false })
  const labelFor = (snapshot) => {
    const tree = internals.SidebarIndicator({
      wide: true,
      t,
      useUpdate: (selector) => selector(snapshot),
      useDetails: details,
      openDetails() {},
    })
    return {
      text: textOf(findNode(tree, (node) => node.props?.className === 'dui-sidebar-label')),
      dot: findNode(tree, (node) => node.props?.className?.startsWith('dui-dot '))?.props.className,
    }
  }
  assert.deepEqual(labelFor(base), { text: 'Up to date', dot: 'dui-dot dui-dot--current' })
  assert.deepEqual(labelFor({ ...base, checking: true }), { text: 'Checking…', dot: 'dui-dot dui-dot--checking' })
  assert.deepEqual(labelFor({ ...base, kind: 'unknown' }), { text: 'Status unavailable', dot: 'dui-dot dui-dot--unknown' })
})

test('sidebar tooltip tracks hover and focus separately and dismisses on Escape', () => {
  const states = []
  let cursor = 0
  const effects = []
  let cleanups = []
  const statefulReact = {
    createElement,
    useState(initial) {
      const index = cursor++
      if (!(index in states)) states[index] = typeof initial === 'function' ? initial() : initial
      return [states[index], (next) => {
        states[index] = typeof next === 'function' ? next(states[index]) : next
      }]
    },
    useRef(initial) {
      const index = cursor++
      if (!(index in states)) states[index] = { current: initial }
      return states[index]
    },
    useId: () => 'test-id',
    useEffect(effect) {
      const index = cursor++
      effects[index] = effect
    },
  }
  const local = loadClient(statefulReact)
  const keyListeners = new Set()
  local.context.window.innerWidth = 1024
  local.context.document = {
    activeElement: null,
    addEventListener(type, listener) {
      if (type === 'keydown') keyListeners.add(listener)
    },
    removeEventListener(type, listener) {
      if (type === 'keydown') keyListeners.delete(listener)
    },
  }
  const t = makeT(local.internals.en)
  const snapshot = {
    currentVersion: '0.3.0-rc.4',
    latest: '0.3.0-rc.5',
    checkedAt: 1_000,
    kind: 'available',
    checking: false,
    error: null,
    stale: false,
  }
  const props = {
    wide: false,
    t,
    useUpdate: (selector) => selector(snapshot),
    useDetails: (selector) => selector({ open: false }),
    openDetails() {},
  }
  let tree
  const render = () => {
    cursor = 0
    const next = local.internals.SidebarIndicator(props)
    for (const cleanup of cleanups) cleanup()
    cleanups = []
    for (let index = 0; index < cursor; index += 1) {
      const effect = effects[index]
      if (typeof effect !== 'function') continue
      effects[index] = undefined
      const cleanup = effect()
      if (typeof cleanup === 'function') cleanups.push(cleanup)
    }
    tree = next
  }
  const button = () => findNode(tree, (node) => node.type === 'button')
  const tooltip = () => findNode(tree, (node) => node.props?.role === 'tooltip')

  render()
  assert.equal(tooltip(), undefined)
  button().props.ref.current = {
    getBoundingClientRect: () => ({ right: 48, top: 100, height: 36 }),
  }
  button().props.onMouseEnter()
  render()
  assert.ok(tooltip())
  assert.equal(button().props['aria-describedby'], undefined)

  button().props.onFocus()
  render()
  button().props.onMouseLeave()
  render()
  assert.ok(tooltip(), 'focus keeps the tooltip visible after the pointer leaves')
  assert.equal(keyListeners.size, 1)
  for (const listener of keyListeners) listener({ key: 'Escape' })
  render()
  assert.equal(tooltip(), undefined)
  assert.equal(keyListeners.size, 0)

  button().props.onMouseEnter()
  render()
  assert.ok(tooltip())
  button().props.onFocus()
  render()
  button().props.onBlur()
  render()
  assert.ok(tooltip(), 'hover keeps the tooltip visible after focus leaves')
  button().props.onMouseLeave()
  render()
  assert.equal(tooltip(), undefined)
  for (const cleanup of cleanups) cleanup()
})

function captureRegistrations(version) {
  if (version === undefined) delete clientContext.window.__DSH_BOOT__
  else clientContext.window.__DSH_BOOT__ = { release: { version } }
  const slots = []
  const cleanups = []
  const ctx = {
    effect(factory) {
      const cleanup = factory()
      if (typeof cleanup === 'function') cleanups.push(cleanup)
      return cleanup
    },
    locale: {
      register() { return () => {} },
      getSnapshot: () => ({ active: 'en' }),
    },
    slots: {
      inject(_name, factory) {
        const cleanup = factory()
        if (typeof cleanup === 'function') cleanups.push(cleanup)
        return cleanup
      },
      register(options) {
        slots.push(options)
        return () => {}
      },
    },
  }
  clientModule.apply(ctx)
  for (const cleanup of cleanups) cleanup()
  return slots
}

test('bundle registers additive slots for both supported slot layouts', () => {
  const legacySlots = captureRegistrations('0.2.2-rc.5')
  assert.deepEqual(legacySlots.map((entry) => entry.name).sort(), [
    'settings.general.item',
    'shell.overlay',
    'sidebar.footer.action',
  ])
  assert.equal(legacySlots.some((entry) => entry.name === 'sidebar.toggle.badge'), false)
  const footer = legacySlots.find((entry) => entry.name === 'sidebar.footer.action')
  assert.equal(footer.id, 'dsh-update-indicator')
  assert.equal(footer.order, 10)
  assert.equal(legacySlots.find((entry) => entry.name === 'settings.general.item').order, 110)

  const malformedSlots = captureRegistrations('not-a-version')
  assert.deepEqual(malformedSlots.map((entry) => entry.name).sort(), [
    'settings.general.item',
    'shell.overlay',
    'sidebar.footer.action',
  ])

  const currentSlots = captureRegistrations('0.3.0-rc.4')
  assert.deepEqual(currentSlots.map((entry) => entry.name).sort(), [
    'settings.general.group.updates.item',
    'shell.overlay',
    'sidebar.footer.action',
  ])
  assert.equal(currentSlots.some((entry) => entry.name === 'sidebar.toggle.badge'), false)
  assert.equal(
    currentSlots.find((entry) => entry.name === 'settings.general.group.updates.item').order,
    110,
  )
  delete clientContext.window.__DSH_BOOT__
})
