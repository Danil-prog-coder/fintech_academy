import { memo } from 'react';

import { cx } from '@/shared/lib/cx';

import styles from './BuddySprite.module.css';
import { type BuddyTrick } from '../../lib/useBuddyMotion';
import {
  BUDDY_FRONT,
  BUDDY_HEIGHT,
  BUDDY_PALETTE,
  BUDDY_SIDE,
  BUDDY_WIDTH,
  type BuddyPose,
  type SpriteLayer,
} from '../../model/buddySprite';

/** Что сейчас делает помощник: от этого зависят ракурс и анимация. */
export type BuddyMood = 'idle' | 'walk' | 'run' | 'sleep' | 'listen' | 'think' | 'talk';

interface Run {
  x: number;
  y: number;
  width: number;
  fill: string;
}

/** Строки сетки → горизонтальные отрезки одного цвета (меньше узлов, чем по пикселю). */
const toRuns = ({ top, rows }: SpriteLayer): Run[] => {
  const runs: Run[] = [];
  rows.forEach((row, index) => {
    let x = 0;
    while (x < row.length) {
      const symbol = row.charAt(x);
      let end = x + 1;
      while (row.charAt(end) === symbol) {
        end += 1;
      }
      const fill = BUDDY_PALETTE[symbol];
      if (fill) {
        runs.push({ x, y: top + index, width: end - x, fill });
      }
      x = end;
    }
  });
  return runs;
};

const prepare = (pose: BuddyPose) => ({
  base: toRuns(pose.base),
  armL: toRuns(pose.armL),
  armR: toRuns(pose.armR),
  footL: toRuns(pose.footL),
  footR: toRuns(pose.footR),
  eyes: toRuns(pose.eyes),
  blink: toRuns(pose.blink),
});

const POSES = { front: prepare(BUDDY_FRONT), side: prepare(BUDDY_SIDE) };

const Layer = ({ runs, className }: { runs: Run[]; className?: string }) => (
  <g className={className}>
    {runs.map(({ x, y, width, fill }) => (
      <rect key={`${x}:${y}`} x={x} y={y} width={width} height={1} fill={fill} />
    ))}
  </g>
);

interface BuddySpriteProps {
  mood: BuddyMood;
  trick?: BuddyTrick | null;
  facing: 'left' | 'right';
  /** Размер пикселя спрайта в CSS-пикселях. */
  scale?: number;
}

/** Помощник-конверт: пиксельный SVG по макету, ходит в три четверти, стоит анфас. */
export const BuddySprite = memo(function BuddySprite({
  mood,
  trick = null,
  facing,
  scale = 2.5,
}: BuddySpriteProps) {
  // в пути и когда оглядывается — в три четверти, иначе анфас
  const pose = POSES[mood === 'walk' || mood === 'run' || trick === 'look' ? 'side' : 'front'];
  return (
    <svg
      className={cx(
        styles.sprite,
        styles[mood],
        trick && styles[trick],
        facing === 'left' && styles.flipped,
      )}
      width={BUDDY_WIDTH * scale}
      height={(BUDDY_HEIGHT + 2) * scale}
      viewBox={`0 -1 ${String(BUDDY_WIDTH)} ${String(BUDDY_HEIGHT + 2)}`}
      shapeRendering="crispEdges"
      aria-hidden
    >
      <ellipse className={styles.shadow} cx={16} cy={29.4} rx={11} ry={1.1} />
      <g className={styles.figure}>
        <Layer runs={pose.footL} className={styles.footL} />
        <Layer runs={pose.footR} className={styles.footR} />
        <g className={styles.body}>
          <Layer runs={pose.armL} className={styles.armL} />
          <Layer runs={pose.armR} className={styles.armR} />
          <Layer runs={pose.base} />
          <Layer runs={pose.eyes} className={styles.eyes} />
          <Layer runs={pose.blink} className={styles.blink} />
        </g>
      </g>
    </svg>
  );
});
