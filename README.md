# HITSZ OSA 开源项目看板 (`hitszosa/guild-board`)

> 面向 **HITSZ Open Source Association ([`hitszosa`](https://github.com/hitszosa))** 的开源项目发现与任务认领看板。  
> 以 **TaskDock** 作为底层任务引擎、以 **GitHub Organization** 作为数据源——**零服务器、低人工维护、换届不荒废**。
>
> **在线体验**：https://hitszosa.github.io/guild-board/

## 核心特性

- **木板公告栏 & 纸质卡片视觉体验**
  - 木纹公告板 + 金属图钉/胶带固定的纸质项目卡片 + 难度角纹
  - 流畅的卡片展开详情动画与「认领此任务」盖章打勾动效（支持可开关 Web Audio 音效与日间/夜间模式切换）
  - 已在 GitHub 认领的任务自动在卡片角落盖上带认领者头像的红色火漆印章
- **三大功能视图**
  1. **项目列表**：展示全协会公开项目、活跃度、招募方向、技术栈、TaskDock 接入标识与维护者，点击展开项目详情与开放任务
  2. **任务广场**：跨项目聚合所有 TaskDock 标准化任务与普通仓库的 `good first issue`，按项目/难度/状态筛选
  3. **贡献者 & 动态**：全协会维护者与贡献者名录（含 6 阶 OSA 印章等级与个人贡献档案）+ 最新合入 PR / Release 近期动态
- **极低维护成本（防荒废架构）**
  - 90% 数据由 [`scripts/sync-org.mjs`](./scripts/sync-org.mjs) 通过 GitHub API + 自动探测仓库 `taskdock-data` 分支拉取
  - 仅需维护一份极简 [`projects.yml`](./projects.yml) 覆盖置顶/隐藏、招新角色、负责人与交流群开关
  - 已内置 [`.github/workflows/sync-and-deploy.yml`](./.github/workflows/sync-and-deploy.yml)，每 30 分钟自动同步并部署到 GitHub Pages（同样兼容 Cloudflare Pages）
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
