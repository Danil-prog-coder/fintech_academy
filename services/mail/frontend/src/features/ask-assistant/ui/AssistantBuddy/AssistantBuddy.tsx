import { ArrowRight, Footprints, Keyboard, Mic, Pin, Send, Square, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import { useGetProjectsQuery } from '@/entities/project';
import {
  describeAskError,
  FeedbackButtons,
  SourceList,
  useAskMutation,
  useResetChatMutation,
  useTranscribeMutation,
  type Answer,
  type AskErrorInfo,
} from '@/entities/qa';
import { useGetMeQuery } from '@/entities/session';
import { routePaths } from '@/shared/config';
import { cx } from '@/shared/lib/cx';
import { Button, IconButton, Notice } from '@/shared/ui';

import styles from './AssistantBuddy.module.css';
import { BUDDY_BOX, useBuddyMotion } from '../../lib/useBuddyMotion';
import { recordVoice } from '../../lib/voiceRecording';
import {
  appendTurn,
  dialogForProject,
  dialogProject,
  isEmptyDialog,
  loadHistory,
  saveHistory,
} from '../../model/chatHistory';
import { BuddySprite, type BuddyMood } from '../BuddySprite/BuddySprite';
import { StreamingText } from '../StreamingText/StreamingText';

const MAX_QUESTION_LENGTH = 4000;
const PANEL_WIDTH = 340;
const SCREEN_GAP = 12;
const HINT_KEY = 'mail.buddy.hint';
const HINT_MS = 7000;
/** Иногда помощник сам что-нибудь говорит: раз в 40–80 с, фраза висит 5 с. */
const PHRASE_EVERY_MS = [40_000, 80_000] as const;
const PHRASE_MS = 5000;
const PHRASES = [
  'Есть вопрос по документации? Нажмите на меня!',
  'Могу ответить голосом — просто скажите.',
  'Не хотите писать письмо? Спросите сначала меня.',
  'Закрепите меня, и сможете перетащить куда удобно.',
  'Ищу ответы только в документации проекта и показываю источники.',
  'Ответ из пузыря сохраняется в «Чате».',
];

type Input = 'none' | 'text' | 'voice';
type Phase = 'idle' | 'transcribing' | 'asking';

interface Result {
  question: string;
  voice: boolean;
  answer: Answer;
}

const recordingLabel = {
  starting: 'Ожидаю доступ к микрофону…',
  active: 'Слушаю…',
  processing: 'Готовлю запись…',
} as const;

const plainError = (message: string): AskErrorInfo => ({
  message,
  needsProject: false,
  retryable: false,
});

const hintSeen = () => {
  try {
    return localStorage.getItem(HINT_KEY) === '1';
  } catch {
    return true;
  }
};

/**
 * Помощник-конверт на страницах почты: по клику — плашка «написать / голосом»,
 * ответ приходит в пузыре и сохраняется в текущий диалог страницы «Чат».
 */
export const AssistantBuddy = () => {
  const { data: me } = useGetMeQuery(undefined);
  const { data: projects } = useGetProjectsQuery(undefined);
  const [ask] = useAskMutation();
  const [transcribe] = useTranscribeMutation();
  const [reset] = useResetChatMutation();

  const container = useRef<HTMLDivElement>(null);
  const recordingController = useRef<AbortController | null>(null);
  const stopRecording = useRef<(() => void) | null>(null);
  const activeRequest = useRef<{ abort: () => void } | null>(null);

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState<Input>('none');
  const [text, setText] = useState('');
  const [recording, setRecording] = useState<keyof typeof recordingLabel | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [asked, setAsked] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [typing, setTyping] = useState(false);
  const [failure, setFailure] = useState<AskErrorInfo | null>(null);
  const [hint, setHint] = useState(() => !hintSeen());
  const [phrase, setPhrase] = useState<string | null>(null);
  const [hovered, setHovered] = useState(false);

  const busy = phase !== 'idle' || recording !== null;
  // под курсором стоит и машет — по нему легко попасть
  const motion = useBuddyMotion(container, open || busy || hint || hovered);
  const quiet = open || busy || hint || motion.sleeping || motion.dragging;

  // Сам заговаривает время от времени, пока с ним не разговаривают.
  useEffect(() => {
    if (quiet) {
      return;
    }
    const [min, max] = PHRASE_EVERY_MS;
    const timer = window.setTimeout(
      () => {
        setPhrase(PHRASES[Math.floor(Math.random() * PHRASES.length)] ?? null);
      },
      min + Math.random() * (max - min),
    );
    return () => {
      window.clearTimeout(timer);
    };
  }, [quiet, phrase]);

  useEffect(() => {
    if (!phrase) {
      return;
    }
    const timer = window.setTimeout(() => {
      setPhrase(null);
    }, PHRASE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [phrase]);

  // Подсказка при первом знакомстве: показывается один раз.
  useEffect(() => {
    if (!hint) {
      return;
    }
    try {
      localStorage.setItem(HINT_KEY, '1');
    } catch {
      // без хранилища подсказка покажется и в следующий раз — не страшно
    }
    const timer = window.setTimeout(() => {
      setHint(false);
    }, HINT_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [hint]);

  // Ушли со страницы (например, в чат) — запись и запрос отменяем, чтобы не писать в историю вслепую.
  useEffect(
    () => () => {
      recordingController.current?.abort();
      activeRequest.current?.abort();
    },
    [],
  );

  const cancelRecording = () => {
    recordingController.current?.abort();
    recordingController.current = null;
    stopRecording.current = null;
    setRecording(null);
    setInput('none');
  };

  const close = () => {
    if (recordingController.current) {
      cancelRecording();
    }
    setOpen(false);
  };
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  // Клик мимо помощника закрывает плашку (запись при этом не обрываем), Esc — откуда угодно:
  // после отправки поле ввода пропадает, и фокус уже не внутри плашки.
  useEffect(() => {
    if (!open) {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      if (
        !recordingController.current &&
        event.target instanceof Node &&
        !container.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeRef.current();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const projectName = (id: string | null) => projects?.projects.find((p) => p.id === id)?.name;

  const submit = async (question: string, audio?: Blob) => {
    if (!me || activeRequest.current) {
      return;
    }
    setFailure(null);
    setResult(null);
    setAsked(audio ? null : question);
    setPhase(audio ? 'transcribing' : 'asking');
    // запрос отменён уходом со страницы: состояние уже никому не показываем
    const flags = { aborted: false };
    const track = <T extends { abort: () => void }>(request: T): T => {
      activeRequest.current = {
        abort: () => {
          flags.aborted = true;
          request.abort();
        },
      };
      return request;
    };
    try {
      let message = question.trim();
      if (audio) {
        message = (await track(transcribe(audio)).unwrap()).text.trim();
        if (!message) {
          setFailure(
            plainError('Не удалось разобрать речь. Попробуйте ещё раз или напишите текстом.'),
          );
          return;
        }
        setAsked(message);
        setPhase('asking');
      }
      if (message.length > MAX_QUESTION_LENGTH) {
        setFailure(plainError('Вопрос длиннее 4000 символов — сократите его.'));
        return;
      }
      // Новый диалог — чистим память ассистента на платформе, как это делает страница чата.
      const currentProject = projects?.current_project_id ?? null;
      if (isEmptyDialog(dialogForProject(loadHistory(me.id), currentProject).active)) {
        await track(reset(undefined)).unwrap();
      }
      const answer = await track(ask({ message })).unwrap();
      const history = loadHistory(me.id);
      saveHistory(
        me.id,
        appendTurn(
          history,
          { question: message, answer, voice: Boolean(audio) },
          projectName(dialogProject(history.active)),
        ),
      );
      setResult({ question: message, voice: Boolean(audio), answer });
      setTyping(true);
      setText('');
      setOpen(true);
    } catch (cause) {
      if (!flags.aborted) {
        setFailure(describeAskError(cause));
        setOpen(true);
      }
    } finally {
      activeRequest.current = null;
      if (!flags.aborted) {
        setPhase('idle');
      }
    }
  };

  const startVoice = async () => {
    if (recordingController.current || activeRequest.current) {
      return;
    }
    setInput('voice');
    setFailure(null);
    setResult(null);
    setRecording('starting');
    const controller = new AbortController();
    recordingController.current = controller;
    try {
      const audio = await recordVoice(
        controller.signal,
        (stop) => {
          stopRecording.current = stop;
          setRecording('active');
        },
        () => {
          stopRecording.current = null;
          if (!controller.signal.aborted) {
            setRecording('processing');
          }
        },
      );
      if (!controller.signal.aborted) {
        recordingController.current = null;
        setRecording(null);
        setInput('none');
        void submit('', audio);
      }
    } catch (cause) {
      if (!controller.signal.aborted) {
        setRecording(null);
        setInput('none');
        setFailure(
          plainError(
            cause instanceof DOMException
              ? 'Не удалось записать голос. Проверьте доступ к микрофону и попробуйте снова.'
              : cause instanceof Error
                ? cause.message
                : 'Не удалось записать голосовое сообщение.',
          ),
        );
      }
    } finally {
      if (recordingController.current === controller) {
        recordingController.current = null;
        stopRecording.current = null;
      }
    }
  };

  const mood: BuddyMood = recording
    ? 'listen'
    : busy
      ? 'think'
      : typing
        ? 'talk'
        : motion.dragging
          ? 'walk'
          : motion.walkMs
            ? motion.running
              ? 'run'
              : 'walk'
            : motion.sleeping
              ? 'sleep'
              : 'idle';
  const trick = mood === 'idle' && !open ? (hovered ? 'wave' : motion.trick) : null;
  const bubble = busy
    ? 'dots'
    : hint
      ? 'Спросите меня о документации проекта!'
      : mood === 'sleep'
        ? 'z z z…'
        : phrase;

  // Плашка под помощником, а если он в нижней половине экрана — над ним; по ширине — в пределах окна.
  const { x, y } = motion.position;
  const width = Math.min(PANEL_WIDTH, window.innerWidth - SCREEN_GAP * 2);
  const left = Math.min(
    Math.max(BUDDY_BOX.width / 2 - width / 2, SCREEN_GAP - x),
    window.innerWidth - SCREEN_GAP - width - x,
  );
  const below = y + BUDDY_BOX.height / 2 < window.innerHeight / 2;
  const maxHeight = below
    ? window.innerHeight - y - BUDDY_BOX.height - SCREEN_GAP * 2
    : y - SCREEN_GAP * 2;

  return (
    <div
      ref={container}
      className={cx(styles.root, motion.dragging && styles.dragging)}
      style={{
        transform: `translate3d(${String(x)}px, ${String(y)}px, 0)`,
        transitionDuration: `${String(motion.walkMs)}ms`,
      }}
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget && event.propertyName === 'transform') {
          motion.onArrive();
        }
      }}
    >
      {!open && bubble ? (
        <div
          className={cx(
            styles.bubble,
            below ? styles.bubbleBelow : styles.bubbleAbove,
            x + BUDDY_BOX.width / 2 > window.innerWidth / 2 ? styles.bubbleEnd : styles.bubbleStart,
          )}
        >
          {bubble === 'dots' ? (
            <span className={styles.dots} aria-label="Помощник думает">
              <i />
              <i />
              <i />
            </span>
          ) : (
            bubble
          )}
        </div>
      ) : null}
      <button
        type="button"
        className={cx(styles.buddy, recording === 'active' && styles.listening)}
        aria-label="Помощник: задать вопрос"
        aria-expanded={open}
        title="Помощник: задать вопрос"
        {...motion.dragHandlers}
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse') {
            motion.freeze();
            setHovered(true);
          }
        }}
        onPointerLeave={() => {
          setHovered(false);
        }}
        onClick={() => {
          if (motion.consumeDrag()) {
            return;
          }
          motion.freeze();
          setHint(false);
          setPhrase(null);
          if (open) {
            close();
          } else {
            setOpen(true);
          }
        }}
      >
        <BuddySprite mood={mood} trick={trick} facing={motion.facing} />
      </button>
      {open ? (
        <div
          className={styles.panel}
          role="dialog"
          aria-label="Помощник"
          style={{
            width,
            left,
            maxHeight: Math.max(200, maxHeight),
            ...(below ? { top: BUDDY_BOX.height + 6 } : { bottom: BUDDY_BOX.height + 6 }),
          }}
        >
          <div className={styles.head}>
            <span className={styles.title}>Спросить по документации</span>
            {motion.canRoam ? (
              <IconButton
                size="sm"
                label={motion.mode === 'roam' ? 'Закрепить здесь' : 'Отпустить погулять'}
                icon={motion.mode === 'roam' ? <Pin size={16} /> : <Footprints size={16} />}
                onClick={motion.mode === 'roam' ? motion.pinHere : motion.letRoam}
              />
            ) : null}
            <IconButton size="sm" label="Закрыть" icon={<X size={16} />} onClick={close} />
          </div>

          <div className={styles.actions}>
            <Button
              size="sm"
              variant={input === 'text' ? 'primary' : 'secondary'}
              icon={<Keyboard size={16} />}
              disabled={busy}
              onClick={() => {
                setInput('text');
                setFailure(null);
              }}
            >
              Написать
            </Button>
            <Button
              size="sm"
              variant={input === 'voice' ? 'primary' : 'secondary'}
              icon={<Mic size={16} />}
              disabled={busy}
              onClick={() => void startVoice()}
            >
              Голосом
            </Button>
          </div>

          {input === 'text' && phase === 'idle' ? (
            <form
              className={styles.form}
              onSubmit={(event) => {
                event.preventDefault();
                void submit(text);
              }}
            >
              <textarea
                className={styles.input}
                aria-label="Вопрос помощнику"
                placeholder="Например: как подключить почтовый ящик?"
                rows={2}
                maxLength={MAX_QUESTION_LENGTH}
                autoFocus
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    void submit(text);
                  }
                }}
              />
              <IconButton
                type="submit"
                variant="outline"
                label="Отправить вопрос"
                icon={<Send size={16} />}
                disabled={!text.trim()}
              />
            </form>
          ) : null}

          {recording ? (
            <div className={styles.recording} role="status">
              <span className={styles.recDot} aria-hidden />
              <span className={styles.recText}>{recordingLabel[recording]}</span>
              <Button
                size="sm"
                variant="primary"
                icon={<Square size={14} />}
                disabled={recording !== 'active'}
                onClick={() => stopRecording.current?.()}
              >
                Отправить
              </Button>
              <IconButton
                size="sm"
                label="Отменить запись"
                icon={<X size={16} />}
                onClick={cancelRecording}
              />
            </div>
          ) : null}

          {phase === 'idle' ? null : (
            <div className={styles.thinking} role="status">
              {asked ? <p className={styles.question}>{asked}</p> : null}
              <span className={styles.thinkingLine}>
                <span className={styles.dots} aria-hidden>
                  <i />
                  <i />
                  <i />
                </span>
                {phase === 'transcribing' ? 'Распознаю речь…' : 'Ищу ответ в документации…'}
              </span>
            </div>
          )}

          {failure ? (
            <Notice
              tone="danger"
              compact
              action={
                failure.needsProject ? (
                  <Link to={routePaths.projects}>Перейти к проектам</Link>
                ) : undefined
              }
            >
              {failure.message}
              {failure.retryable
                ? `${/[.!?…]$/.test(failure.message) ? '' : '.'} Можно повторить.`
                : ''}
            </Notice>
          ) : null}

          {result ? (
            <div className={styles.answer}>
              <p className={styles.question}>
                {result.voice ? <Mic size={12} aria-label="Голосом" /> : null} {result.question}
              </p>
              <StreamingText
                className={styles.text}
                text={result.answer.text}
                animate={typing}
                onDone={() => {
                  setTyping(false);
                }}
              />
              {typing ? null : (
                <>
                  {result.answer.question_id ? (
                    <Notice tone="info" compact>
                      Вопрос передан администраторам проекта — их ответ придёт в уведомления.
                    </Notice>
                  ) : null}
                  {result.answer.escalation ? (
                    <Notice tone="info" compact>
                      Обращение {result.answer.escalation.key} передано в поддержку.
                    </Notice>
                  ) : null}
                  <SourceList sources={result.answer.sources ?? []} />
                  {result.answer.action === 'answer' ? (
                    <FeedbackButtons requestId={result.answer.request_id} />
                  ) : null}
                  <Link className={styles.toChat} to={routePaths.chat}>
                    Продолжить в чате <ArrowRight size={14} aria-hidden />
                  </Link>
                </>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
