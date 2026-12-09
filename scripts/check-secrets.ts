#!/usr/bin/env tsx
/**
 * Fails if anything that looks like a credential is present in the source tree or the build output.
 * Run in CI before deploying:  npm run check:secrets
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, relative } from 'node:path'
import { ROOT } from './lib/repo.ts'

const PATTERNS: [string, RegExp][] = [
  ['OpenAI / Anthropic style key', /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}/],
  ['GitHub token', /\b(?:ghp|gho|ghu|ghs|ghr|github_pat)_[A-Za-z0-9_]{20,}/],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ['Private key block', /-----BEGIN (?:RSA |EC |OPENSSH |)PRIVATE KEY-----/],
  ['Bearer token literal', /\bBearer\s+[A-Za-z0-9._-]{30,}/],
]
const SKIP_DIRS = new Set(['node_modules', '.git', 'coverage'])
const SCAN_EXT = /\.(ts|tsx|js|mjs|cjs|json|jsonl|md|html|css|yml|yaml|txt|webmanifest|env)$/i

function* walk(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue
    const p = join(dir, name)
    const s = statSync(p)
    if (s.isDirectory()) yield* walk(p)
    else if (SCAN_EXT.test(name) || name.startsWith('.env')) yield p
  }
}

const hits: string[] = []
for (const file of walk(ROOT)) {
  if (file.endsWith('check-secrets.ts')) continue
  const text = readFileSync(file, 'utf8')
  for (const [label, re] of PATTERNS) if (re.test(text)) hits.push(`${relative(ROOT, file)} — ${label}`)
  if (/(^|\/)\.env(\.|$)/.test(relative(ROOT, file)) && !file.endsWith('.env.example')) hits.push(`${relative(ROOT, file)} — .env 檔不應存在於 Repository`)
}
if (existsSync(join(ROOT, 'dist'))) console.log('▸ 已一併掃描 dist/ 建置產物')

if (hits.length) {
  for (const h of hits) console.error(`  ✖ ${h}`)
  console.error(`\n✖ 偵測到 ${hits.length} 個疑似憑證，已中止。`)
  process.exit(1)
}
console.log('✔ 未偵測到憑證')
