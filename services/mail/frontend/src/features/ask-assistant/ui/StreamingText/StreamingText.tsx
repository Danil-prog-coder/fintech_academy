import { useEffect, useMemo, useRef, useState } from 'react';

/** Шаг анимации и границы её длительности: короткий ответ — ~0,3 с, длинный — не дольше 1,5 с. */
const TICK_MS = 30;
const MS_PER_WORD = 22;
const MIN_DURATION_MS = 300;
const MAX_DURATION_MS = 1500;

interface StreamingTextProps {
  text: string;
  className?: string;
  /** false — текст сразу целиком (ответы из истории). */
  animate: boolean;
  /** Каждый шаг печати: прокрутить переписку вниз. */
  onProgress?: () => void;
  onDone?: () => void;
}

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Ответ платформы приходит целиком; здесь он «печатается» по словам, как при стриминге.
 * Скорость подстраивается под длину, чтобы длинный ответ не грузился долго.
 */
export const StreamingText = ({
  text,
  className,
  animate,
  onProgress,
  onDone,
}: StreamingTextProps) => {
  // слова вместе с пробелами и переносами после них: склейка первых n кусков — точный префикс текста
  const words = useMemo(() => text.match(/\S+\s*|\s+/g) ?? [], [text]);
  const total = words.length;
  const [shown, setShown] = useState(() => (animate && !reducedMotion() ? 0 : total));
  const done = shown >= total;
  const callbacks = useRef({ onProgress, onDone });
  useEffect(() => {
    callbacks.current = { onProgress, onDone };
  });

  useEffect(() => {
    if (done) {
      callbacks.current.onDone?.();
      return;
    }
    const duration = Math.min(MAX_DURATION_MS, Math.max(MIN_DURATION_MS, total * MS_PER_WORD));
    const step = Math.max(1, Math.ceil(total / (duration / TICK_MS)));
    const timer = window.setInterval(() => {
      setShown((current) => Math.min(total, current + step));
    }, TICK_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, [total, done]);

  useEffect(() => {
    if (shown > 0 && shown < total) {
      callbacks.current.onProgress?.();
    }
  }, [shown, total]);

  return (
    <p className={className} aria-busy={!done}>
      {done ? text : words.slice(0, shown).join('')}
    </p>
  );
};
