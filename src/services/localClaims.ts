import type { LocalPendingClaim } from '../types/guild'

const STORAGE_KEY = 'osa-guild-pending-claims-v1'
const ALIAS_KEY = 'osa-guild-adventurer-alias-v1'

export function loadPendingClaims(): Record<string, LocalPendingClaim> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function savePendingClaim(questId: string, adventurerAlias = '我'): Record<string, LocalPendingClaim> {
  const current = loadPendingClaims()
  const next: Record<string, LocalPendingClaim> = {
    ...current,
    [questId]: {
      questId,
      claimedAt: new Date().toISOString(),
      adventurerAlias: adventurerAlias.trim() || '我',
    },
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // ignore quota errors
  }
  return next
}

export function removePendingClaim(questId: string): Record<string, LocalPendingClaim> {
  const current = loadPendingClaims()
  const next = { ...current }
  delete next[questId]
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // ignore storage errors
  }
  return next
}

export function loadAdventurerAlias(): string {
  try {
    return window.localStorage.getItem(ALIAS_KEY) || ''
  } catch {
    return ''
  }
}

export function saveAdventurerAlias(alias: string): void {
  try {
    window.localStorage.setItem(ALIAS_KEY, alias.trim())
  } catch {
    // ignore storage errors
  }
}
