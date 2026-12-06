import { motion } from 'motion/react'
import type { AdventurerBadge, DifficultyLevel } from '../types/guild'

interface ClaimedSealProps {
  variant: 'claimed' | 'pending' | 'done'
  assigneeLogin?: string
  assigneeAvatar?: string
  animateStamp?: boolean
  compact?: boolean
}

/**
 * Embossed wax seal / guild claim emblem stamped onto parchment notices.
 */
export function WaxSealStamp({
  variant,
  assigneeLogin,
  assigneeAvatar,
  animateStamp = false,
  compact = false,
}: ClaimedSealProps) {
  const palette =
    variant === 'claimed'
      ? {
          outer: '#8E1927',
          inner: '#B22435',
          ring: '#F4C59B',
          text: '已认领',
          sub: assigneeLogin ? `@${assigneeLogin}` : '进行中',
        }
      : variant === 'pending'
        ? {
            outer: '#B45309',
            inner: '#D97706',
            ring: '#FEF3C7',
            text: '待认领',
            sub: '请前往 GitHub 评论',
          }
        : {
            outer: '#1E5B45',
            inner: '#2A7B5D',
            ring: '#D1FAE5',
            text: '已完成',
            sub: assigneeLogin ? `@${assigneeLogin}` : '已关闭',
          }

  const SealBody = (
    <div
      className={`inline-flex items-center gap-2 select-none ${
        compact ? 'scale-90 origin-bottom-right' : ''
      }`}
    >
      <div className="relative flex items-center justify-center w-12 h-12 shrink-0 drop-shadow-[0_4px_6px_rgba(32,12,6,0.45)]">
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          {/* Irregular handmade wax perimeter */}
          <path
            d="M32 3c4 0 6 3 10 3s7-2 10 1 2 7 4 10 5 5 5 9-3 6-3 10 2 7-1 10-7 2-10 4-5 5-9 5-6-3-10-3-7 2-10-1-2-7-4-10-5-5-5-9 3-6 3-10-2-7 1-10 7-2 10-4 5-5 9-5z"
            fill={palette.outer}
          />
          <circle cx="32" cy="32" r="22" fill={palette.inner} />
          <circle
            cx="32"
            cy="32"
            r="18.5"
            fill="none"
            stroke={palette.ring}
            strokeWidth="1.4"
            strokeDasharray="2.5 2"
            opacity="0.85"
          />
          {variant === 'pending' || variant === 'done' ? (
            <motion.path
              d="M22 33.5 L29 40.5 L43 24.5"
              fill="none"
              stroke={palette.ring}
              strokeWidth="3.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={animateStamp ? { pathLength: 0 } : { pathLength: 1 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.36, delay: animateStamp ? 0.16 : 0, ease: 'easeOut' }}
            />
          ) : (
            <path
              d="M32 18 L35.5 27 L45 27.6 L37.6 33.8 L40 43 L32 37.8 L24 43 L26.4 33.8 L19 27.6 L28.5 27 Z"
              fill={palette.ring}
              opacity="0.92"
            />
          )}
        </svg>
        {assigneeAvatar && (variant === 'claimed' || variant === 'done') && (
          <img
            src={assigneeAvatar}
            alt={assigneeLogin || 'contributor'}
            className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full border-2 border-[#f8edd5] shadow-md object-cover bg-[#5c432e]"
          />
        )}
      </div>

      <div
        className="px-2 py-0.5 rounded border -rotate-2 text-left leading-tight"
        style={{
          borderColor: `${palette.outer}88`,
          backgroundColor: `${palette.outer}16`,
          color: palette.outer,
        }}
      >
        <div className="font-guild-serif text-[11px] font-bold tracking-wider uppercase">{palette.text}</div>
        <div className="font-guild-mono text-[10px] font-medium truncate max-w-[110px]">{palette.sub}</div>
      </div>
    </div>
  )

  if (!animateStamp) return SealBody

  return (
    <motion.div
      initial={{ scale: 2.3, opacity: 0, rotate: -18 }}
      animate={{ scale: 1, opacity: 1, rotate: -3 }}
      transition={{ type: 'spring', stiffness: 420, damping: 22, mass: 0.8 }}
    >
      {SealBody}
    </motion.div>
  )
}

export function DifficultyRankPill({ difficulty }: { difficulty: DifficultyLevel }) {
  const cfg = {
    'good-first': {
      label: '新手友好',
      short: '新手友好',
      className: 'bg-[#b45309]/12 text-[#8f3f06] border-[#b45309]/40',
      dot: 'bg-[#c2610c]',
    },
    standard: {
      label: '常规任务',
      short: '常规任务',
      className: 'bg-[#475569]/12 text-[#334155] border-[#475569]/35',
      dot: 'bg-[#64748b]',
    },
    advanced: {
      label: '进阶挑战',
      short: '进阶挑战',
      className: 'bg-[#a16207]/15 text-[#713f12] border-[#ca8a04]/50',
      dot: 'bg-[#ca8a04]',
    },
  }[difficulty]

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm border text-[11px] font-semibold tracking-wide ${cfg.className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  )
}

export function GuildBadgeChip({ badge }: { badge: AdventurerBadge }) {
  const map: Record<AdventurerBadge, { label: string; style: string }> = {
    'first-merge': { label: '首次合入', style: 'bg-emerald-900/12 text-emerald-900 border-emerald-800/30' },
    'cross-repo': { label: '跨仓贡献', style: 'bg-indigo-900/12 text-indigo-900 border-indigo-800/30' },
    'quest-mentor': { label: '项目维护者', style: 'bg-amber-900/15 text-amber-950 border-amber-800/35' },
    'core-builder': { label: '核心贡献者', style: 'bg-rose-900/15 text-rose-950 border-rose-800/35' },
  }
  const item = map[badge]
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-sm border text-[11px] font-medium ${item.style}`}>
      {item.label}
    </span>
  )
}

export function CornerOrnament({ difficulty }: { difficulty: DifficultyLevel }) {
  const color =
    difficulty === 'advanced' ? '#b8860b' : difficulty === 'good-first' ? '#b45309' : '#6b5b49'

  return (
    <>
      <svg
        className="pointer-events-none absolute top-2 left-2 w-4 h-4 opacity-55"
        viewBox="0 0 16 16"
        aria-hidden="true"
      >
        <path d="M1 12 V1 H12" fill="none" stroke={color} strokeWidth="1.6" />
        <path d="M4 9 V4 H9" fill="none" stroke={color} strokeWidth="1" />
      </svg>
      <svg
        className="pointer-events-none absolute top-2 right-2 w-4 h-4 opacity-55"
        viewBox="0 0 16 16"
        aria-hidden="true"
      >
        <path d="M15 12 V1 H4" fill="none" stroke={color} strokeWidth="1.6" />
        <path d="M12 9 V4 H7" fill="none" stroke={color} strokeWidth="1" />
      </svg>
      <svg
        className="pointer-events-none absolute bottom-2 left-2 w-4 h-4 opacity-55"
        viewBox="0 0 16 16"
        aria-hidden="true"
      >
        <path d="M1 4 V15 H12" fill="none" stroke={color} strokeWidth="1.6" />
      </svg>
      <svg
        className="pointer-events-none absolute bottom-2 right-2 w-4 h-4 opacity-55"
        viewBox="0 0 16 16"
        aria-hidden="true"
      >
        <path d="M15 4 V15 H4" fill="none" stroke={color} strokeWidth="1.6" />
      </svg>
    </>
  )
}
