import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseYaml } from './yaml-lite.mjs'
import {
  buildDemoSnapshot,
  classifyActivity,
  computeAdventurerBadges,
  extractReadmeSummary,
  normalizeGitHubIssue,
  normalizeTaskDockTask,
} from './sync-org.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

test('parseYaml parses projects.yml with nested objects and override lists', () => {
  const raw = fs.readFileSync(path.resolve(__dirname, '../projects.yml'), 'utf8')
  const parsed = parseYaml(raw)
  assert.equal(parsed.schema, 1)
  assert.equal(parsed.guild.org, 'hitszosa')
  assert.equal(typeof parsed.guild.contact.showPublicGroup, 'boolean')
  assert.equal(parsed.discovery.autoDiscover, true)
  assert.ok(Array.isArray(parsed.overrides))
  assert.ok(parsed.overrides.length >= 3)
  assert.ok(String(parsed.overrides[0].repo).startsWith('hitszosa/'))
  assert.ok(Array.isArray(parsed.overrides[0].seekingRoles))
})

test('classifyActivity handles active, steady, dormant, and archived thresholds', () => {
  const now = Date.parse('2026-12-06T00:00:00Z')
  assert.equal(classifyActivity('2026-12-01T00:00:00Z', false, { activeDays: 45, dormantDays: 150 }, now), 'active')
  assert.equal(classifyActivity('2026-09-15T00:00:00Z', false, { activeDays: 45, dormantDays: 150 }, now), 'steady')
  assert.equal(classifyActivity('2025-01-01T00:00:00Z', false, { activeDays: 45, dormantDays: 150 }, now), 'dormant')
  assert.equal(classifyActivity('2026-12-05T00:00:00Z', true, { activeDays: 45, dormantDays: 150 }, now), 'archived')
})

test('normalizeTaskDockTask and normalizeGitHubIssue produce unified quest schema', () => {
  const tdQuest = normalizeTaskDockTask(
    {
      number: 42,
      title: 'Compact mode',
      status: 'available',
      difficulty: 'good-first',
      entries: ['board/src/a.js'],
      checklist: ['Works'],
      verifyCmd: 'npm test',
    },
    'kajimi16/taskdock',
    'TaskDock',
    { guideFiles: ['AGENTS.md'], prTemplate: '.github/pull_request_template.md', defaultVerifyCmd: 'npm test' },
    '/认领',
  )
  assert.equal(tdQuest.source, 'taskdock')
  assert.equal(tdQuest.id, 'kajimi16/taskdock#42')
  assert.equal(tdQuest.claimCommand, '/认领')

  const ghQuest = normalizeGitHubIssue(
    {
      number: 12,
      title: 'Add aria attributes',
      html_url: 'https://github.com/osa/ui/issues/12',
      state: 'open',
      labels: [{ name: 'good first issue' }],
      assignees: [],
      body: 'Improve accessibility for mobile nav.',
    },
    'osa/ui',
    'OSA UI',
    ['good first issue'],
  )
  assert.equal(ghQuest.source, 'github-issue')
  assert.equal(ghQuest.difficulty, 'good-first')
  assert.equal(ghQuest.status, 'available')
})

test('computeAdventurerBadges awards badges accurately', () => {
  const badges = computeAdventurerBadges({ commits: 50, mergedPrs: 12, projects: ['A', 'B'], maintains: ['A'] })
  assert.deepEqual(badges, ['first-merge', 'cross-repo', 'quest-mentor', 'core-builder'])
})

test('extractReadmeSummary extracts subtitle or first paragraph and skips badges/HTML', () => {
  const md = [
    '<div align="center">',
    '# mcpm',
    '### mc package manager — 命令行 / TUI Minecraft 服务器与 Mod 管理工具',
    '[![CI](https://example.com/ci.svg)](https://example.com)',
    '[English](./README.md) · [安装](#安装)',
    '</div>',
  ].join('\n')
  assert.equal(extractReadmeSummary(md), 'mc package manager — 命令行 / TUI Minecraft 服务器与 Mod 管理工具')

  const prose = '# @hitszosa/ui\n\n面向 Astro 的 HITSZ OSA [共享 UI 包](https://osa.moe)。\n\n## 安装\n'
  assert.equal(extractReadmeSummary(prose), '面向 Astro 的 HITSZ OSA 共享 UI 包。')
})

test('buildDemoSnapshot returns valid metrics and rich guild dataset', () => {
  const snap = buildDemoSnapshot()
  assert.equal(snap.schema, 1)
  assert.equal(snap.projects.length, 6)
  assert.ok(snap.quests.length >= 10)
  assert.equal(snap.metrics.totalProjects, snap.projects.length)
  assert.equal(snap.metrics.taskdockProjects, 3)
  assert.ok(snap.adventurers.length >= 6)
  assert.ok(snap.chronicle.length >= 5)
})
