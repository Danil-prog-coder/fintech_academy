/* Пиксельный спрайт помощника-конверта (сетка 32×30). Сгенерирован по макету: символ — цвет из палитры, «.» — пусто. */

export const BUDDY_WIDTH = 32;
export const BUDDY_HEIGHT = 30;

export const BUDDY_PALETTE: Record<string, string> = {
  o: '#2b2748',
  w: '#fcf5e3',
  s: '#ddd0b5',
  h: '#97ade8',
  H: '#cbd8f9',
  d: '#7a90d0',
  W: '#ffffff',
  c: '#f6aaa6',
  m: '#e0707a',
  r: '#d9686b',
  R: '#b14b56',
  l: '#fbe4df',
  b: '#93abea',
  f: '#a3b6ee',
  F: '#7b91d6',
  p: '#bcc2e8',
  P: '#9aa1d6',
};

/** Слой — строки сетки начиная со строки top. */
export interface SpriteLayer {
  top: number;
  rows: string[];
}

export interface BuddyPose {
  base: SpriteLayer;
  armL: SpriteLayer;
  armR: SpriteLayer;
  footL: SpriteLayer;
  footR: SpriteLayer;
  eyes: SpriteLayer;
  blink: SpriteLayer;
}

/** Анфас: стоит, слушает, думает. */
export const BUDDY_FRONT: BuddyPose = {
  base: {
    top: 0,
    rows: [
      '................oooo............',
      '..............oohhhho...........',
      '............oohHhhhoo...........',
      '...........ohHHhhhhho...........',
      '..........ohHHhhhhhdo...........',
      '......ooooohhhhhhhddhooooo......',
      '.....owwwwwwddddddddwwwwwwo.....',
      '....owwwwwwwwwwwwwwwwwwwwwwo....',
      '....oswwwwwwwwwwwwwwwwwwwwso....',
      '....owswwwwwwwwwwwwwwwwwwswo....',
      '....owwswwwwwwwwwwwwwwwwswwo....',
      '....owwwswwwwwwwwwwwwwwswwwo....',
      '....owwwwswwwwommowwwwswwwwo....',
      '....owwccwswwwwoowwwwswccwwo....',
      '....owwwwwwswwwwwwwwswwwwwwo....',
      '....owwwwwwwswRRRRwswwwwwwwo....',
      '....owwwwwwwwRrrrrRwwwwwwwwo....',
      '....owwwwwwwwRlrrlRwwwwwwwwo....',
      '....owwwwwwwwRllllRwwwwwwwwo....',
      '....owwwwwwwwRrrrrRwwwwwwwwo....',
      '....owwwwwwwwwRRRRwwwwwwwwwo....',
      '....owwbbwwbbwwbbwwbbwwbbwwo....',
      '....owbbwwbbwwbbwwbbwwbbwwbo....',
      '....obbwwbbwwbbwwbbwwbbwwbbo....',
      '.....owwwwwwwwwwwwwwwwwwwwo.....',
      '......oooooooooooooooooooo......',
    ],
  },
  armL: {
    top: 14,
    rows: [
      '.ooo............................',
      'owwwo...........................',
      'owwwo...........................',
      'owwwo...........................',
      '.ooo............................',
    ],
  },
  armR: {
    top: 14,
    rows: [
      '............................ooo.',
      '...........................owwwo',
      '...........................owwwo',
      '...........................owwwo',
      '............................ooo.',
    ],
  },
  footL: {
    top: 25,
    rows: [
      '.........ooooo..................',
      '.........offfo..................',
      '.........oFFFo..................',
      '..........ooo...................',
    ],
  },
  footR: {
    top: 25,
    rows: [
      '..................ooooo.........',
      '..................offfo.........',
      '..................oFFFo.........',
      '...................ooo..........',
    ],
  },
  eyes: {
    top: 8,
    rows: [
      '..........oW........oW..........',
      '..........oo........oo..........',
      '..........oo........oo..........',
      '..........oo........oo..........',
    ],
  },
  blink: {
    top: 11,
    rows: ['..........oo........oo..........'],
  },
};

/** Три четверти, смотрит вправо: идёт (влево — зеркально). */
export const BUDDY_SIDE: BuddyPose = {
  base: {
    top: 0,
    rows: [
      '...................oooo.........',
      '.................oohhhho........',
      '...............oohHhhhoo........',
      '..............ohHHhhhhho........',
      '.............ohHHhhhhhdo........',
      '......oooooooohhhhhhhddhoo......',
      '.....oppppPwwwwddddddddwwwo.....',
      '....opppppPwwwwwwwwwwwwwwwwo....',
      '....opppppPwwwwwwwwwwwwwwwwo....',
      '....opppppPwwwwwwwwwwwwwwwwo....',
      '....opppppPswwwwwwwwwwwwwwso....',
      '....opppppPwswwwwwwwwwwwwswo....',
      '....opppppPwwswwwommowwwswwo....',
      '....opppppPccwswwwoowwwswcco....',
      '....opppppPwwwwswwwwwwswwwwo....',
      '....opppppPwwwwwsRRRRswwwwwo....',
      '....opppppPwwwwwRrrrrRwwwwwo....',
      '....opppppPwwwwwRlrrlRwwwwwo....',
      '....opppppPwwwwwRllllRwwwwwo....',
      '....opppppPwwwwwRrrrrRwwwwwo....',
      '....opppppPwwwwwwRRRRwwwwwwo....',
      '....opppppPbbwwbbwwbbwwbbwwo....',
      '....opppppPbwwbbwwbbwwbbwwbo....',
      '....opppppPwwbbwwbbwwbbwwbbo....',
      '.....oppppPwwwwwwwwwwwwwwwo.....',
      '......oooooooooooooooooooo......',
    ],
  },
  armL: {
    top: 14,
    rows: [
      '.ooo............................',
      'opppo...........................',
      'opppo...........................',
      'opppo...........................',
      '.ooo............................',
    ],
  },
  armR: {
    top: 14,
    rows: [
      '............................ooo.',
      '...........................owwwo',
      '...........................owwwo',
      '...........................owwwo',
      '............................ooo.',
    ],
  },
  footL: {
    top: 25,
    rows: [
      '.........ooooo..................',
      '.........offfo..................',
      '.........oFFFo..................',
      '..........ooo...................',
    ],
  },
  footR: {
    top: 25,
    rows: [
      '...................ooooo........',
      '...................offfo........',
      '...................oFFFo........',
      '....................ooo.........',
    ],
  },
  eyes: {
    top: 8,
    rows: [
      '..............oW......oW........',
      '..............oo......oo........',
      '..............oo......oo........',
      '..............oo......oo........',
    ],
  },
  blink: {
    top: 11,
    rows: ['..............oo......oo........'],
  },
};
