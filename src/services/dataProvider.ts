import type { GuildDataProvider, OrgSnapshot } from '../types/guild'

export class StaticSnapshotProvider implements GuildDataProvider {
  private readonly snapshotUrl: string

  constructor(snapshotUrl = `${import.meta.env.BASE_URL}data/org-snapshot.json`) {
    this.snapshotUrl = snapshotUrl
  }

  async loadSnapshot(): Promise<OrgSnapshot> {
    const res = await fetch(this.snapshotUrl, { cache: 'no-cache' })
    if (!res.ok) {
      throw new Error(`无法读取项目看板快照 (${res.status})`)
    }
    const data = (await res.json()) as OrgSnapshot
    if (!data || !Array.isArray(data.projects) || !Array.isArray(data.quests)) {
      throw new Error('项目看板快照格式无效')
    }
    return data
  }
}

export const defaultGuildDataProvider: GuildDataProvider = new StaticSnapshotProvider()
