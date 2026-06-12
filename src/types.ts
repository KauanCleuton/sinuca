export type GameMode = 'eight_ball' | 'nine_ball' | 'practice' | 'odd_even' | 'bolinho' | '4x4' | 'vs_ai';
export type Difficulty = 'easy' | 'medium' | 'hard' | 'professional';
export type Screen =
  | 'home'
  | 'mode_select'
  | 'game'
  | 'shop'
  | 'ranking'
  | 'achievements'
  | 'settings'
  | 'bet'
  | 'multiplayer';
export type BallGroup = 'solids' | 'stripes';
export type Theme = 'dark' | 'classic' | 'neon';
export type SpinLabel =
  | 'Draw'
  | 'Follow'
  | 'Left English'
  | 'Right English'
  | 'Draw Left'
  | 'Draw Right'
  | 'Follow Left'
  | 'Follow Right'
  | 'Center (Stun)';

export interface Vec2 {
  x: number;
  y: number;
}

export interface SpinState {
  x: number; // -1 (left) to 1 (right)
  y: number; // -1 (draw/back) to 1 (follow/top)
  label: SpinLabel;
}

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  // Spin (rolling velocity, separate from translational)
  rollX: number;
  rollY: number;
  // Side spin / english — affects cushion bounce angles
  angularVelocity: number;
  // Visual rotation for rendering
  rotation: number;
  pocketed: boolean;
}

export interface GameState {
  mode: GameMode;
  balls: Ball[];
  currentPlayer: 1 | 2;
  player1Group: BallGroup | null;
  player2Group: BallGroup | null;
  groupsAssigned: boolean;
  turnCount: number;
  foulThisTurn: boolean;
  lastFoulReason: string;
  pocketedThisTurn: number[];
  firstHitThisTurn: number | null;
  aimAngle: number;
  power: number;
  spin: SpinState;
  isAnimating: boolean;
  isBreakShot: boolean;
  ballInHand: boolean;
  cueBallPocketed: boolean;
  winner: 1 | 2 | null;
  isAITurn: boolean;
  betAmount: number;
  // Bolinho-specific
  bolinhoScores?: [number, number];
  bolinhoLives?: [number, number];
  bolinhoCegou?: boolean;
  // Par/Ímpar-specific
  parImparChoice?: ['even' | 'odd', 'even' | 'odd'];
  // Cegada removal (4x4 and Par/Ímpar)
  cegadaRemovalPending?: boolean;   // game paused: opponent must pick a ball to remove
  cegadaRemovingPlayer?: 1 | 2;    // who gets to remove (not the one who cegou)
  cegadaRemovalTargets?: number[];  // IDs of balls eligible for removal
  // 4x4 tracking
  fourByFourLastHitter?: 1 | 2 | null;
}

export interface PlayerStats {
  gamesPlayed: number;
  gamesWon: number;
  gamesLost: number;
  totalShots: number;
  ballsPocketed: number;
  foulsCommitted: number;
  highestWinStreak: number;
  currentWinStreak: number;
  coinsEarned: number;
  coinsLost: number;
}

export interface PlayerInventory {
  cues: string[];
  tables: string[];
  themes: string[];
  avatars: string[];
  equippedCue: string;
  equippedTable: string;
  equippedTheme: Theme;
  equippedAvatar: string;
}

export interface PlayerData {
  name: string;
  coins: number;
  stats: PlayerStats;
  inventory: PlayerInventory;
  achievements: string[];
  matchHistory: MatchRecord[];
}

export interface MatchRecord {
  id: string;
  date: number;
  mode: GameMode;
  opponent: string;
  won: boolean;
  betAmount: number;
  coinChange: number;
  turns: number;
}

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  price: number;
  type: 'cue' | 'table' | 'theme' | 'avatar';
  color?: string;
  gradient?: string[];
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  check: (stats: PlayerStats, history: MatchRecord[]) => boolean;
}

export interface EngineCallbacks {
  onStateChange: (state: GameState) => void;
  onBallPocketed: (ballId: number) => void;
  onTurnEnd: (state: GameState) => void;
  onGameOver: (winner: 1 | 2) => void;
  onFoul: (reason: string) => void;
  onSound: (type: SoundType) => void;
}

export type SoundType =
  | 'cue_hit'
  | 'ball_hit'
  | 'ball_pocketed'
  | 'wall_hit'
  | 'game_win'
  | 'game_lose'
  | 'foul';
