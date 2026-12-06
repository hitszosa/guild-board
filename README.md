# HITSZ OSA 开源冒险者公会 · 项目委托板 (`osa-guild-board`)

> 面向 **HITSZ Open Source Association ([`hitszosa`](https://github.com/hitszosa))** 的「冒险者公会木板」风格项目发现与任务认领门户。  
> 以 **TaskDock** 作为底层任务引擎、以 **GitHub Organization** 作为唯一数据源——**零服务器、低人工维护、换届不荒废**。
>
> **在线体验**：https://kajimi16.github.io/osa-guild-board/

## 核心特性

- **冒险者公会木板视觉体验**
  - 木纹公告板 + 铜钉/胶带固定的微倾羊皮纸委托单 + 铜/银/金等级边纹
  - RPG 风格的「揭纸放大」Shared-Layout 过渡动画
  - **两步仪式感接单动效**：点击「盖章接取委托」触发火漆印章落下 + 墨迹打勾 + 纸张微震 + 可开关 Web Audio 物理音效，本地打上待签契约印记并展开「复制 `/认领` + 一键复制 AI 任务包 + 直达 GitHub Issue」行动栏
  - 已在 GitHub 认领的委托自动在纸张角落盖上带认领者头像的红色火漆徽章
  - 支持「日间木厅 / 夜间酒馆油灯」双主题与音效一键静音
- **三大木质路标页签**
  1. **项目公会榜**：展示全协会公开项目、活跃度脉搏、招新角色、技术栈、TaskDock 接入标识与负责人，点击展开详情及本项目子委托
  2. **新手委托板**：跨项目聚合所有 TaskDock 标准化任务与普通仓库的 `good first issue`，按项目/难度/状态筛选
  3. **英雄榜 & 酒馆捷报**：全协会贡献者名录与徽章 + 最新合入 PR / Release 动态时间线
- **极低维护成本（防荒废架构）**
  - 90% 数据由 [`scripts/sync-org.mjs`](./scripts/sync-org.mjs) 通过 GitHub API + 自动探测仓库 `taskdock-data` 分支拉取
  - 仅需维护一份极简 [`projects.yml`](./projects.yml) 覆盖置顶/隐藏、招新角色、负责人与交流群开关
  - 已内置 [`.github/workflows/sync-and-deploy.yml`](./.github/workflows/sync-and-deploy.yml)，每 2 小时自动同步并部署到 GitHub Pages（同样兼容 Cloudflare Pages）
  - 前端数据访问通过 [`src/services/dataProvider.ts`](./src/services/dataProvider.ts) 抽象，二期可无缝切换至 Serverless API / GitHub OAuth

## 本地快速启动

```bash
npm install
npm run sync:demo   # 生成演示数据快照（public/data/org-snapshot.json）
npm run dev         # 启动本地开发服务器
```

## 接入你们协会的真实 GitHub Organization

1. 编辑根目录 [`projects.yml`](./projects.yml)，将 `guild.org` 改为协会的 GitHub Organization 名称，并按需补充少量核心项目的 `overrides`（如 `recruiting`、`seekingRoles`、`joinChannel`、`taskdockUrl`）。
2. 本地试拉真实数据（建议设置 `GITHUB_TOKEN` 避免匿名 60 次/小时限流）：
   ```powershell
   $env:GITHUB_TOKEN="ghp_xxx"
   npm run sync
   ```
3. 推送到 GitHub 仓库并在 Settings → Pages 中选择 **GitHub Actions**，工作流会自动定时同步并发布。

## 测试与构建

```bash
npm run test:sync   # 运行 YAML 解析与同步聚合引擎单元测试
npm run build       # TypeScript 类型检查 + Vite 生产构建
```
