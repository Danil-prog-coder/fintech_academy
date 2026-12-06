import { type Answer } from '@/entities/qa';

export interface ChatAttachment {
  id: string;
  name: string;
}

export interface ChatTurn {
  id: number;
  question: string;
  answer: Answer | null;
  attachments?: ChatAttachment[];
  voice?: boolean;
  /** Запись живёт только в памяти вкладки: в хранилище аудио не кладём. */
  audio?: Blob;
}

/** Диалог привязан к проекту: память ассистента на платформе ведётся в рамках проекта. */
export interface Dialog {
  id: string;
  projectId: string | null;
  projectName?: string;
  updatedAt: number;
  turns: ChatTurn[];
}

export interface ChatHistoryState {
  active: Dialog;
  archive: Dialog[];
}

const MAX_DIALOGS = 30;
const MAX_TURNS = 30;
const LEGACY_PREFIX = 'mail.chat.';

export const storageKey = (userId: number) => `mail.chats.${String(userId)}`;

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const createDialog = (projectId: string | null): Dialog => ({
  id: newId(),
  projectId,
  updatedAt: Date.now(),
  turns: [],
});

export const isEmptyDialog = (dialog: Dialog) => !dialog.turns.some((turn) => turn.answer);

/** Проект диалога: по первому ответу платформы, иначе — тот, что выбран для пустого диалога. */
export const dialogProject = (dialog: Dialog) =>
  dialog.turns.find((turn) => turn.answer)?.answer?.project_id ?? dialog.projectId;

export const dialogTitle = (dialog: Dialog) => {
  const first = dialog.turns[0];
  if (!first) {
    return 'Новый диалог';
  }
  const text = first.question.replace(/\s+/g, ' ').trim();
  if (text) {
    return text;
  }
  if (first.voice) {
    return 'Голосовое сообщение';
  }
  if (first.attachments?.length) {
    return first.attachments.map((file) => file.name).join(', ');
  }
  return 'Диалог';
};

const answeredTurns = (turns: ChatTurn[]) =>
  turns
    .filter((turn) => turn.answer)
    .slice(-MAX_TURNS)
    .map(({ id, question, answer, attachments, voice }) => ({
      id,
      question,
      answer,
      attachments,
      voice,
    }));

const cleanDialog = (dialog: Dialog): Dialog => ({
  ...dialog,
  turns: answeredTurns(dialog.turns),
});

/** Убирает недоотвеченный вопрос и кладёт непустой диалог в начало истории. */
export const archiveDialog = (archive: Dialog[], dialog: Dialog, projectName?: string) => {
  const cleaned = cleanDialog(dialog);
  if (isEmptyDialog(cleaned)) {
    return archive;
  }
  const saved = { ...cleaned, projectId: dialogProject(cleaned), projectName };
  return [saved, ...archive.filter((d) => d.id !== dialog.id)].slice(0, MAX_DIALOGS);
};

/**
 * Диалог для следующего вопроса по проекту: текущий, если он пуст или по этому же проекту,
 * иначе текущий уходит в историю и начинается новый — как при смене проекта на странице чата.
 */
export const dialogForProject = (
  state: ChatHistoryState,
  projectId: string | null,
  projectName?: string,
): ChatHistoryState =>
  isEmptyDialog(state.active) || dialogProject(state.active) === projectId
    ? state
    : {
        active: createDialog(projectId),
        archive: archiveDialog(state.archive, state.active, projectName),
      };

/** Вопрос, заданный вне страницы чата (помощник-конверт): дописываем в текущий диалог. */
export const appendTurn = (
  state: ChatHistoryState,
  turn: Omit<ChatTurn, 'id'> & { answer: Answer },
  projectName?: string,
): ChatHistoryState => {
  const { active, archive } = dialogForProject(state, turn.answer.project_id, projectName);
  const id = (active.turns.at(-1)?.id ?? 0) + 1;
  return {
    archive,
    active: {
      ...active,
      projectId: active.turns.length ? active.projectId : turn.answer.project_id,
      updatedAt: Date.now(),
      turns: [...active.turns, { ...turn, id }],
    },
  };
};

/** Старый формат: один диалог на проект в sessionStorage — переносим их в историю. */
const loadLegacy = (userId: number): Dialog[] => {
  const prefix = `${LEGACY_PREFIX}${String(userId)}.`;
  const dialogs: Dialog[] = [];
  for (let i = 0; i < sessionStorage.length; i += 1) {
    const key = sessionStorage.key(i);
    if (key?.startsWith(prefix)) {
      const turns = JSON.parse(sessionStorage.getItem(key) ?? '[]') as ChatTurn[];
      const dialog = cleanDialog({
        ...createDialog(key.slice(prefix.length)),
        turns,
      });
      if (!isEmptyDialog(dialog)) {
        dialogs.push(dialog);
      }
    }
  }
  return dialogs;
};

export const loadHistory = (userId: number): ChatHistoryState => {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (raw) {
      const saved = JSON.parse(raw) as ChatHistoryState;
      return {
        active: cleanDialog(saved.active),
        archive: saved.archive.map(cleanDialog).filter((d) => !isEmptyDialog(d)),
      };
    }
    return { active: createDialog(null), archive: loadLegacy(userId) };
  } catch {
    return { active: createDialog(null), archive: [] };
  }
};

export const saveHistory = (userId: number, state: ChatHistoryState) => {
  let archive = state.archive;
  // При переполнении хранилища отбрасываем самые старые диалоги.
  for (;;) {
    try {
      localStorage.setItem(
        storageKey(userId),
        JSON.stringify({ active: cleanDialog(state.active), archive: archive.map(cleanDialog) }),
      );
      return;
    } catch {
      if (!archive.length) {
        return;
      }
      archive = archive.slice(0, Math.floor(archive.length / 2));
    }
  }
};
