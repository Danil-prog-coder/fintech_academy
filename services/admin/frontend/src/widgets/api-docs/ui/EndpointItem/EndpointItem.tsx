import { ChevronDown, Copy } from 'lucide-react';

import { cx } from '@/shared/lib/cx';
import { showToast } from '@/shared/lib/toast';

import styles from './EndpointItem.module.css';
import { buildCurl, resolvePath } from '../../lib/curl';
import { methodLabel, type Endpoint, type Field } from '../../model/catalog';

const methodClass = {
  GET: styles.get,
  POST: styles.post,
  PUT: styles.put,
  DELETE: styles.delete,
  EVENT: styles.event,
} as const;

export const MethodTag = ({ method }: { method: Endpoint['method'] }) => (
  <span className={cx(styles.method, methodClass[method])}>{methodLabel[method]}</span>
);

const FieldTable = ({ caption, fields }: { caption: string; fields: Field[] }) => (
  <table className={styles.table}>
    <caption className={styles.caption}>{caption}</caption>
    <tbody>
      {fields.map((f) => (
        <tr key={f.name}>
          <td className={styles.name}>
            <code>{f.name}</code>
            {f.required ? (
              <span className={styles.required} title="обязательное">
                *
              </span>
            ) : null}
          </td>
          <td className={styles.type}>
            <code>{f.type}</code>
          </td>
          <td className={styles.note}>{f.note}</td>
        </tr>
      ))}
    </tbody>
  </table>
);

const Json = ({ value }: { value: unknown }) => (
  <pre className={styles.json}>{JSON.stringify(value, null, 2)}</pre>
);

const copy = (text: string) => {
  navigator.clipboard.writeText(text).then(
    () => {
      showToast('Пример запроса скопирован', 'success');
    },
    () => {
      showToast('Не удалось скопировать', 'danger');
    },
  );
};

interface EndpointItemProps {
  endpoint: Endpoint;
  open: boolean;
  onToggle: () => void;
  baseUrl: string;
  projectId?: string;
  /** Где лежит ручка — для результатов поиска. */
  trail?: string;
}

/** Одна ручка: строка «метод + путь + название», по клику — что принимает и что возвращает. */
export const EndpointItem = ({
  endpoint: e,
  open,
  onToggle,
  baseUrl,
  projectId,
  trail,
}: EndpointItemProps) => {
  const isEvent = e.method === 'EVENT';
  const curl = isEvent ? null : buildCurl(e, baseUrl, projectId);
  const panelId = `endpoint-${e.id}`;

  return (
    <li className={cx(styles.item, open && styles.open)}>
      <button
        type="button"
        className={styles.head}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <MethodTag method={e.method} />
        <code className={styles.path}>{isEvent ? e.path : `/v1${e.path}`}</code>
        <span className={styles.title}>{e.title}</span>
        {trail ? <span className={styles.trail}>{trail}</span> : null}
        <ChevronDown size={18} className={styles.chevron} aria-hidden="true" />
      </button>
      {open ? (
        <div id={panelId} className={styles.body}>
          <p className={styles.summary}>{e.summary}</p>
          {e.who ? (
            <p className={styles.meta}>
              <strong>{isEvent ? 'Кому:' : 'Кто вызывает:'}</strong> {e.who}
            </p>
          ) : null}

          <div className={styles.columns}>
            <section className={styles.side} aria-label="Принимает">
              <h4 className={styles.sideTitle}>{isEvent ? 'Как получить' : 'Принимает'}</h4>
              {isEvent ? (
                <p className={styles.muted}>
                  <code>GET /v1/events</code> или вебхук — поле <code>type</code> ={' '}
                  <code>{e.path}</code>.
                </p>
              ) : null}
              {e.pathParams?.length ? <FieldTable caption="В пути" fields={e.pathParams} /> : null}
              {e.query?.length ? <FieldTable caption="В строке запроса" fields={e.query} /> : null}
              {e.body?.length ? <FieldTable caption="Тело JSON" fields={e.body} /> : null}
              {!isEvent && !e.pathParams?.length && !e.query?.length && !e.body?.length ? (
                <p className={styles.muted}>Только заголовок X-Api-Key.</p>
              ) : null}
              {e.bodyExample !== undefined ? <Json value={e.bodyExample} /> : null}
            </section>

            <section className={styles.side} aria-label="Возвращает">
              <h4 className={styles.sideTitle}>
                {isEvent ? 'Поля data' : 'Возвращает'}
                {!isEvent ? <span className={styles.status}>{e.status ?? '200'}</span> : null}
              </h4>
              {e.returns.length ? (
                <FieldTable caption={isEvent ? 'data' : 'Ответ JSON'} fields={e.returns} />
              ) : (
                <p className={styles.muted}>Пустой ответ.</p>
              )}
              {e.returnsExample !== undefined ? <Json value={e.returnsExample} /> : null}
            </section>
          </div>

          {e.errors?.length ? (
            <div className={styles.errors}>
              <h4 className={styles.sideTitle}>Ошибки</h4>
              <ul className={styles.errorList}>
                {e.errors.map((err) => (
                  <li key={err}>
                    <code>{err}</code>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {e.notes?.map((n) => (
            <p key={n} className={styles.meta}>
              {n}
            </p>
          ))}

          {curl ? (
            <div className={styles.curl}>
              <div className={styles.curlHead}>
                <h4 className={styles.sideTitle}>Пример: {resolvePath(e, projectId)}</h4>
                <button
                  type="button"
                  className={styles.copy}
                  onClick={() => {
                    copy(curl);
                  }}
                >
                  <Copy size={14} /> Скопировать
                </button>
              </div>
              <pre className={styles.json}>{curl}</pre>
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
};
