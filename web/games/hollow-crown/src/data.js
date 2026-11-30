// The Hollow Crown: heroes, monsters, scenes and the two battle maps. Plain data, no three.js.
// Map grid: 12 x 12 squares of 5 ft. Column 0 = west, row 0 = north (the front of the room, bearing 0).

export const HEROES = [
  { id: 'corin', name: 'Corin', full: 'Corin Ashvale', cls: 'Fighter', ac: 16, hp: 28, init: 1, colour: '#c0442a' },
  { id: 'wren', name: 'Wren', full: 'Wren Underbough', cls: 'Rogue', ac: 14, hp: 24, init: 5, colour: '#3aa65a' },
  { id: 'thora', name: 'Thora', full: 'Thora Ironvein', cls: 'Cleric', ac: 18, hp: 27, init: 0, colour: '#d8a032' },
  { id: 'seren', name: 'Seren', full: 'Seren Ashgrove', cls: 'Wizard', ac: 14, hp: 20, init: 1, colour: '#5a6ae0' },
];

export const MONSTERS = {
  skeleton: { name: 'Skeleton', short: 'Sk', ac: 14, hp: 13, init: 3, colour: '#e8e0c8', ink: '#2a2418' },
  zombie: { name: 'Zombie', short: 'Zo', ac: 8, hp: 15, init: -2, colour: '#7a8a5a', ink: '#141a0c' },
  ghoul: { name: 'Ghoul', short: 'Gh', ac: 12, hp: 22, init: 2, colour: '#8a5aa0', ink: '#1a0a20' },
  king: { name: 'The Hollow King', short: 'K', ac: 14, hp: 82, init: 4, colour: '#2a2a2a', ink: '#ffd060', big: true },
};

export const CONDITIONS = ['Prone', 'Restrained', 'Paralyzed', 'Frightened', 'Incapacitated', 'Blessed', 'Concentrating', 'Bloodied'];

// what each map square is. Letters: # wall/alcove edge, A altar, C coffin, B brazier, R rubble, D door, T throne, P pillar, G grave, d dais
export const MAPS = {
  hall: {
    name: 'The Burial Hall',
    rows: [
      'a....DD....a',
      '.B.C....C.B.',
      'a..C....C..a',
      '............',
      '...C....C...',
      'a..C.AA.C..a',
      '.....AA.....',
      '............',
      'a..C....C..a',
      '...C....C...',
      '.B........B.',
      '....RRRR....',
    ],
    heroes: [[4, 6], [5, 7], [6, 7], [7, 6]],
    monsters: {
      4: [['skeleton', 0, 2], ['skeleton', 11, 2], ['skeleton', 0, 8], ['skeleton', 11, 8], ['zombie', 3, 4], ['zombie', 8, 8]],
      3: [['skeleton', 0, 2], ['skeleton', 11, 2], ['skeleton', 0, 8], ['zombie', 3, 4], ['zombie', 8, 8]],
      2: [['skeleton', 0, 2], ['skeleton', 11, 2], ['zombie', 3, 4]],
    },
    reinforcement: 'ghoul',
  },
  throne: {
    name: 'The Throne of the Hollow King',
    rows: [
      'ddddtTTtdddd',
      'dBdddddddBdd',
      '............',
      '...P....P...',
      '............',
      '....G..G....',
      '....G..G....',
      '............',
      'GG.P....P.GG',
      '............',
      '............',
      '.....DD.....',
    ],
    heroes: [[4, 10], [5, 10], [6, 10], [7, 10]],
    monsters: {
      4: [['king', 5, 1], ['ghoul', 3, 2], ['ghoul', 8, 2]],
      3: [['king', 5, 1], ['ghoul', 3, 2]],
      2: [['king', 5, 1]],
    },
    kingHp: { 2: 60 },
  },
};

export const SCENES = [
  { id: 'hall', name: 'Burial Hall', map: 'hall', music: 0 },
  { id: 'stair', name: 'Stair of Whispers', music: 0 },
  { id: 'throne', name: 'Throne Room', map: 'throne', music: 0 },
  { id: 'collapse', name: 'Collapse', music: 2 },
  { id: 'dawn', name: 'Dawn', music: 3 },
];

export const CUTSCENES = [
  { id: 'wake', name: 'The Tomb Wakes', scene: 'hall', after: 'hall', len: 22 },
  { id: 'king', name: 'The King Rises', scene: 'throne', after: 'throne', len: 22 },
  { id: 'fall', name: 'The Collapse', scene: 'collapse', after: 'collapse', len: 20 },
  { id: 'dawn', name: 'Dawn', scene: 'dawn', after: 'dawn', len: 22 },
];

export const MUSIC = ['Explore', 'Combat', 'Boss', 'Dawn'];
