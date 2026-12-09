#!/usr/bin/env tsx
/**
 * Validate the JSON data repository and compile it into the static bundle the site reads.
 *
 *   npm run validate:data          # validate data/ only (CI gate), writes nothing
 *   npm run build:data             # validate data/ + write public/generated/*
 *   tsx scripts/build-data.ts --demo   # use data-demo/ (clearly-labelled demo records)
 *
 * Exits with code 1 on any validation error, so CI blocks the deploy.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import site from '../site.config.json' with { type: 'json' }
import type { Database, DataManifest } from '../src/types/data.ts'
import { ROOT, loadRepo, printIssues, validateRepo } from './lib/repo.ts'

const args = new Set(process.argv.slice(2))
const demo = args.has('--demo')
const checkOnly = args.has('--check')
const dataDir = join(ROOT, demo ? 'data-demo' : 'data')

console.log(`▸ 驗證資料：${demo ? 'data-demo/（展示資料）' : 'data/（正式資料）'}`)
const repo = loadRepo(dataDir)
const issues = validateRepo(repo, { allowDemo: demo, dailyMax: site.daily_brief_max_items })
const { errors } = printIssues(issues)
if (errors > 0) {
  console.error('\n✖ 資料驗證失敗，已中止。')
  process.exit(1)
}
// industry-chain tagging progress (informational; untagged records are shown as 「待分類」)
{
  const co = repo.companies.filter((x) => x.record.chain_category_ids?.length).length
  const pr = repo.products.filter((x) => x.record.chain_category_ids?.length).length
  console.log(`▸ 產業鏈分類：企業 ${co}/${repo.companies.length}、產品 ${pr}/${repo.products.length} 已標記（其餘列為待分類）`)
}
if (checkOnly) {
  console.log('✔ 資料驗證通過')
  process.exit(0)
}

const byDateDesc = (a: string | null | undefined, b: string | null | undefined) => (b ?? '').localeCompare(a ?? '')
const companies = repo.companies.map((x) => x.record).sort((a, b) => a.name_en.localeCompare(b.name_en))
const products = repo.products.map((x) => x.record).sort((a, b) => a.name.localeCompare(b.name))
const events = repo.events
  .map((x) => x.record)
  .sort((a, b) => byDateDesc(a.event_date ?? a.published_date, b.event_date ?? b.published_date))
const relationships = repo.relationships.map((x) => x.record)
const daily = repo.daily.map((x) => x.record).sort((a, b) => byDateDesc(a.date, b.date))

const allUpdated = [...companies, ...products, ...events, ...relationships, ...daily].map((r) => r.updated_at).sort()

const manifest: DataManifest = {
  schema_version: 1,
  generated_at: new Date().toISOString(),
  data_updated_at: allUpdated.at(-1) ?? null,
  demo,
  counts: {
    companies: companies.length,
    products: products.length,
    events: events.length,
    relationships: relationships.length,
    daily_briefs: daily.length,
    countries: new Set(companies.map((c) => c.headquarters.country_code)).size,
  },
  latest_daily: daily[0]?.date ?? null,
}

const db: Database = { manifest, categories: repo.categories, companies, products, events, relationships, daily }

const out = join(ROOT, 'public', 'generated')
mkdirSync(out, { recursive: true })
writeFileSync(join(out, 'db.json'), JSON.stringify(db))
writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2))

// PWA manifest generated from site.config.json so the name lives in one place.
writeFileSync(
  join(ROOT, 'public', 'manifest.webmanifest'),
  JSON.stringify(
    {
      name: site.name,
      short_name: site.short_name,
      description: site.description,
      start_url: './',
      scope: './',
      display: 'standalone',
      background_color: '#0a0f1a',
      theme_color: '#0a0f1a',
      lang: site.language,
      icons: [{ src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
    },
    null,
    2,
  ),
)

console.log(
  `✔ 已輸出 public/generated/db.json — 企業 ${manifest.counts.companies}、產品 ${manifest.counts.products}、事件 ${manifest.counts.events}、關係 ${manifest.counts.relationships}、日報 ${manifest.counts.daily_briefs}${demo ? '（DEMO）' : ''}`,
)
