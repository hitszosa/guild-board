import type { GuildQuest } from '../types/guild'

export type PromptMode = 'pure' | 'cli'

/**
 * Generates a TaskDock-compatible BYO-Agent prompt for a community task.
 */
export function buildQuestAgentPrompt(quest: GuildQuest, mode: PromptMode = 'pure'): string {
  const guides = quest.agent.guideFiles.length > 0 ? quest.agent.guideFiles.join(', ') : 'README.md'
  const entries =
    quest.entries.length > 0
      ? quest.entries.map((e) => `   - ${e}`).join('\n')
      : '   - 请先检索仓库对应模块目录，确认修改范围'

  const checklist =
    quest.checklist.length > 0
      ? quest.checklist.map((c) => `   - [ ] ${c}`).join('\n')
      : '   - [ ] 完成任务目标并补充相应验证或测试'

  const verifyRaw = (quest.verifyCmd || quest.agent.defaultVerifyCmd || '').trim() || '# 运行项目本地构建与测试'
  const verify = verifyRaw
    .split(/\r?\n/)
    .map((line) => `   ${line}`)
    .join('\n')

  const head =
    quest.kind === 'bug'
      ? `请帮我修复 ${quest.repo} 的社区 Bug 任务 #${quest.number}：${quest.title}`
      : `请帮我完成 ${quest.repo} 的社区任务 #${quest.number}：${quest.title}`

  const steps = [
    `1. 先阅读仓库根目录规范文档（${guides}），遵守架构边界与隐私红线。`,
    `2. 推荐入口文件（请严格围绕以下范围修改，避免顺手改动无关文件或 lockfile）：\n${entries}`,
    `3. 验收标准：\n${checklist}`,
    `4. 本地验证命令（修改完成后必须真实运行）：\n${verify}`,
    `5. 完成后按 ${quest.agent.prTemplate} 填写中文说明，在 PR 正文写上 Closes #${quest.number}，并附上真实本地验证输出。`,
  ]

  if (mode === 'cli') {
    steps.unshift(
      `0. 先在 GitHub 评论认领防撞车：gh issue comment ${quest.number} --repo ${quest.repo} --body "${quest.claimCommand}"`,
    )
  }

  return [head, '', '背景与目标：', quest.goal || quest.summary, '', '执行规范：', ...steps].join('\n')
}

export function formatRelativeTime(iso: string | null): string {
  if (!iso) return '未知时间'
  const ts = Date.parse(iso)
  if (Number.isNaN(ts)) return '未知时间'
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000))
  if (diffSec < 60) return '刚刚'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin} 分钟前`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour} 小时前`
  const diffDay = Math.floor(diffHour / 24)
  if (diffDay < 30) return `${diffDay} 天前`
  const diffMonth = Math.floor(diffDay / 30)
  if (diffMonth < 12) return `${diffMonth} 个月前`
  return `${Math.floor(diffMonth / 12)} 年前`
}
