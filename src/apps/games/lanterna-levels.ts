export type MirrorOrient = '/' | '\\';

export interface LanternaLevel {
  entryRow: number;
  exitRow: number;
  walls: [number, number][];
  mirrors: [number, number][];
  stars: [number, number][];
  solution: MirrorOrient[];
}

export const GRID = 6;

export const LANTERNA_LEVELS: LanternaLevel[] = [
  {
    entryRow: 3,
    exitRow: 1,
    walls: [[4, 4], [0, 1]],
    mirrors: [[3, 3], [1, 3]],
    stars: [[3, 1], [1, 5]],
    solution: ['/', '/'],
  },
  {
    entryRow: 1,
    exitRow: 4,
    walls: [[0, 3], [2, 4], [5, 1]],
    mirrors: [[1, 2], [4, 2]],
    stars: [[1, 0], [3, 2], [4, 5]],
    solution: ['\\', '\\'],
  },
  {
    entryRow: 1,
    exitRow: 2,
    walls: [[0, 2], [5, 4], [2, 0]],
    mirrors: [[1, 1], [4, 1], [4, 3], [2, 3]],
    stars: [[1, 0], [3, 1], [4, 2], [3, 3], [2, 5]],
    solution: ['\\', '\\', '/', '/'],
  },
  {
    entryRow: 0,
    exitRow: 1,
    walls: [[1, 0], [4, 3], [5, 5], [2, 1]],
    mirrors: [[0, 2], [3, 2], [3, 4], [1, 4]],
    stars: [[0, 1], [2, 2], [3, 3], [2, 4], [1, 5]],
    solution: ['\\', '\\', '/', '/'],
  },
  {
    entryRow: 2,
    exitRow: 1,
    walls: [[0, 3], [3, 3], [0, 5], [4, 0]],
    mirrors: [[2, 1], [5, 1], [5, 4], [1, 4]],
    stars: [[2, 0], [4, 1], [5, 2], [4, 4], [1, 5]],
    solution: ['\\', '\\', '/', '/'],
  },
  {
    entryRow: 2,
    exitRow: 3,
    walls: [[5, 0], [2, 5], [5, 3], [1, 4], [3, 1]],
    mirrors: [[2, 0], [0, 0], [0, 2], [4, 2], [4, 4], [3, 4]],
    stars: [[1, 0], [0, 1], [2, 2], [4, 3], [3, 5]],
    solution: ['/', '/', '\\', '\\', '/', '/'],
  },
  {
    entryRow: 5,
    exitRow: 0,
    walls: [[1, 0], [0, 2], [3, 0], [5, 4], [4, 2]],
    mirrors: [[5, 1], [2, 1], [2, 3], [4, 3], [4, 4], [0, 4]],
    stars: [[5, 0], [4, 1], [2, 2], [3, 3], [2, 4], [0, 5]],
    solution: ['/', '/', '\\', '\\', '/', '/'],
  },
  {
    entryRow: 1,
    exitRow: 1,
    walls: [[0, 3], [2, 2], [4, 4], [0, 5], [5, 0]],
    mirrors: [[1, 1], [5, 1], [5, 3], [3, 3], [3, 4], [1, 4]],
    stars: [[1, 0], [3, 1], [5, 2], [4, 3], [2, 4], [1, 5]],
    solution: ['\\', '\\', '/', '/', '/', '/'],
  },
  {
    entryRow: 3,
    exitRow: 5,
    walls: [[0, 0], [0, 2], [1, 4], [3, 4], [5, 0], [4, 4], [0, 5]],
    mirrors: [[3, 0], [1, 0], [1, 1], [4, 1], [4, 2], [2, 2], [2, 3], [5, 3]],
    stars: [[2, 0], [3, 1], [3, 2], [4, 3], [5, 4]],
    solution: ['/', '/', '\\', '\\', '/', '/', '\\', '\\'],
  },
  {
    entryRow: 0,
    exitRow: 2,
    walls: [[0, 3], [2, 0], [0, 5], [5, 0], [3, 5], [4, 0]],
    mirrors: [[0, 1], [4, 1], [4, 2], [1, 2], [1, 3], [5, 3], [5, 4], [2, 4]],
    stars: [[0, 0], [2, 1], [3, 2], [2, 3], [4, 4], [2, 5]],
    solution: ['\\', '\\', '/', '/', '\\', '\\', '/', '/'],
  },
];
