// Real local progression missions seeded deterministically by calendar date.
// No fabricated global rankings, fake online counts or synthetic rewards.

export interface MissionDef {
  id: string
  title: string
  desc: string
  goal: number
  xp: number
  stat: 'kills' | 'matches' | 'wins' | 'airtime' | 'damage' | 'streak'
}

const pool: MissionDef[] = [
  { id: 'k5', title: 'Junction Sweeper', desc: 'Eliminate 5 opponents', goal: 5, xp: 100, stat: 'kills' },
  { id: 'k12', title: 'Chayakada Legend', desc: 'Eliminate 12 opponents', goal: 12, xp: 200, stat: 'kills' },
  { id: 'm2', title: 'Village Regular', desc: 'Complete 2 matches', goal: 2, xp: 80, stat: 'matches' },
  { id: 'w1', title: 'Naadan Champion', desc: 'Win a match', goal: 1, xp: 160, stat: 'wins' },
  { id: 'a20', title: 'Sky Tea Master', desc: 'Fly 20 seconds with jetpack', goal: 20, xp: 90, stat: 'airtime' },
  { id: 'd600', title: 'Kasavu Barrage', desc: 'Deal 600 damage', goal: 600, xp: 120, stat: 'damage' },
  { id: 's3', title: 'Unstoppable', desc: 'Reach a 3-elimination streak', goal: 3, xp: 150, stat: 'streak' },
]

export interface MissionProgress {
  day: string
  progress: Record<string, number>
  claimed: string[]
}

function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function dailyMissions(): MissionDef[] {
  const key = today()
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0
  const pick: MissionDef[] = []
  const used = new Set<number>()
  for (let k = 0; k < 4; k++) {
    let idx = Math.abs(h + k * 5) % pool.length
    while (used.has(idx)) idx = (idx + 1) % pool.length
    used.add(idx)
    pick.push(pool[idx])
  }
  return pick
}

export function ensureMissionState(raw?: MissionProgress): MissionProgress {
  const day = today()
  if (raw && raw.day === day && raw.progress && Array.isArray(raw.claimed)) return raw
  return { day, progress: {}, claimed: [] }
}

export function recordMatchMissions(
  state: MissionProgress,
  stats: { kills: number; won: boolean; airtime: number; damage: number; bestStreak: number },
): MissionProgress {
  const next = ensureMissionState(state)
  const p = { ...next.progress }
  for (const m of dailyMissions()) {
    const prev = p[m.id] || 0
    if (m.stat === 'kills') p[m.id] = prev + stats.kills
    else if (m.stat === 'matches') p[m.id] = prev + 1
    else if (m.stat === 'wins') p[m.id] = prev + (stats.won ? 1 : 0)
    else if (m.stat === 'airtime') p[m.id] = Math.round(prev + stats.airtime)
    else if (m.stat === 'damage') p[m.id] = Math.round(prev + stats.damage)
    else if (m.stat === 'streak') p[m.id] = Math.max(prev, stats.bestStreak)
  }
  return { day: next.day, progress: p, claimed: [...next.claimed] }
}

export const achievements = [
  { id: 'first_match', title: 'First Entry', desc: 'Complete your first match', check: (s: any) => s.played >= 1 },
  { id: 'first_win', title: 'First Victory', desc: 'Win a match at Naadan Junction', check: (s: any) => s.wins >= 1 },
  { id: 'elims_10', title: 'Sharp Shooter', desc: 'Score 10 lifetime eliminations', check: (s: any) => s.kills >= 10 },
  { id: 'elims_50', title: 'Village Ace', desc: 'Score 50 lifetime eliminations', check: (s: any) => s.kills >= 50 },
  { id: 'tutorial', title: 'Bootcamp Grad', desc: 'Complete the guided onboarding', check: (s: any) => !!s.onboarded },
  { id: 'custom_hero', title: 'Style Icon', desc: 'Create and save a custom hero', check: (s: any) => (s.heroes?.length || 0) >= 1 },
]
