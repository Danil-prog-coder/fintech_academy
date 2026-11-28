import { useGetMeQuery } from '@/entities/session';
import { ChatWorkspace } from '@/features/ask-assistant';
import { Skeleton } from '@/shared/ui';
import { AppHeader } from '@/widgets/app-header';

import styles from './ChatPage.module.css';

/** Чат с ассистентом по документации проекта. */
export const ChatPage = () => {
  const { data: me } = useGetMeQuery(undefined);

  return (
    <div className={styles.page}>
      <AppHeader />
      <main className={styles.main}>
        <h1 className={styles.title}>Чат с ассистентом</h1>
        <div className={styles.chat}>
          {me ? <ChatWorkspace key={me.id} userId={me.id} /> : <Skeleton height={320} />}
        </div>
      </main>
    </div>
  );
};
