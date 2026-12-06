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
        aria-label="新人参与开源指南"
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
              新人参与开源指南
            </h2>
            <p className="text-xs text-[#694d34] mt-0.5">
              第一次参与 {guild.name} 的项目？按以下 3 步即可完成你的第一个 Pull Request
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
                1. 在「项目列表」或「任务广场」挑选「新手友好」任务
              </h3>
              <p className="text-xs leading-relaxed text-[#543a24] mt-0.5">
                带有「新手友好（Good First Issue）」或「TaskDock」标识的任务包含清晰的目标说明、入口文件与验证命令，适合零基础起步。
              </p>
            </div>
          </li>

          <li className="flex gap-3.5">
            <span className="w-8 h-8 rounded-full bg-[#9e1b2a] text-[#fff4d6] flex items-center justify-center shrink-0 font-guild-serif font-bold">
              <Stamp className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-guild-serif text-sm font-bold text-[#24150b]">
                2. 认领任务，避免重复开发
              </h3>
              <p className="text-xs leading-relaxed text-[#543a24] mt-0.5">
                在任务详情页点击「认领此任务」，可一键复制 AI 协作提示词配合开发，并前往 GitHub Issue 评论认领（TaskDock 仓库直接发送 <code className="font-guild-mono px-1 rounded bg-[#6b4823]/12">/认领</code>）。
              </p>
            </div>
          </li>

          <li className="flex gap-3.5">
            <span className="w-8 h-8 rounded-full bg-[#1e5b45] text-[#ecfdf5] flex items-center justify-center shrink-0 font-guild-serif font-bold">
              <GitPullRequest className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-guild-serif text-sm font-bold text-[#24150b]">
                3. 本地验证通过后提交 PR
              </h3>
              <p className="text-xs leading-relaxed text-[#543a24] mt-0.5">
                完成修改并本地跑通测试后发起 Pull Request（正文写明 <code className="font-guild-mono px-1 rounded bg-[#6b4823]/12">Closes #编号</code>）。合入后你的贡献记录与近期动态将自动同步到看板。
              </p>
            </div>
          </li>
        </ol>

        <div className="mt-6 pt-4 border-t border-[#b99968]/50 flex flex-wrap items-center justify-between gap-3">
          {guild.contact?.showPublicGroup ? (
            <div className="text-xs text-[#5d432b]">
              遇到问题欢迎交流：<strong>{guild.contact.groupName}</strong> ({guild.contact.groupNumber})
            </div>
          ) : (
            <div className="text-xs text-[#5d432b]">遇到疑问欢迎直接在对应仓库的 Issue / Discussions 提问</div>
          )}

          <button
            type="button"
            onClick={() => {
              onClose()
              onGoToGoodFirst()
            }}
            className="px-4 py-2 rounded-md bg-[#9e1b2a] text-[#fff6e5] font-guild-serif text-xs font-bold hover:bg-[#b52233] transition cursor-pointer shadow"
          >
            浏览新手友好任务 →
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}
