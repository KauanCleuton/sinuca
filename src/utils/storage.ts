import type { PlayerData, MatchRecord, PlayerStats, PlayerInventory } from '../types';

const KEY = 'sinuca_pro_v1';

export function defaultStats(): PlayerStats {
  return {
    gamesPlayed: 0, gamesWon: 0, gamesLost: 0,
    totalShots: 0, ballsPocketed: 0, foulsCommitted: 0,
    highestWinStreak: 0, currentWinStreak: 0,
    coinsEarned: 0, coinsLost: 0,
  };
}

export function defaultInventory(): PlayerInventory {
  return {
    cues: ['cue_classic'], tables: ['table_green'],
    themes: ['theme_dark'], avatars: ['avatar_default'],
    equippedCue: 'cue_classic', equippedTable: 'table_green',
    equippedTheme: 'dark', equippedAvatar: 'avatar_default',
  };
}

export function loadPlayer(): PlayerData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as PlayerData;
  } catch {}
  return {
    name: 'Jogador',
    coins: 10000,
    stats: defaultStats(),
    inventory: defaultInventory(),
    achievements: [],
    matchHistory: [],
  };
}

export function savePlayer(data: PlayerData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {}
}

export function recordMatch(
  data: PlayerData,
  record: Omit<MatchRecord, 'id' | 'date'>,
): PlayerData {
  const match: MatchRecord = { ...record, id: crypto.randomUUID(), date: Date.now() };
  const updated: PlayerData = {
    ...data,
    coins: data.coins + record.coinChange,
    matchHistory: [match, ...data.matchHistory.slice(0, 99)],
    stats: {
      ...data.stats,
      gamesPlayed: data.stats.gamesPlayed + 1,
      gamesWon:    record.won ? data.stats.gamesWon + 1 : data.stats.gamesWon,
      gamesLost:   !record.won ? data.stats.gamesLost + 1 : data.stats.gamesLost,
      currentWinStreak: record.won ? data.stats.currentWinStreak + 1 : 0,
      highestWinStreak: record.won
        ? Math.max(data.stats.highestWinStreak, data.stats.currentWinStreak + 1)
        : data.stats.highestWinStreak,
      coinsEarned: record.coinChange > 0 ? data.stats.coinsEarned + record.coinChange : data.stats.coinsEarned,
      coinsLost:   record.coinChange < 0 ? data.stats.coinsLost + Math.abs(record.coinChange) : data.stats.coinsLost,
    },
  };
  savePlayer(updated);
  return updated;
}

export function addCoins(data: PlayerData, amount: number): PlayerData {
  const updated = { ...data, coins: Math.max(0, data.coins + amount) };
  savePlayer(updated);
  return updated;
}

export function unlockItem(data: PlayerData, id: string, type: 'cue' | 'table' | 'theme' | 'avatar'): PlayerData {
  const listKey = `${type}s` as 'cues' | 'tables' | 'themes' | 'avatars';
  if (data.inventory[listKey].includes(id)) return data;
  const updated = {
    ...data,
    inventory: {
      ...data.inventory,
      [listKey]: [...data.inventory[listKey], id],
    },
  };
  savePlayer(updated);
  return updated;
}

export function equipItem(data: PlayerData, id: string, type: 'cue' | 'table' | 'theme' | 'avatar'): PlayerData {
  const fieldMap = { cue: 'equippedCue', table: 'equippedTable', theme: 'equippedTheme', avatar: 'equippedAvatar' } as const;
  const updated = {
    ...data,
    inventory: { ...data.inventory, [fieldMap[type]]: id },
  };
  savePlayer(updated);
  return updated;
}

export function unlockAchievement(data: PlayerData, id: string): PlayerData {
  if (data.achievements.includes(id)) return data;
  const updated = { ...data, achievements: [...data.achievements, id] };
  savePlayer(updated);
  return updated;
}
