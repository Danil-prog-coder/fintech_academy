/* Пиксельный спрайт помощника-конверта (сетка 32×30). Сгенерирован по макету: символ — цвет из палитры, «.» — пусто. */

export const BUDDY_WIDTH = 32;
export const BUDDY_HEIGHT = 30;

export const BUDDY_PALETTE: Record<string, string> = {
  o: '#141414',
  w: '#fbf7ec',
  s: '#e2dac6',
  h: '#c6f135',
  H: '#e8fb9f',
  d: '#9cc91f',
  W: '#ffffff',
  c: '#f7b1aa',
  m: '#e0707a',
  r: '#de6a68',
  R: '#b4474b',
  l: '#fde6e1',
  b: '#b6e322',
  f: '#c6f135',
  F: '#9cc91f',
  p: '#c6f135',
  P: '#a9d425',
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
