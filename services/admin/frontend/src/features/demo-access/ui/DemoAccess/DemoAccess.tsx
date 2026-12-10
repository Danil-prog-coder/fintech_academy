import { PlayCircle } from 'lucide-react';

import { useDemoLoginMutation, useGetDemoInfoQuery, type Me } from '@/entities/session';
import { getErrorMessage } from '@/shared/api';
import { Button, Notice } from '@/shared/ui';

import styles from './DemoAccess.module.css';

interface DemoAccessProps {
  onDone: (me: Me) => void;
}

/**
 * Кнопка «Демо» на страницах регистрации и входа: без регистрации сразу в готовый проект
 * с заполненной базой, где можно работать как админ. Видна, только если демо включено на сервере.
 */
export const DemoAccess = ({ onDone }: DemoAccessProps) => {
  const { data: info } = useGetDemoInfoQuery(undefined);
  const [demoLogin, { isLoading, error }] = useDemoLoginMutation();

  if (!info?.enabled) {
    return null;
  }

  return (
    <section className={styles.card} aria-label="Демо-доступ">
      <Button
        variant="primary"
        size="lg"
        fullWidth
        className={styles.button}
        icon={<PlayCircle size={20} />}
        disabled={isLoading}
        onClick={() => {
          void demoLogin(undefined)
            .unwrap()
            .then(onDone)
            .catch(() => undefined);
        }}
      >
        {isLoading ? 'Открываем…' : 'Демо'}
      </Button>
      <p className={styles.hint}>
        Без регистрации: готовый проект с документацией, вопросами и обращениями — можно сразу
        работать.
      </p>
      {error ? <Notice tone="danger">{getErrorMessage(error)}</Notice> : null}
    </section>
  );
};
