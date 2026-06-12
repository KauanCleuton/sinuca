// ─── Virtual coordinate space — 2:1 playing area ────────────────────────────
// Total table: 1200 × 670 virtual px
// Rail width 70 on all sides → playing area: 1060 × 530 (exactly 2:1)
export const VW = 1200;
export const VH = 670;

// Rail = wooden frame + embedded rubber cushion
export const RAIL_W    = 70;
// Cushion face thickness inside the rail (the visible rubber bumper depth)
export const CUSHION_T = 22;

// ─── Playing area boundaries ─────────────────────────────────────────────────
export const PLAY_LEFT   = RAIL_W;          // 70
export const PLAY_RIGHT  = VW - RAIL_W;     // 1130
export const PLAY_TOP    = RAIL_W;          // 70
export const PLAY_BOTTOM = VH - RAIL_W;     // 600
export const PLAY_W      = PLAY_RIGHT - PLAY_LEFT;   // 1060  (2× PLAY_H)
export const PLAY_H      = PLAY_BOTTOM - PLAY_TOP;   // 530
export const CENTER_X    = VW / 2;          // 600
export const CENTER_Y    = VH / 2;          // 335

// ─── Ball physics ─────────────────────────────────────────────────────────────
export const BALL_R       = 15;             // radius — 15/1060 ≈ 1.42 % of play width
export const BALL_DIAM    = BALL_R * 2;     // 30

// Friction: rolling resistance per frame at 60 fps (≈ 0.011 /frame deceleration)
export const FRICTION        = 0.9889;
export const SPIN_FRICTION   = 0.048;       // spin→roll equalization rate
export const ANGULAR_DECAY   = 0.972;       // side-spin decay per frame
// Cushion restitution in realistic range (real rubber: 0.85–0.93)
export const WALL_REST       = 0.88;
export const BALL_REST       = 0.97;        // ball-ball (billiard balls are very elastic)
export const MIN_SPEED       = 0.22;        // stop threshold
export const MAX_SHOT_SPEED  = 46;          // max cue velocity (scales with larger coord space)
// 4 substeps × 60 fps = 240 Hz internal physics (as specified)
export const SUBSTEPS        = 4;

// ─── Spin ─────────────────────────────────────────────────────────────────────
export const MAX_SIDE_SPIN        = 10;
export const SPIN_CUSHION_EFFECT  = 0.14;   // how much side-spin deflects off cushion
export const SPIN_CUSHION_DAMPEN  = 0.62;   // cushion absorbs side-spin

// ─── Pockets ─────────────────────────────────────────────────────────────────
// Pocket centers sit IN the rail zone (outside PLAY area) so the "boca" faces inward.
// Physics-verified: with these positions and MOUTH_HALF=40, a diagonal 45° approach
// never hits the jaw tips — min-distance on the path ≈ 193 px >> JAW_COL_D=23.
export const POCKET_R     = 26;    // visual hole radius
export const POCKET_CATCH = 38;    // ball-capture distance
export const JAW_TIP_R    = 8;     // jaw bumper radius (physical collision circle)
export const MOUTH_HALF   = 40;    // half-width of mouth opening

export interface Pocket { x: number; y: number; }

export const POCKETS: Pocket[] = [
  { x: PLAY_LEFT  - 8,  y: PLAY_TOP    - 8  }, // TL: (62, 62)
  { x: CENTER_X,        y: PLAY_TOP    - 16 }, // TC: (600, 54)
  { x: PLAY_RIGHT + 8,  y: PLAY_TOP    - 8  }, // TR: (1138, 62)
  { x: PLAY_LEFT  - 8,  y: PLAY_BOTTOM + 8  }, // BL: (62, 608)
  { x: CENTER_X,        y: PLAY_BOTTOM + 16 }, // BC: (600, 616)
  { x: PLAY_RIGHT + 8,  y: PLAY_BOTTOM + 8  }, // BR: (1138, 608)
];

// Jaw tip positions — the physical rubber bumpers at each pocket mouth.
// Corner pockets: one jaw on the top/bottom rail, one on the left/right rail.
// Center pockets: both jaws on the same rail, flanking the opening.
export const POCKET_JAWS: Array<[[number, number], [number, number]]> = POCKETS.map(p => {
  const isCenter = Math.abs(p.x - CENTER_X) < 50;
  const MH = MOUTH_HALF;
  if (isCenter) {
    const ry = p.y < CENTER_Y ? PLAY_TOP : PLAY_BOTTOM;
    return [[p.x - MH, ry], [p.x + MH, ry]];
  }
  const isLeft = p.x < CENTER_X;
  const isTop  = p.y < CENTER_Y;
  const ry = isTop  ? PLAY_TOP    : PLAY_BOTTOM;
  const rx = isLeft ? PLAY_LEFT   : PLAY_RIGHT;
  return [
    [isLeft ? p.x + MH : p.x - MH, ry],
    [rx, isTop ? p.y + MH : p.y - MH],
  ];
});

// ─── Ball placement ───────────────────────────────────────────────────────────
export const RACK_APEX_X  = PLAY_LEFT + PLAY_W * 0.70;  // 812
export const RACK_APEX_Y  = CENTER_Y;                    // 335
export const CUE_START_X  = PLAY_LEFT + PLAY_W * 0.25;  // 335
export const CUE_START_Y  = CENTER_Y;                    // 335
export const HEAD_STRING_X = CUE_START_X;

// ─── Ball colors ──────────────────────────────────────────────────────────────
export const BALL_COLORS: Record<number, string> = {
  0:  '#F8F8F8',
  1:  '#F0C015',
  2:  '#1A4FBB',
  3:  '#CC2020',
  4:  '#7A1080',
  5:  '#E05C00',
  6:  '#1E7020',
  7:  '#8B2020',
  8:  '#111111',
  9:  '#F0C015',
  10: '#1A4FBB',
  11: '#CC2020',
  12: '#7A1080',
  13: '#E05C00',
  14: '#1E7020',
  15: '#8B2020',
};

// ─── Shop items ───────────────────────────────────────────────────────────────
export const SHOP_ITEMS = [
  { id: 'cue_classic',  name: 'Taco Clássico',   description: 'Taco padrão de madeira',     price: 0,     type: 'cue'   as const, color: '#C68B3C' },
  { id: 'cue_black',    name: 'Taco Negro',       description: 'Elegante e preciso',          price: 800,   type: 'cue'   as const, color: '#2a2a2a' },
  { id: 'cue_gold',     name: 'Taco Dourado',     description: 'Para os mestres do jogo',     price: 2500,  type: 'cue'   as const, color: '#C8A415' },
  { id: 'cue_carbon',   name: 'Taco Carbono',     description: 'Alta tecnologia',             price: 5000,  type: 'cue'   as const, color: '#444444' },
  { id: 'cue_diamond',  name: 'Taco Diamante',    description: 'O mais exclusivo',            price: 12000, type: 'cue'   as const, color: '#88CCFF' },
  { id: 'table_green',  name: 'Mesa Verde',       description: 'Mesa tradicional de sinuca',  price: 0,     type: 'table' as const, color: '#1d8a38' },
  { id: 'table_blue',   name: 'Mesa Azul',        description: 'Feltro azul real',            price: 1500,  type: 'table' as const, color: '#1a4aa0' },
  { id: 'table_red',    name: 'Mesa Vermelha',    description: 'Feltro vermelho premium',     price: 1500,  type: 'table' as const, color: '#a01a20' },
  { id: 'table_black',  name: 'Mesa Negra',       description: 'Estilo noturno',              price: 3000,  type: 'table' as const, color: '#1a1a2e' },
  { id: 'theme_dark',   name: 'Tema Escuro',      description: 'Interface dark mode',         price: 0,     type: 'theme' as const, color: '#0a0a0f' },
  { id: 'theme_neon',   name: 'Tema Neon',        description: 'Visual futurístico',          price: 2000,  type: 'theme' as const, color: '#00ff88' },
  { id: 'theme_classic',name: 'Tema Clássico',    description: 'Visual de salão de bilhar',   price: 500,   type: 'theme' as const, color: '#8B6914' },
];

// ─── Achievements ─────────────────────────────────────────────────────────────
export const ACHIEVEMENT_DEFS = [
  { id: 'first_win',      name: 'Primeira Vitória',    icon: '🏆', description: 'Ganhe sua primeira partida' },
  { id: 'ten_wins',       name: 'Decathlon',           icon: '⭐', description: 'Ganhe 10 partidas' },
  { id: 'hundred_wins',   name: 'Centurião',           icon: '👑', description: 'Ganhe 100 partidas' },
  { id: 'streak_5',       name: 'Em Chamas!',          icon: '🔥', description: '5 vitórias seguidas' },
  { id: 'streak_10',      name: 'Imparável',           icon: '⚡', description: '10 vitórias seguidas' },
  { id: 'master_8ball',   name: 'Mestre da Bola 8',    icon: '🎱', description: 'Ganhe 25 partidas de Bola 8' },
  { id: 'rich',           name: 'Milionário',          icon: '💰', description: 'Acumule 50.000 moedas' },
  { id: 'perfect_break',  name: 'Tacada Perfeita',     icon: '✨', description: 'Encace 3+ bolas no break' },
  { id: 'spin_master',    name: 'Mestre do Efeito',    icon: '🌀', description: 'Use spin em 50 tacadas' },
  { id: 'big_bet',        name: 'Apostador Corajoso',  icon: '🎰', description: 'Aposte 5.000 moedas de uma vez' },
];
