import { create } from 'zustand';
import type { PlayerData, Screen, GameMode, Difficulty, GameState } from '../types';
import { loadPlayer, savePlayer, recordMatch, unlockItem, equipItem, unlockAchievement, addCoins } from '../utils/storage';
import { SHOP_ITEMS, ACHIEVEMENT_DEFS } from '../constants';

interface GameStore {
  // Navigation
  screen: Screen;
  setScreen: (s: Screen) => void;

  // Multiplayer
  isMultiplayer: boolean;
  myPlayerNumber: 1 | 2;
  setIsMultiplayer: (v: boolean) => void;
  setMyPlayerNumber: (n: 1 | 2) => void;

  // Player
  player: PlayerData;
  setPlayerName: (name: string) => void;
  refreshPlayer: () => void;

  // Match setup
  selectedMode: GameMode;
  setSelectedMode: (m: GameMode) => void;
  betAmount: number;
  setBetAmount: (n: number) => void;
  difficulty: Difficulty;
  setDifficulty: (d: Difficulty) => void;
  vsAI: boolean;
  setVsAI: (v: boolean) => void;
  opponent: string;
  setOpponent: (name: string) => void;

  // In-game state (mirrors engine state for HUD)
  liveState: GameState | null;
  setLiveState: (s: GameState) => void;

  // Post-match
  onMatchEnd: (won: boolean, turns: number) => void;

  // Shop
  buyItem: (itemId: string) => boolean;
  equipItem: (itemId: string, type: 'cue' | 'table' | 'theme' | 'avatar') => void;

  // Achievements
  checkAchievements: () => void;

  // Settings
  soundEnabled: boolean;
  soundVolume: number;
  setSoundEnabled: (v: boolean) => void;
  setSoundVolume: (v: number) => void;

  // Notifications
  notification: { message: string; type: 'info' | 'error' | 'success' } | null;
  showNotification: (message: string, type?: 'info' | 'error' | 'success') => void;
  clearNotification: () => void;
}

export const useGameStore = create<GameStore>((set, get) => ({
  screen: 'home',
  setScreen: (screen) => set({ screen }),

  isMultiplayer: false,
  myPlayerNumber: 1,
  setIsMultiplayer: (isMultiplayer) => set({ isMultiplayer }),
  setMyPlayerNumber: (myPlayerNumber) => set({ myPlayerNumber }),

  player: loadPlayer(),
  setPlayerName: (name) => {
    const p = { ...get().player, name };
    savePlayer(p);
    set({ player: p });
  },
  refreshPlayer: () => set({ player: loadPlayer() }),

  selectedMode: 'eight_ball',
  setSelectedMode: (selectedMode) => set({ selectedMode }),
  betAmount: 100,
  setBetAmount: (betAmount) => set({ betAmount }),
  difficulty: 'medium',
  setDifficulty: (difficulty) => set({ difficulty }),
  vsAI: false,
  setVsAI: (vsAI) => set({ vsAI }),
  opponent: 'Jogador 2',
  setOpponent: (opponent) => set({ opponent }),

  liveState: null,
  setLiveState: (liveState) => set({ liveState }),

  onMatchEnd: (won, turns) => {
    const { player, betAmount, selectedMode } = get();
    const coinChange = won ? betAmount : -betAmount;
    const updated = recordMatch(player, {
      mode: selectedMode,
      opponent: get().opponent,
      won,
      betAmount,
      coinChange,
      turns,
    });
    set({ player: updated });
    get().checkAchievements();
    if (won) get().showNotification(`Vitória! +${betAmount} moedas! 🏆`, 'success');
    else     get().showNotification(`Derrota. -${betAmount} moedas.`, 'error');
  },

  buyItem: (itemId) => {
    const { player } = get();
    const item = SHOP_ITEMS.find(i => i.id === itemId);
    if (!item) return false;
    const listKey = `${item.type}s` as 'cues' | 'tables' | 'themes' | 'avatars';
    if (player.inventory[listKey].includes(itemId)) {
      get().showNotification('Item já desbloqueado!', 'info');
      return false;
    }
    if (player.coins < item.price) {
      get().showNotification('Moedas insuficientes!', 'error');
      return false;
    }
    let updated = addCoins(player, -item.price);
    updated = unlockItem(updated, itemId, item.type);
    set({ player: updated });
    get().showNotification(`${item.name} desbloqueado!`, 'success');
    return true;
  },

  equipItem: (itemId, type) => {
    const updated = equipItem(get().player, itemId, type);
    set({ player: updated });
  },

  checkAchievements: () => {
    let { player } = get();
    for (const def of ACHIEVEMENT_DEFS) {
      if (!player.achievements.includes(def.id)) {
        let met = false;
        const s = player.stats;
        switch (def.id) {
          case 'first_win':     met = s.gamesWon >= 1; break;
          case 'ten_wins':      met = s.gamesWon >= 10; break;
          case 'hundred_wins':  met = s.gamesWon >= 100; break;
          case 'streak_5':      met = s.highestWinStreak >= 5; break;
          case 'streak_10':     met = s.highestWinStreak >= 10; break;
          case 'rich':          met = player.coins >= 50000; break;
          case 'master_8ball':  met = player.matchHistory.filter(m => m.mode === 'eight_ball' && m.won).length >= 25; break;
          case 'big_bet':       met = player.matchHistory.some(m => m.betAmount >= 5000); break;
        }
        if (met) {
          player = unlockAchievement(player, def.id);
          const d = ACHIEVEMENT_DEFS.find(a => a.id === def.id);
          if (d) get().showNotification(`Conquista desbloqueada: ${d.icon} ${d.name}!`, 'success');
        }
      }
    }
    set({ player });
  },

  soundEnabled: true,
  soundVolume: 0.7,
  setSoundEnabled: (soundEnabled) => set({ soundEnabled }),
  setSoundVolume: (soundVolume) => set({ soundVolume }),

  notification: null,
  showNotification: (message, type = 'info') => {
    set({ notification: { message, type } });
    setTimeout(() => set({ notification: null }), 3500);
  },
  clearNotification: () => set({ notification: null }),
}));
