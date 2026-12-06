import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  Check,
  CheckSquare,
  Copy,
  Cpu,
  ExternalLink,
  FileCode2,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Stamp,
  Terminal,
  X,
} from 'lucide-react'
import type { GuildQuest, LocalPendingClaim } from '../types/guild'
import { buildQuestAgentPrompt } from '../services/agentPrompt'
import { verifyQuestLiveStatus, type LiveQuestPatch } from '../services/githubLiveCheck'
import { CornerOrnament, DifficultyRankPill, WaxSealStamp } from './WaxSealBadge'

interface QuestDetailModalProps {
  quest: GuildQuest
  pendingClaim?: LocalPendingClaim
  onClose: () => void
  onClaimLocal: (questId: string) => void
  onReleaseLocal: (questId: string) => void
  onQuestLiveUpdate: (questId: string, patch: LiveQuestPatch) => void
}

export function QuestDetailModal({
  quest,
  pendingClaim,
  onClose,
  onClaimLocal,
  onReleaseLocal,
  onQuestLiveUpdate,
}: QuestDetailModalProps) {
  const [justStamped, setJustStamped] = useState(false)
  const [liveStatusChanged, setLiveStatusChanged] = useState(false)
  const [liveCheckState, setLiveCheckState] = useState<'checking' | 'verified' | 'fallback'>('checking')
  const [copiedKey, setCopiedKey] = useState<'claim' | 'prompt' | 'verify' | null>(null)
  const [promptMode, setPromptMode] = useState<'pure' | 'cli'>('pure')

  const isDoneOnGitHub = quest.status === 'done' || quest.state === 'closed'
  const isClaimedOnGitHub = !isDoneOnGitHub && quest.status === 'claimed'
  const isUnavailableToClaim = isDoneOnGitHub || isClaimedOnGitHub
  const isPendingLocal = !isUnavailableToClaim && Boolean(pendingClaim)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setLiveCheckState('checking')
    setLiveStatusChanged(false)

    verifyQuestLiveStatus(quest, controller.signal).then((patch) => {
      if (!active) return
      if (!patch) {
        setLiveCheckState('fallback')
        return
      }
      setLiveCheckState('verified')
      const statusShifted =
        patch.status !== quest.status ||
        patch.state !== quest.state ||
        (patch.assignees[0]?.login || '') !== (quest.assignees[0]?.login || '')
      if (statusShifted && (patch.status === 'claimed' || patch.status === 'done')) {
        setLiveStatusChanged(true)
      }
      onQuestLiveUpdate(quest.id, patch)
    })

    return () => {
      active = false
      controller.abort()
    }
    // Only trigger live check once per opened quest id
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quest.id])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function copyText(key: 'claim' | 'prompt' | 'verify', text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000)
    } catch {
      // clipboard blocked fallback
    }
  }

  function handleAcceptQuest() {
    setJustStamped(true)
    onClaimLocal(quest.id)
  }

  const aiPrompt = buildQuestAgentPrompt(quest, promptMode)

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/72 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={quest.title}
        layoutId={`quest-card-${quest.id}`}
        animate={
          justStamped
            ? { y: [0, 4, -2, 0], scale: [1, 0.992, 1.004, 1] }
            : { y: 0, scale: 1 }
        }
        transition={{ duration: 0.32 }}
        onClick={(e) => e.stopPropagation()}
        className="parchment-sheet rounded-[6px] w-full max-w-2xl max-h-[89vh] flex flex-col overflow-hidden relative my-auto"
      >
        <CornerOrnament difficulty={quest.difficulty} />
        <div className="brass-pin absolute top-2.5 left-1/2 -translate-x-1/2 z-10" aria-hidden="true" />

        {/* Header */}
        <div className="px-6 sm:px-7 pt-8 pb-4 border-b border-[#b99968]/50 flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="font-guild-mono text-xs font-semibold px-2 py-0.5 rounded-sm bg-[#3b2314]/10 text-[#4c2f1a]">
                {quest.projectName} · #{quest.number}
              </span>
              <DifficultyRankPill difficulty={quest.difficulty} />
              {quest.source === 'taskdock' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-[#1f4f6b]/14 text-[#163f58] border border-[#1f4f6b]/30 text-[11px] font-semibold">
                  <Cpu className="w-3 h-3" />
                  TaskDock 4 段式任务协议
                </span>
              )}
              {liveCheckState === 'checking' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-[#6b4823]/10 text-[#6d5137] text-[10px] font-medium">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  校验 GitHub 状态…
                </span>
              )}
              {liveCheckState === 'verified' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-emerald-900/10 text-emerald-900 border border-emerald-800/25 text-[10px] font-semibold">
                  <ShieldCheck className="w-3 h-3" />
                  已与 GitHub 实时校对
                </span>
              )}
            </div>
            <h2 className="font-guild-serif text-xl sm:text-2xl font-bold text-[#24150b] leading-snug">
              {quest.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭任务详情"
            className="p-2 rounded-full bg-[#4a2c17]/12 hover:bg-[#4a2c17]/22 text-[#3c2312] transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 sm:px-7 py-5 overflow-y-auto parchment-scroll space-y-5">
          {/* Status Stamp Banner if Closed, Claimed, or Locally Stamped */}
          <AnimatePresence mode="wait">
            {isDoneOnGitHub && (
              <motion.div
                key="gh-done"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 rounded-md bg-emerald-900/8 border border-emerald-800/35 flex flex-wrap items-center justify-between gap-3"
              >
                <WaxSealStamp
                  variant="done"
                  assigneeLogin={(quest.assignees[0] || quest.completedBy)?.login}
                  assigneeAvatar={(quest.assignees[0] || quest.completedBy)?.avatarUrl}
                  animateStamp={liveStatusChanged}
                />
                <div className="text-xs text-emerald-950 max-w-sm">
                  {liveStatusChanged ? '实时校验发现：' : ''}
                  {(quest.assignees[0] || quest.completedBy)?.login ? (
                    <>
                      该任务已由 <strong>@{(quest.assignees[0] || quest.completedBy)?.login}</strong> 完成并关闭，你可以挑选其他开放中的任务。
                    </>
                  ) : (
                    '该 Issue 在 GitHub 上已关闭/完成，你可以挑选其他开放中的任务。'
                  )}
                </div>
              </motion.div>
            )}

            {isClaimedOnGitHub && (
              <motion.div
                key="gh-claimed"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 rounded-md bg-[#9e1b2a]/8 border border-[#9e1b2a]/35 flex flex-wrap items-center justify-between gap-3"
              >
                <WaxSealStamp
                  variant="claimed"
                  assigneeLogin={quest.assignees[0]?.login}
                  assigneeAvatar={quest.assignees[0]?.avatarUrl}
                  animateStamp={liveStatusChanged}
                />
                <div className="text-xs text-[#691c25] max-w-sm">
                  {liveStatusChanged ? '实时校验发现：' : ''}
                  该任务已由 <strong>@{quest.assignees[0]?.login || '社区成员'}</strong> 在 GitHub 上认领。你可以前往 Issue 参与讨论，或挑选其他可认领任务。
                </div>
              </motion.div>
            )}

            {isPendingLocal && (
              <motion.div
                key="local-pending"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-4 rounded-md bg-amber-900/10 border-2 border-amber-700/45 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <WaxSealStamp variant="pending" animateStamp={justStamped} />
                  <button
                    type="button"
                    onClick={() => {
                      setJustStamped(false)
                      onReleaseLocal(quest.id)
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7c4d19] hover:text-[#4e2f0e] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    取消本地标记
                  </button>
                </div>

                <div className="text-xs text-[#4f3112] leading-relaxed bg-[#fff9ec]/80 rounded p-3 border border-amber-800/20">
                  <strong className="text-[#8f3f06]">下一步 · 前往 GitHub 完成正式认领：</strong>
                  已在本地标记该任务。请前往 GitHub Issue 评论发送{' '}
                  <code className="font-guild-mono px-1.5 py-0.5 rounded bg-amber-900/10 font-semibold">
                    {quest.claimCommand}
                  </code>{' '}
                  以正式锁定认领（下次快照同步后将自动展示你的认领状态与头像）。
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyText('claim', quest.claimCommand)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-[#f5e3be] text-[#3a2110] border border-[#b48b53] hover:bg-[#fff0ce] transition cursor-pointer"
                  >
                    {copiedKey === 'claim' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'claim' ? '已复制认领评论' : `复制评论「${quest.claimCommand}」`}
                  </button>

                  <a
                    href={quest.commentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-bold bg-[#9e1b2a] text-[#fff6e5] hover:bg-[#b52233] transition shadow"
                  >
                    前往 GitHub 评论认领
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Goal */}
          <section>
            <h3 className="font-guild-serif text-sm font-bold text-[#6e4722] uppercase tracking-wider mb-1.5">
              背景与目标
            </h3>
            <p className="text-sm leading-relaxed text-[#2f1e11] whitespace-pre-line">
              {quest.goal || quest.summary || '请前往 GitHub Issue 查看完整描述。'}
            </p>
          </section>

          {/* Entry files (TaskDock) */}
          {quest.entries.length > 0 && (
            <section>
              <h3 className="font-guild-serif text-sm font-bold text-[#6e4722] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <FileCode2 className="w-4 h-4" />
                推荐入口文件
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {quest.entries.map((file) => (
                  <code
                    key={file}
                    className="font-guild-mono text-xs px-2.5 py-1 rounded bg-[#3b2314]/8 text-[#3a2211] border border-[#9f7d50]/35"
                  >
                    {file}
                  </code>
                ))}
              </div>
            </section>
          )}

          {/* Checklist */}
          {quest.checklist.length > 0 && (
            <section>
              <h3 className="font-guild-serif text-sm font-bold text-[#6e4722] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <CheckSquare className="w-4 h-4" />
                验收标准
              </h3>
              <ul className="space-y-1.5">
                {quest.checklist.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm text-[#352315]">
                    <span className="mt-1 w-3.5 h-3.5 rounded-sm border border-[#8c6438] bg-[#fff9ec] shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Verify command */}
          {quest.verifyCmd && (
            <section>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <h3 className="font-guild-serif text-sm font-bold text-[#6e4722] uppercase tracking-wider flex items-center gap-1.5">
                  <Terminal className="w-4 h-4" />
                  本地验证命令
                </h3>
                <button
                  type="button"
                  onClick={() => copyText('verify', quest.verifyCmd)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7a4b19] hover:text-[#4c2e10] cursor-pointer"
                >
                  {copiedKey === 'verify' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === 'verify' ? '已复制' : '复制命令'}
                </button>
              </div>
              <pre className="font-guild-mono text-xs p-3 rounded bg-[#28180e] text-[#f6e4c1] overflow-x-auto border border-[#6e4927]">
                <code>{quest.verifyCmd}</code>
              </pre>
            </section>
          )}

          {/* BYO-Agent AI Task Pack */}
          <section className="rounded-md bg-[#fff9eb]/80 border border-[#bda070]/65 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#8f3f06]" />
                <span className="font-guild-serif text-sm font-bold text-[#24150b]">
                  AI 协作提示词（可直接粘贴给 Antigravity / Claude Code / Cursor）
                </span>
              </div>
              <div className="inline-flex rounded border border-[#b48f5a]/60 overflow-hidden text-[11px]">
                <button
                  type="button"
                  onClick={() => setPromptMode('pure')}
                  className={`px-2 py-0.5 cursor-pointer ${
                    promptMode === 'pure' ? 'bg-[#4c2e19] text-[#fff4d6]' : 'bg-transparent text-[#5a3b20]'
                  }`}
                >
                  纯净提示词
                </button>
                <button
                  type="button"
                  onClick={() => setPromptMode('cli')}
                  className={`px-2 py-0.5 cursor-pointer ${
                    promptMode === 'cli' ? 'bg-[#4c2e19] text-[#fff4d6]' : 'bg-transparent text-[#5a3b20]'
                  }`}
                >
                  含 gh 认领命令
                </button>
              </div>
            </div>

            <pre className="font-guild-mono text-[11px] leading-relaxed p-3 rounded bg-[#f3e3c2]/75 text-[#3a2515] max-h-36 overflow-y-auto parchment-scroll whitespace-pre-wrap border border-[#c7a879]/50">
              {aiPrompt}
            </pre>

            <button
              type="button"
              onClick={() => copyText('prompt', aiPrompt)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-[#4c2e19] text-[#fff4d6] hover:bg-[#663e22] transition cursor-pointer"
            >
              {copiedKey === 'prompt' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedKey === 'prompt' ? '已复制完整 AI 提示词' : '一键复制 AI 协作提示词'}
            </button>
          </section>
        </div>

        {/* Sticky Footer Action Bar */}
        <div className="px-6 sm:px-7 py-3.5 border-t border-[#b99968]/50 bg-[#eedcb9]/80 flex flex-wrap items-center justify-between gap-3">
          <a
            href={quest.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5a3b20] hover:text-[#2b180b]"
          >
            在 GitHub 查看原 Issue #{quest.number}
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          {!isUnavailableToClaim && !isPendingLocal && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleAcceptQuest}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-gradient-to-b from-[#b52233] to-[#871422] text-[#fff6e5] font-guild-serif text-sm font-bold tracking-wide shadow-[0_6px_16px_rgba(135,20,34,0.42)] border border-[#f5c08d]/45 cursor-pointer"
            >
              <Stamp className="w-4 h-4" />
              认领此任务
            </motion.button>
          )}

          {isUnavailableToClaim && (
            <button
              type="button"
              disabled
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#7c654d]/35 text-[#5c4632] font-guild-serif text-sm font-bold border border-[#8c7258]/40 cursor-not-allowed"
            >
              <Stamp className="w-4 h-4 opacity-60" />
              {isDoneOnGitHub ? '任务已关闭' : '已被他人认领'}
            </button>
          )}

          {isPendingLocal && (
            <a
              href={quest.commentUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#1e5b45] text-[#ecfdf5] font-guild-serif text-sm font-bold shadow cursor-pointer hover:bg-[#256f54] transition"
            >
              <Check className="w-4 h-4" />
              前往 GitHub 评论认领 →
            </a>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}
