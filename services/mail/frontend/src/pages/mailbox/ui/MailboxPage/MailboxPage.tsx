import { ArrowLeft, Menu } from 'lucide-react';
import { useState, type MouseEvent } from 'react';
import { Navigate } from 'react-router';

import {
  messageSelected,
  selectFolder,
  selectSelectedUid,
  useActiveAccount,
} from '@/entities/mailbox';
import { ComposeModal } from '@/features/compose-message';
import { getErrorMessage } from '@/shared/api';
import { routePaths } from '@/shared/config';
import { cx } from '@/shared/lib/cx';
import { useAppDispatch, useAppSelector } from '@/shared/lib/store';
import { Button, IconButton, Notice, Spinner } from '@/shared/ui';
import { AppHeader } from '@/widgets/app-header';
import { MailboxHeader } from '@/widgets/mailbox-header';
import { MailboxSidebar } from '@/widgets/mailbox-sidebar';
import { MessageList } from '@/widgets/message-list';
import { MessageReader } from '@/widgets/message-reader';

import styles from './MailboxPage.module.css';

/**
 * Почтовый клиент: папки, список писем и чтение выбранного письма.
 * На телефоне папки выезжают сбоку по кнопке меню, а письмо открывается на весь экран.
 */
export const MailboxPage = () => {
  const { account, accounts, isLoading, isError, refetch } = useActiveAccount();
  const dispatch = useAppDispatch();
  const selectedUid = useAppSelector(selectSelectedUid);
  const folder = useAppSelector(selectFolder);
  const [foldersOpen, setFoldersOpen] = useState(false);
  const [openedIn, setOpenedIn] = useState(folder);
  if (openedIn !== folder) {
    // выбрали папку — панель папок на телефоне закрывается
    setOpenedIn(folder);
    setFoldersOpen(false);
  }
  const closeOnAction = (event: MouseEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button, a')) {
      setFoldersOpen(false);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.center}>
        <Spinner size="lg" label="Загрузка ящиков" />
      </div>
    );
  }
  if (isError) {
    return (
      <div className={styles.center}>
        <Notice
          tone="danger"
          title="Не удалось загрузить список ящиков"
          action={<Button onClick={() => void refetch()}>Повторить</Button>}
        >
          {getErrorMessage(undefined, 'Проверьте соединение с сервером.')}
        </Notice>
      </div>
    );
  }
  if (accounts.length === 0) {
    return <Navigate to={routePaths.connect} replace />;
  }

  return (
    <div className={styles.page}>
      <AppHeader />
      <div className={styles.workspace}>
        {foldersOpen ? (
          <button
            type="button"
            className={styles.backdrop}
            aria-label="Закрыть папки"
            onClick={() => {
              setFoldersOpen(false);
            }}
          />
        ) : null}
        <div
          className={cx(styles.sidebar, foldersOpen && styles.sidebarOpen)}
          onClick={closeOnAction}
        >
          <MailboxSidebar />
        </div>
        <div className={styles.header}>
          <span className={styles.mobileOnly}>
            <IconButton
              label="Папки"
              icon={<Menu size={20} />}
              onClick={() => {
                setFoldersOpen(true);
              }}
            />
          </span>
          <MailboxHeader />
        </div>
        <div className={styles.list}>
          <MessageList />
        </div>
        <main className={cx(styles.reader, selectedUid !== null && styles.readerOpen)}>
          <div className={styles.readerBar}>
            <Button
              variant="ghost"
              icon={<ArrowLeft size={18} />}
              onClick={() => dispatch(messageSelected(null))}
            >
              К письмам
            </Button>
          </div>
          <div className={styles.readerBody}>
            <MessageReader />
          </div>
        </main>
      </div>
      <ComposeModal accountId={account?.id ?? null} />
    </div>
  );
};
