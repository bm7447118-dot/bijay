export interface LevelDef {
  name: string;
  subtitle: string;
  ballSpeed: number;
  rows: string[];
}

export const GAME_WIDTH = 800;
export const GAME_HEIGHT = 560;
export const BRICK_COLS = 10;
export const BRICK_PADDING = 8;
export const BRICK_OFFSET_TOP = 56;
export const BRICK_OFFSET_LEFT = 32;
export const BRICK_HEIGHT = 24;
export const BRICK_WIDTH =
  (GAME_WIDTH - BRICK_OFFSET_LEFT * 2 - BRICK_PADDING * (BRICK_COLS - 1)) /
  BRICK_COLS;

// Legend:
// . = empty
// A = Amber (1 hit, 100 pts)
// C = Coral (1 hit, 120 pts)
// E = Emerald (1 hit, 140 pts)
// S = Sky (1 hit, 160 pts)
// M = Steel / Armored (2 hits, 250 pts)
// X = Explosive Amber (1 hit, clears neighbors, 200 pts)
export const BRICK_STYLES: Record<
  string,
  { fill: string; highlight: string; edge: string; hp: number; points: number; label: string }
> = {
  A: {
    fill: '#f59e0b',
    highlight: '#fcd34d',
    edge: '#b45309',
    hp: 1,
    points: 100,
    label: 'Amber',
  },
  C: {
    fill: '#f97316',
    highlight: '#fdba74',
    edge: '#c2410c',
    hp: 1,
    points: 120,
    label: 'Coral',
  },
  E: {
    fill: '#10b981',
    highlight: '#6ee7b7',
    edge: '#047857',
    hp: 1,
    points: 140,
    label: 'Emerald',
  },
  S: {
    fill: '#38bdf8',
    highlight: '#bae6fd',
    edge: '#0369a1',
    hp: 1,
    points: 160,
    label: 'Sky',
  },
  M: {
    fill: '#64748b',
    highlight: '#cbd5e1',
    edge: '#334155',
    hp: 2,
    points: 250,
    label: 'Steel',
  },
  X: {
    fill: '#ef4444',
    highlight: '#fca5a5',
    edge: '#991b1b',
    hp: 1,
    points: 200,
    label: 'Blast',
  },
};

export const LEVELS: LevelDef[] = [
  {
    name: 'Morning Steps',
    subtitle: 'Warm-up terrace with an open center.',
    ballSpeed: 390,
    rows: [
      '..SSSSSS..',
      '.EEEEEEEE.',
      'AAAACCCCAA',
      'CCCCXXCCCC',
    ],
  },
  {
    name: 'Double Arch',
    subtitle: 'Twin vaults guarded by steel lintels.',
    ballSpeed: 420,
    rows: [
      'MMMMMMMMMM',
      'SS..AA..SS',
      'EE.CXXC.EE',
      'AA.EEEE.AA',
      'CC..SS..CC',
    ],
  },
  {
    name: 'Harbor Grid',
    subtitle: 'Alternating armor tiles across the bay.',
    ballSpeed: 450,
    rows: [
      'S.M.SS.M.S',
      '.E.EEEE.E.',
      'M.A.XX.A.M',
      '.C.CCCC.C.',
      'S.M.AA.M.S',
    ],
  },
  {
    name: 'Sunburst',
    subtitle: 'Blast cores ignite the inner diamond.',
    ballSpeed: 480,
    rows: [
      '....XX....',
      '...AEEA...',
      '..MSSXSM..',
      '.CEEXXEAC.',
      'MMAA..AAMM',
      '.SSCCCCSS.',
    ],
  },
  {
    name: 'Grand Citadel',
    subtitle: 'Final fortress of reinforced masonry.',
    ballSpeed: 510,
    rows: [
      'MMMMMMMMMM',
      'MSXSSSSXSM',
      'M.EEEEEE.M',
      'MAXXAAXXAM',
      '.CCCCCCCC.',
      'S.M.EE.M.S',
    ],
  },
];
