# AGENTS.md — hitszosa/guild-board

This repository is the **HITSZ OSA 开源项目看板** (`hitszosa/guild-board`), a zero-server React + TypeScript + Vite static portal backed by GitHub Org + TaskDock snapshots, and uses **TaskDock** (headless mode) for community task coordination.

## Repository Map
- `projects.yml` — declarative OSA org configuration & project metadata overrides
- `scripts/sync-org.mjs` & `scripts/sync-org.test.mjs` — zero-dependency Node >= 20 snapshot sync engine & unit tests
- `src/services/` — static snapshot provider, zero-server GitHub/TaskDock live freshness check, agent prompt builder
- `src/components/` — noticeboard cards, modals, wax seals, contributor 6-tier OSA rank stamps
- `src/utils/contributorRank.ts` — deterministic contributor XP & 6-tier rank calculation

## Design Constraints
- **Zero-server runtime**: keep runtime cost `$0`; all browser GitHub API calls must degrade silently on 403/429 rate limits.
- **Copy tone**: keep the wooden noticeboard / wax-seal visual aesthetic, but use clean, standard Chinese open-source community copy (no RPG/chuunibyou phrasing).
- **Privacy**: never commit tokens, credentials, or private group numbers (`guild.contact.showPublicGroup` stays `false` unless explicitly approved).

## Task Protocol
Every community task issue follows the TaskDock 4-section Markdown format:
1. `### Goal` (or `### 目标`)
2. `### Entry Files` (or `### 入口文件`)
3. `### Checklist` (or `### 验收清单`)
4. `### Verify Command` (or `### 验证命令`)

## Contributor Workflow
1. Comment `/认领` (or `/claim`) on an available issue before opening a PR.
2. Keep changes strictly scoped to the issue Goal and Entry Files.
3. Run the default verification command locally and paste the output in your PR (`Closes #<number>`):
   ```sh
   npm run test:sync && npm run build
   ```
4. Never commit `.env`, private keys, tokens, or personal files.
