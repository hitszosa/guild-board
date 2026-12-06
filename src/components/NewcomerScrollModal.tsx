import { useEffect } from 'react'
import { motion } from 'motion/react'
import { Compass, GitPullRequest, Stamp, X } from 'lucide-react'
import type { GuildConfigMeta } from '../types/guild'

interface NewcomerScrollModalProps {
  guild: GuildConfigMeta
  onClose: () => void
  onGoToGoodFirst: () => void
}

export function NewcomerScrollModal({ guild, onClose, onGoToGoodFirst }: NewcomerScrollModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[3px] flex items-center justify-center p-4"
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="新人冒险者三步上手指南"
        initial={{ scale: 0.92, opacity: 0, y: 16 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.94, opacity: 0, y: 12 }}
        transition={{ type: 'spring', stiffness: 360, damping: 26 }}
        onClick={(e) => e.stopPropagation()}
        className="parchment-sheet rounded-[6px] w-full max-w-xl p-6 sm:p-7 relative"
      >
        <div className="brass-pin absolute -top-2.5 left-1/2 -translate-x-1/2" aria-hidden="true" />

        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#b99968]/50">
          <div>
            <h2 className="font-guild-serif text-xl sm:text-2xl font-bold text-[#24150b]">
              新人冒险者三步上手指南
            </h2>
            <p className="text-xs text-[#694d34] mt-0.5">
              第一次参与 {guild.name} 开源项目？照着这 3 步就能顺利交出第一个 PR
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭指南"
            className="p-1.5 rounded-full bg-[#4a2c17]/10 hover:bg-[#4a2c17]/20 text-[#3c2312] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ol className="mt-5 space-y-4">
          <li className="flex gap-3.5">
            <span className="w-8 h-8 rounded-full bg-[#8f3f06] text-[#fff4d6] flex items-center justify-center shrink-0 font-guild-serif font-bold">
              <Compass className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-guild-serif text-sm font-bold text-[#24150b]">
                1. 在「项目公会榜」或「新手委托板」挑一张铜级委托
              </h3>
              <p className="text-xs leading-relaxed text-[#543a24] mt-0.5">
                带有「铜级 · 新手友好」或「AI 任务包就绪（TaskDock）」标识的委托已经写好了入口文件、验收清单和验证命令，零门槛起步。
              </p>
            </div>
          </li>

          <li className="flex gap-3.5">
            <span className="w-8 h-8 rounded-full bg-[#9e1b2a] text-[#fff4d6] flex items-center justify-center shrink-0 font-guild-serif font-bold">
              <Stamp className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-guild-serif text-sm font-bold text-[#24150b]">
                2. 盖章揭榜，并去 GitHub 评论「/认领」防撞车
              </h3>
              <p className="text-xs leading-relaxed text-[#543a24] mt-0.5">
                在委托详单点击「盖章接取委托」，一键复制 AI 任务包给你顺手的 AI 编程助手（Antigravity / Cursor / Claude Code），同时到 Issue 下发送 <code className="font-guild-mono px-1 rounded bg-[#6b4823]/12">/认领</code> 正式锁定任务。
              </p>
            </div>
          </li>

          <li className="flex gap-3.5">
            <span className="w-8 h-8 rounded-full bg-[#1e5b45] text-[#ecfdf5] flex items-center justify-center shrink-0 font-guild-serif font-bold">
              <GitPullRequest className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-guild-serif text-sm font-bold text-[#24150b]">
                3. 跑通验证命令提 PR，解锁「英雄榜」徽章
              </h3>
              <p className="text-xs leading-relaxed text-[#543a24] mt-0.5">
                按验证命令本地实跑通过后提交 PR（正文附上 <code className="font-guild-mono px-1 rounded bg-[#6b4823]/12">Closes #编号</code>）。合入后你的头像与捷报就会自动登上公会英雄榜！
              </p>
            </div>
          </li>
        </ol>

        <div className="mt-6 pt-4 border-t border-[#b99968]/50 flex flex-wrap items-center justify-between gap-3">
          {guild.contact?.showPublicGroup ? (
            <div className="text-xs text-[#5d432b]">
              卡壳了随时问学长：<strong>{guild.contact.groupName}</strong> ({guild.contact.groupNumber})
            </div>
          ) : (
            <div className="text-xs text-[#5d432b]">遇到疑问可在任意项目 Issue / Discussions 提问</div>
          )}

          <button
            type="button"
            onClick={() => {
              onClose()
              onGoToGoodFirst()
            }}
            className="px-4 py-2 rounded-md bg-[#9e1b2a] text-[#fff6e5] font-guild-serif text-xs font-bold hover:bg-[#b52233] transition cursor-pointer shadow"
          >
            直接去看新手铜级委托 →
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}
