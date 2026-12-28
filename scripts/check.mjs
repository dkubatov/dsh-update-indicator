import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = (path) => readFileSync(join(root, path), 'utf8')
const exists = (path) => {
  try {
    statSync(join(root, path))
    return true
  } catch {
    return false
  }
}

const pkg = JSON.parse(read('package.json'))
assert.equal(pkg.name, 'dsh-update-indicator')
assert.equal(pkg.type, 'module')
assert.notEqual(pkg.private, true)
assert.equal(pkg.license, 'MIT')
assert.equal(pkg.exports['.'], './index.js')
assert.equal(pkg.exports['./client'], './client.js')
assert.equal(pkg.exports['./locale/*.json'], './locale/*.json')
assert.equal(pkg.exports['./icon'], './icon.svg')
assert.equal(pkg.dsh?.bundle?.patch, './cordis.patch.yml')
assert.equal(pkg.dsh?.client?.platform, 'web')
assert.equal(pkg.dsh?.client?.immediately, true)
assert.equal(pkg.engines?.dsh, '^0.2.2-rc.5 || ^0.3.0-rc.4 || ^0.4.0-rc.1')

const requiredFiles = [
  'index.js',
  'client.js',
  'cordis.patch.yml',
  'icon.svg',
  'README.md',
  'LICENSE',
  'docs/INSTALL.md',
  'docs/USAGE.md',
  'docs/CI.md',
  'locale/en.json',
  'locale/ja.json',
  'locale/es.json',
  'locale/fr.json',
  'locale/de.json',
  'locale/ru.json',
  'locale/pt.json',
  'locale/zh.json',
]
for (const path of requiredFiles) assert.ok(exists(path), `missing ${path}`)

const patch = read('cordis.patch.yml')
assert.match(patch, /^-\s*insert:/m)
assert.match(patch, /id:\s*dsh-update-indicator/)
assert.match(patch, /name:\s*dsh-update-indicator/)
assert.equal((patch.match(/name:/g) ?? []).length, 1, 'patch must register only this plugin')

for (const locale of ['zh', 'en', 'ja', 'es', 'fr', 'de', 'ru', 'pt']) {
  const data = JSON.parse(read(`locale/${locale}.json`))
  assert.equal(typeof data.meta?.title, 'string', `${locale} title`)
  assert.equal(typeof data.meta?.description, 'string', `${locale} description`)
  assert.ok(data.meta.title.length > 0, `${locale} title is non-empty`)
  assert.ok(data.meta.description.length > 0, `${locale} description is non-empty`)
}

const icon = read('icon.svg')
assert.ok(icon.trimStart().startsWith('<svg'), 'icon is SVG')
assert.ok(icon.trimEnd().endsWith('</svg>'), 'icon is closed')
assert.ok(Buffer.byteLength(icon, 'utf8') <= 256 * 1024, 'icon fits 256 KiB')
assert.equal(/<script\b|<image\b|href\s*=|url\(/i.test(icon), false, 'icon has no scripts or external references')

const client = read('client.js')
assert.match(client, /sidebar\.footer\.action/)
assert.equal(client.includes('sidebar.toggle.badge'), false, 'must not register sidebar.toggle.badge')
assert.match(client, /settings\.general\.item/)
assert.match(client, /settings\.general\.group\.updates\.item/)
assert.match(client, /ctx\.locale\.register\(LOCALE_NS, \{ zh, en, ja, es, fr, de, ru, pt \}\)/)
for (const locale of ['zh', 'en', 'ja', 'es', 'fr', 'de', 'ru', 'pt']) {
  assert.match(client, new RegExp(`const ${locale} = \\{`))
}
assert.match(client, /registry\.npmjs\.org\/@deepseek-ai%2fdsh\/latest/)
assert.equal(client.includes('/dist-tags'), false, 'does not use the dist-tags endpoint')
assert.match(client, /__DSH_BOOT__/)
assert.match(client, /never downloads/i)

const documentationFiles = [
  'README.md',
  'AGENTS.md',
  'docs/INSTALL.md',
  'docs/USAGE.md',
  'docs/CI.md',
]
for (const path of documentationFiles) {
  assert.equal(/[\u0400-\u04FF]/.test(read(path)), false, `documentation is English: ${path}`)
}
assert.equal(/[\u0400-\u04FF]/.test(pkg.description), false, 'package description is English')

for (const modulePath of ['client.js', 'index.js']) {
  execFileSync(process.execPath, ['--check', modulePath], { cwd: root, stdio: 'pipe' })
}

const scanRoots = [
  'package.json',
  'index.js',
  'client.js',
  'cordis.patch.yml',
  'icon.svg',
  'README.md',
  'AGENTS.md',
  'locale',
  'docs',
  'scripts',
  'test',
]
const forbidden = [
  /\/srv\/work\//,
  /\/home\/dsh\//,
  /\/Users\/[^/\s]+\//,
  /[A-Za-z]:\\Users\\/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bgh[pousr]_[A-Za-z0-9]{20,}/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/,
  /\bnpm_[A-Za-z0-9]{30,}/,
]

function walk(path) {
  const full = join(root, path)
  const stat = statSync(full)
  if (stat.isDirectory()) {
    for (const name of readdirSync(full)) {
      if (name === 'node_modules' || name === '.git') continue
      walk(join(path, name))
    }
    return
  }
  const content = readFileSync(full, 'utf8')
  for (const pattern of forbidden) {
    assert.equal(pattern.test(content), false, `hygiene: ${relative(root, full)} matches ${pattern}`)
  }
}
for (const path of scanRoots) {
  if (exists(path)) walk(path)
}

const cacheDir = mkdtempSync(join(tmpdir(), 'dsh-update-indicator-npm-cache-'))
try {
  const output = execFileSync('npm', ['pack', '--dry-run', '--json', '--cache', cacheDir], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const packed = JSON.parse(output)[0]
  assert.ok(Array.isArray(packed.files), 'pack reports a file list')
  const names = new Set(packed.files.map((entry) => entry.path))
  for (const path of [
    'package.json',
    'index.js',
    'client.js',
    'cordis.patch.yml',
    'icon.svg',
    'locale/en.json',
    'locale/ja.json',
    'locale/es.json',
    'locale/fr.json',
    'locale/de.json',
    'locale/ru.json',
    'locale/pt.json',
    'locale/zh.json',
    'README.md',
    'LICENSE',
    'docs/INSTALL.md',
    'docs/USAGE.md',
    'docs/CI.md',
  ]) {
    assert.ok(names.has(path), `pack includes ${path}`)
  }
  for (const path of names) {
    assert.equal(path.includes('node_modules'), false, `pack excludes node_modules (${path})`)
    assert.equal(path.includes('.env'), false, `pack excludes .env (${path})`)
  }
} finally {
  rmSync(cacheDir, { recursive: true, force: true })
}

console.log('checks passed: manifest, patch, locales, icon, syntax, hygiene, npm pack contents')
