import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';

export type BuddyMode = 'pinned' | 'roam';

/** Короткий трюк на месте: подпрыгнуть, помахать, оглядеться. */
export type BuddyTrick = 'hop' | 'wave' | 'look';

export interface Point {
  x: number;
  y: number;
}

/** Размер помощника на экране (спрайт 32×32 при пикселе 2,5). */
export const BUDDY_BOX = { width: 80, height: 80 };

const STORAGE_KEY = 'mail.buddy';
const EDGE = 12;
const WALK_PX_PER_S = 110;
const RUN_PX_PER_S = 200;
/** Далёкую точку иногда пробегает бегом. */
const RUN_FROM_PX = 320;
const RUN_CHANCE = 0.35;
/** Сколько гуляет, прежде чем уснуть в углу, и сколько спит. */
const ROAM_MS = 5 * 60_000;
const REST_MS = 60_000;
/** Пауза на остановке и шанс показать трюк, пока стоит. */
const PAUSE_MS = [600, 2600] as const;
const TRICK_CHANCE = 0.5;
/** Закреплённый тоже не стоит истуканом: трюк раз в несколько секунд. */
const PINNED_TRICK_MS = [5000, 11_000] as const;
const TRICK_MS: Record<BuddyTrick, number> = { hop: 650, wave: 1300, look: 1600 };
const TRICKS = Object.keys(TRICK_MS) as BuddyTrick[];
const DRAG_THRESHOLD = 5;

const between = ([min, max]: readonly [number, number]) => min + Math.random() * (max - min);
const randomTrick = (): BuddyTrick => TRICKS[Math.floor(Math.random() * TRICKS.length)] ?? 'hop';

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp = ({ x, y }: Point): Point => ({
  x: Math.min(Math.max(EDGE, x), Math.max(EDGE, window.innerWidth - BUDDY_BOX.width - EDGE)),
  y: Math.min(Math.max(EDGE, y), Math.max(EDGE, window.innerHeight - BUDDY_BOX.height - EDGE)),
});

/** Прогулка вдоль нижнего края от середины окна до правого угла. */
const roamPoint = (x: number): Point =>
  clamp({
    x: Math.max(window.innerWidth / 2, x),
    y: window.innerHeight - BUDDY_BOX.height - EDGE * 2,
  });

const homeCorner = (): Point => roamPoint(window.innerWidth);
const randomRoamX = () => between([roamPoint(0).x, homeCorner().x]);

const fitPosition = (point: Point, mode: BuddyMode): Point =>
  mode === 'roam' ? roamPoint(point.x) : clamp(point);

interface Saved {
  mode: BuddyMode;
  position: Point | null;
}

const load = (): Saved => {
  const fallback: Saved = { mode: prefersReducedMotion() ? 'pinned' : 'roam', position: null };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<Saved> | null;
    if (!saved) {
      return fallback;
    }
    return {
      mode: saved.mode === 'pinned' || prefersReducedMotion() ? 'pinned' : 'roam',
      position:
        saved.position && Number.isFinite(saved.position.x) && Number.isFinite(saved.position.y)
          ? saved.position
          : null,
    };
  } catch {
    return fallback;
  }
};

const save = (state: Saved) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // нет места в хранилище — положение просто не запомнится
  }
};

interface DragState {
  pointerId: number;
  start: Point;
  origin: Point;
  moved: boolean;
}

export interface BuddyMotion {
  mode: BuddyMode;
  position: Point;
  facing: 'left' | 'right';
  /** Идёт к точке: длительность CSS-перехода, 0 — стоит. */
  walkMs: number;
  /** Идёт бегом. */
  running: boolean;
  /** Отдыхает в углу после прогулки. */
  sleeping: boolean;
  trick: BuddyTrick | null;
  dragging: boolean;
  canRoam: boolean;
  /** Остановиться там, где помощник сейчас (в том числе посреди перехода). */
  freeze: () => void;
  pinHere: () => void;
  letRoam: () => void;
  onArrive: () => void;
  /** Клик после перетаскивания не считается кликом. */
  consumeDrag: () => boolean;
  dragHandlers: {
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void;
  };
}

/**
 * Передвижение помощника: закреплён на месте или гуляет по экрану.
 * Гуляет от точки к точке (переход CSS), через пару минут уходит отдыхать в угол.
 */
export const useBuddyMotion = (
  container: RefObject<HTMLElement | null>,
  paused: boolean,
): BuddyMotion => {
  const [initial] = useState(load);
  const [mode, setMode] = useState<BuddyMode>(initial.mode);
  const [position, setPosition] = useState<Point>(() =>
    initial.position ? fitPosition(initial.position, mode) : homeCorner(),
  );
  const [walkMs, setWalkMs] = useState(0);
  const [facing, setFacing] = useState<'left' | 'right'>('left');
  const [running, setRunning] = useState(false);
  const [resting, setResting] = useState(false);
  const [trick, setTrick] = useState<BuddyTrick | null>(null);
  const [dragging, setDragging] = useState(false);
  // на этой остановке трюк уже был — дальше идём
  const trickedHere = useRef(false);
  // точка совпала с текущей и идти некуда — перезапуск ожидания следующей
  const [retry, setRetry] = useState(0);
  const roamUntil = useRef(0);
  const drag = useRef<DragState | null>(null);
  const dragged = useRef(false);
  const canRoam = !prefersReducedMotion();

  /** Текущее положение на экране: посреди перехода state уже хранит конечную точку. */
  const currentPoint = useCallback((): Point => {
    const rect = container.current?.getBoundingClientRect();
    return rect ? fitPosition({ x: rect.left, y: rect.top }, mode) : position;
  }, [container, position, mode]);

  const freeze = useCallback(() => {
    if (walkMs) {
      setPosition(currentPoint());
      setWalkMs(0);
    }
    setTrick(null);
    // разбудили — после разговора снова гуляет
    if (resting) {
      setResting(false);
      roamUntil.current = Date.now() + ROAM_MS;
    }
  }, [walkMs, currentPoint, resting]);

  const walkTo = useCallback((from: Point, x: number, mayRun = true) => {
    const distance = Math.abs(x - from.x);
    if (distance < 4) {
      return false;
    }
    const run = mayRun && distance > RUN_FROM_PX && Math.random() < RUN_CHANCE;
    setFacing(x < from.x ? 'left' : 'right');
    setRunning(run);
    setTrick(null);
    trickedHere.current = false;
    setWalkMs(Math.max(400, Math.round((distance / (run ? RUN_PX_PER_S : WALK_PX_PER_S)) * 1000)));
    setPosition({ x, y: from.y });
    return true;
  }, []);

  const pinHere = useCallback(() => {
    const point = currentPoint();
    setPosition(point);
    setWalkMs(0);
    setMode('pinned');
    setResting(false);
    save({ mode: 'pinned', position: point });
  }, [currentPoint]);

  const letRoam = useCallback(() => {
    roamUntil.current = Date.now() + ROAM_MS;
    setResting(false);
    setPosition((point) => roamPoint(point.x));
    setMode('roam');
    save({ mode: 'roam', position: null });
  }, []);

  // Прогулка: на остановке пауза, иногда трюк, затем следующая точка; время вышло — спать в угол.
  useEffect(() => {
    if (mode !== 'roam' || paused || dragging || walkMs || trick || !canRoam) {
      return;
    }
    if (!roamUntil.current) {
      roamUntil.current = Date.now() + ROAM_MS;
    }
    const delay = resting ? REST_MS : between(PAUSE_MS);
    const timer = window.setTimeout(() => {
      if (resting) {
        roamUntil.current = Date.now() + ROAM_MS;
        setResting(false);
        setTrick('hop');
      } else if (Date.now() > roamUntil.current) {
        setResting(true);
        walkTo(position, homeCorner().x, false);
      } else if (!trickedHere.current && Math.random() < TRICK_CHANCE) {
        trickedHere.current = true;
        setTrick(randomTrick());
      } else if (!walkTo(position, randomRoamX())) {
        setRetry((count) => count + 1);
      }
    }, delay);
    return () => {
      window.clearTimeout(timer);
    };
  }, [mode, paused, dragging, walkMs, trick, resting, position, canRoam, walkTo, retry]);

  // Закреплённый: время от времени трюк на месте.
  useEffect(() => {
    if (mode !== 'pinned' || paused || dragging || trick || !canRoam) {
      return;
    }
    const timer = window.setTimeout(() => {
      setTrick(randomTrick());
    }, between(PINNED_TRICK_MS));
    return () => {
      window.clearTimeout(timer);
    };
  }, [mode, paused, dragging, trick, canRoam]);

  // Трюк короткий: по окончании снова просто стоит.
  useEffect(() => {
    if (!trick) {
      return;
    }
    const timer = window.setTimeout(() => {
      setTrick(null);
    }, TRICK_MS[trick]);
    return () => {
      window.clearTimeout(timer);
    };
  }, [trick]);

  // Окно изменилось — помощник не должен остаться за краем.
  useEffect(() => {
    const onResize = () => {
      setWalkMs(0);
      setPosition((current) => fitPosition(current, mode));
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
    };
  }, [mode]);

  const endDrag = (event: ReactPointerEvent<HTMLElement>) => {
    const state = drag.current;
    if (state?.pointerId !== event.pointerId) {
      return;
    }
    drag.current = null;
    setDragging(false);
    if (state.moved) {
      // click, если он последует за перетаскиванием, придёт в этой же задаче — дальше флаг не нужен
      dragged.current = true;
      window.setTimeout(() => {
        dragged.current = false;
      }, 0);
      if (mode === 'pinned') {
        save({ mode, position });
      }
    }
  };

  return {
    mode,
    position,
    facing,
    walkMs,
    running: running && walkMs > 0,
    sleeping: mode === 'roam' && resting && !walkMs,
    trick: paused || dragging || walkMs ? null : trick,
    dragging,
    canRoam,
    freeze,
    pinHere,
    letRoam,
    onArrive: () => {
      setWalkMs(0);
    },
    consumeDrag: () => {
      const was = dragged.current;
      dragged.current = false;
      return was;
    },
    dragHandlers: {
      onPointerDown: (event) => {
        if (event.button !== 0) {
          return;
        }
        const origin = currentPoint();
        setPosition(origin);
        setWalkMs(0);
        dragged.current = false;
        drag.current = {
          pointerId: event.pointerId,
          start: { x: event.clientX, y: event.clientY },
          origin,
          moved: false,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
      },
      onPointerMove: (event) => {
        const state = drag.current;
        if (state?.pointerId !== event.pointerId) {
          return;
        }
        const dx = event.clientX - state.start.x;
        const dy = event.clientY - state.start.y;
        if (!state.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) {
          return;
        }
        if (!state.moved) {
          state.moved = true;
          setDragging(true);
        }
        if (dx) {
          setFacing(dx < 0 ? 'left' : 'right');
        }
        setPosition(fitPosition({ x: state.origin.x + dx, y: state.origin.y + dy }, mode));
      },
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
    },
  };
};
