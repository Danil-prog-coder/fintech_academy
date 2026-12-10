import { ArrowLeft, ChevronDown, Lock, MessageSquare, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type SetStateAction } from 'react';
import { Link } from 'react-router';

import { useGetProjectsQuery, useSelectProjectMutation } from '@/entities/project';
import { getErrorMessage } from '@/shared/api';
import { routePaths } from '@/shared/config';
import { cx } from '@/shared/lib/cx';
import { showToast } from '@/shared/lib/toast';
import { Badge, Button, IconButton, Select } from '@/shared/ui';

import styles from './ChatWorkspace.module.css';
import {
  archiveDialog,
  createDialog,
  dialogProject,
  dialogTitle,
  isEmptyDialog,
  loadHistory,
  saveHistory,
  type ChatHistoryState,
  type ChatTurn,
  type Dialog,
} from '../../model/chatHistory';
import { ChatPanel } from '../ChatPanel/ChatPanel';

const dateFormat = new Intl.DateTimeFormat('ru', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

interface HistoryItemProps {
  dialog: Dialog;
  projectName: string | undefined;
  selected: boolean;
  onOpen: () => void;
  onDelete?: () => void;
  current?: boolean;
}

const HistoryItem = ({
  dialog,
  projectName,
  selected,
  onOpen,
  onDelete,
  current = false,
}: HistoryItemProps) => (
  <li className={cx(styles.item, selected && styles.selected)}>
    <button
      type="button"
      className={styles.open}
      aria-current={selected ? 'true' : undefined}
      onClick={onOpen}
    >
      <span className={styles.itemTitle}>{current ? 'Текущий диалог' : dialogTitle(dialog)}</span>
      <span className={styles.meta}>
        {[projectName, current ? null : dateFormat.format(dialog.updatedAt)]
          .filter(Boolean)
          .join(' · ')}
      </span>
    </button>
    {onDelete ? (
      <IconButton
        size="sm"
        label="Удалить диалог из истории"
        icon={<Trash2 size={14} />}
        onClick={onDelete}
      />
    ) : null}
  </li>
);

/** Чат с ассистентом: история диалогов слева, выбор проекта до первого вопроса. */
export const ChatWorkspace = ({ userId }: { userId: number }) => {
  const [history, setHistory] = useState<ChatHistoryState>(() => loadHistory(userId));
  const [viewingId, setViewingId] = useState<string | null>(null);
  // на телефоне история свёрнута, чтобы всё место было у переписки
  const [historyOpen, setHistoryOpen] = useState(false);
  const { data: projects } = useGetProjectsQuery(undefined);
  const [selectProject, { isLoading: switching }] = useSelectProjectMutation();
  const currentProjectId = projects?.current_project_id ?? null;

  const projectName = useCallback(
    (dialog: Dialog) => {
      const id = dialogProject(dialog);
      return projects?.projects.find((p) => p.id === id)?.name ?? dialog.projectName;
    },
    [projects],
  );

  useEffect(() => {
    saveHistory(userId, history);
  }, [userId, history]);

  // Текущий проект сменили в другом месте (страница «Проекты»), а в диалоге уже есть ответы
  // по старому проекту: продолжать его нельзя — убираем в историю и начинаем новый.
  // Обновление прямо при рендере: после него диалог пуст, и условие больше не выполняется.
  if (
    projects &&
    !isEmptyDialog(history.active) &&
    dialogProject(history.active) !== currentProjectId
  ) {
    setHistory({
      active: createDialog(currentProjectId),
      archive: archiveDialog(history.archive, history.active, projectName(history.active)),
    });
  }

  const setTurns = useCallback(
    (update: SetStateAction<ChatTurn[]>) => {
      setHistory((state) => {
        const turns = typeof update === 'function' ? update(state.active.turns) : update;
        return {
          ...state,
          active: {
            ...state.active,
            turns,
            // Пока вопросов нет, диалог следует за выбранным проектом; дальше проект закреплён.
            projectId: state.active.turns.length ? state.active.projectId : currentProjectId,
            updatedAt: Date.now(),
          },
        };
      });
    },
    [currentProjectId],
  );

  const newDialog = () => {
    setViewingId(null);
    setHistory((state) => ({
      active: createDialog(currentProjectId),
      archive: archiveDialog(state.archive, state.active, projectName(state.active)),
    }));
  };

  const deleteDialog = (id: string) => {
    if (viewingId === id) {
      setViewingId(null);
    }
    setHistory((state) => ({ ...state, archive: state.archive.filter((d) => d.id !== id) }));
  };

  const viewing = history.archive.find((d) => d.id === viewingId);
  const active = history.active;
  const locked = active.turns.length > 0;
  const pending = active.turns.some((turn) => !turn.answer);

  const projectOptions = [
    ...(currentProjectId ? [] : [{ value: '', label: 'Выберите проект' }]),
    ...(projects?.projects.map((p) => ({ value: p.id, label: p.name })) ?? []),
  ];

  const picker =
    projects?.projects.length === 0 ? (
      <span className={styles.hint}>
        Проектов пока нет — <Link to={routePaths.projects}>создайте или подключите проект</Link>
      </span>
    ) : (
      <>
        <span className={styles.pickerLabel}>Проект</span>
        <Select
          label="Проект диалога"
          size="sm"
          value={currentProjectId ?? ''}
          options={projectOptions}
          disabled={!projects || locked || switching}
          onChange={(id) => {
            if (id && id !== currentProjectId) {
              selectProject(id)
                .unwrap()
                .catch((cause: unknown) => {
                  showToast(getErrorMessage(cause, 'Не удалось выбрать проект'), 'danger');
                });
            }
          }}
        />
        {locked ? (
          <span className={styles.hint} title="Проект выбирают до первого вопроса">
            <Lock size={14} aria-hidden /> закреплён за диалогом
          </span>
        ) : null}
      </>
    );

  return (
    <div className={styles.workspace}>
      <button
        type="button"
        className={styles.historyToggle}
        aria-expanded={historyOpen}
        onClick={() => {
          setHistoryOpen((open) => !open);
        }}
      >
        <MessageSquare size={16} aria-hidden />
        История чатов{history.archive.length ? ` (${String(history.archive.length)})` : ''}
        <ChevronDown
          size={16}
          aria-hidden
          className={historyOpen ? styles.chevronOpen : undefined}
        />
      </button>
      <aside
        className={cx(styles.sidebar, historyOpen && styles.sidebarOpen)}
        aria-label="История чатов"
        onClick={(event) => {
          if ((event.target as HTMLElement).closest('button')) {
            setHistoryOpen(false);
          }
        }}
      >
        <h2 className={styles.sidebarTitle}>
          <MessageSquare size={16} aria-hidden /> История чатов
        </h2>
        <ul className={styles.list}>
          <HistoryItem
            current
            dialog={active}
            projectName={projectName(locked ? active : { ...active, projectId: currentProjectId })}
            selected={!viewing}
            onOpen={() => {
              setViewingId(null);
            }}
          />
          {history.archive.map((dialog) => (
            <HistoryItem
              key={dialog.id}
              dialog={dialog}
              projectName={projectName(dialog)}
              selected={dialog.id === viewing?.id}
              onOpen={() => {
                setViewingId(dialog.id);
              }}
              onDelete={() => {
                deleteDialog(dialog.id);
              }}
            />
          ))}
        </ul>
        {history.archive.length === 0 ? (
          <p className={styles.hint}>
            Здесь появятся прошлые диалоги, когда вы нажмёте «Новый диалог».
          </p>
        ) : null}
      </aside>
      <div className={styles.panel}>
        {viewing ? (
          <ChatPanel
            readOnly
            turns={viewing.turns}
            setTurns={setTurns}
            onNewDialog={newDialog}
            toolbar={
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<ArrowLeft size={16} />}
                  onClick={() => {
                    setViewingId(null);
                  }}
                >
                  {pending ? 'К текущему диалогу (ждёт ответа)' : 'К текущему диалогу'}
                </Button>
                {projectName(viewing) ? <Badge tone="neutral">{projectName(viewing)}</Badge> : null}
              </>
            }
          />
        ) : (
          <ChatPanel
            turns={active.turns}
            setTurns={setTurns}
            onNewDialog={newDialog}
            toolbar={picker}
          />
        )}
      </div>
    </div>
  );
};
