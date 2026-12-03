import {
  ChevronDown,
  Globe,
  Headset,
  KeyRound,
  Network,
  Search,
  ShieldCheck,
  User,
  UserCog,
} from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';

import { useGetApiInfoQuery } from '@/entities/setting';
import { cx } from '@/shared/lib/cx';
import { Card, TextField } from '@/shared/ui';

import styles from './ApiDocs.module.css';
import {
  branches,
  integrationEndpoints,
  matches,
  type Block,
  type Branch,
  type BranchId,
  type Endpoint,
} from '../../model/catalog';
import { EndpointItem, MethodTag } from '../EndpointItem/EndpointItem';

type Selection = { kind: 'root' } | { kind: 'block'; branch: BranchId; block: string };

const branchIcon: Record<BranchId, ReactNode> = {
  admin: <UserCog size={20} />,
  support: <Headset size={20} />,
  user: <User size={20} />,
};

const total =
  integrationEndpoints.length +
  branches.reduce((n, b) => n + b.blocks.reduce((m, bl) => m + bl.endpoints.length, 0), 0);

const plural = (n: number, one: string, few: string, many: string) => {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return one;
  if (d >= 2 && d <= 4 && (h < 10 || h >= 20)) return few;
  return many;
};

const countLabel = (n: number) => `${String(n)} ${plural(n, 'ручка', 'ручки', 'ручек')}`;

const searchAll = (query: string) => {
  const found: { endpoint: Endpoint; trail: string; key: string }[] = [];
  integrationEndpoints
    .filter((e) => matches(e, query))
    .forEach((e) => found.push({ endpoint: e, trail: 'Общее', key: `root:${e.id}` }));
  branches.forEach((b) => {
    b.blocks.forEach((bl) => {
      bl.endpoints
        .filter((e) => matches(e, query))
        .forEach((e) =>
          found.push({ endpoint: e, trail: `${b.title} → ${bl.title}`, key: `${b.id}:${e.id}` }),
        );
    });
  });
  return found;
};

/**
 * «Открытая документация»: открытый API в виде дерева. Корень — общие правила и ручки интеграции,
 * ветви — роли (админ, ТП, пользователь), в ветвях — блоки ручек. Клик по блоку раскрывает его ручки ниже.
 */
export const ApiDocs = () => {
  const { data: info, isError } = useGetApiInfoQuery(undefined);
  const [selection, setSelection] = useState<Selection>({ kind: 'root' });
  const [collapsed, setCollapsed] = useState<Set<BranchId>>(() => new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const detailRef = useRef<HTMLDivElement>(null);

  const baseUrl = info?.base_url ?? 'https://<адрес платформы>/v1';
  const projectId = info?.project_id;
  const searching = query.trim().length > 0;

  const select = (next: Selection) => {
    setSelection(next);
    setOpenId(null);
    setQuery('');
    detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const toggleBranch = (id: BranchId) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleEndpoint = (key: string) => {
    setOpenId((prev) => (prev === key ? null : key));
  };

  const selectedBranch =
    selection.kind === 'block' ? branches.find((b) => b.id === selection.branch) : undefined;
  const selectedBlock =
    selection.kind === 'block'
      ? selectedBranch?.blocks.find((bl) => bl.id === selection.block)
      : undefined;

  const renderList = (items: { endpoint: Endpoint; key: string; trail?: string }[]) => (
    <ul className={styles.endpoints}>
      {items.map(({ endpoint, key, trail }) => (
        <EndpointItem
          key={key}
          endpoint={endpoint}
          trail={trail}
          open={openId === key}
          onToggle={() => {
            toggleEndpoint(key);
          }}
          baseUrl={baseUrl}
          projectId={projectId}
        />
      ))}
    </ul>
  );

  const blockHits = (bl: Block) => bl.endpoints.filter((e) => matches(e, query)).length;
  const branchHits = (b: Branch) => b.blocks.reduce((n, bl) => n + blockHits(bl), 0);

  return (
    <Card
      title="Открытая документация"
      actions={
        <TextField
          label="Найти ручку"
          placeholder="Найти ручку: ask, members, external_id…"
          value={query}
          onChange={(v) => {
            setQuery(v);
            setOpenId(null);
          }}
          icon={<Search size={16} />}
          clearable
          className={styles.search}
        />
      }
    >
      <p className={styles.lead}>
        Всё, что интеграция может сделать через <code>/v1</code>: по ролям, с тем, что ручка
        принимает и что возвращает. Нажмите на блок — ниже откроются его ручки.
      </p>

      <div className={styles.map}>
        <div className={styles.rootRow}>
          <button
            type="button"
            className={cx(styles.root, selection.kind === 'root' && !searching && styles.selected)}
            onClick={() => {
              select({ kind: 'root' });
            }}
          >
            <Network size={22} />
            <span className={styles.rootText}>
              <span className={styles.rootTitle}>
                Открытый API <code>/v1</code>
              </span>
              <span className={styles.rootMeta}>
                {countLabel(total)} · ключ X-Api-Key · общие правила
              </span>
            </span>
          </button>
        </div>

        <ul className={styles.branches}>
          {branches.map((b) => {
            const isCollapsed = collapsed.has(b.id);
            const active = selectedBranch?.id === b.id && !searching;
            const hits = branchHits(b);
            return (
              <li
                key={b.id}
                className={cx(
                  styles.branch,
                  styles[b.id],
                  active && styles.active,
                  searching && hits === 0 && styles.dim,
                )}
              >
                <button
                  type="button"
                  className={styles.branchNode}
                  aria-expanded={!isCollapsed}
                  onClick={() => {
                    toggleBranch(b.id);
                  }}
                >
                  <span className={styles.branchIcon}>{branchIcon[b.id]}</span>
                  <span className={styles.branchText}>
                    <span className={styles.branchTitle}>{b.title}</span>
                    <span className={styles.branchMeta}>{b.subtitle}</span>
                    <span className={styles.branchCount}>
                      {searching
                        ? `найдено: ${String(hits)}`
                        : `${String(b.blocks.length)} ${plural(b.blocks.length, 'блок', 'блока', 'блоков')}`}
                      {isCollapsed ? ' · свёрнуто' : ''}
                    </span>
                  </span>
                  <ChevronDown
                    size={18}
                    className={cx(styles.branchChevron, isCollapsed && styles.turned)}
                    aria-hidden="true"
                  />
                </button>
                {!isCollapsed ? (
                  <ul className={styles.blocks}>
                    {b.blocks.map((bl) => {
                      const isSelected =
                        selection.kind === 'block' &&
                        selection.branch === b.id &&
                        selection.block === bl.id &&
                        !searching;
                      const blHits = blockHits(bl);
                      return (
                        <li
                          key={bl.id}
                          className={cx(styles.block, isSelected && styles.blockActive)}
                        >
                          <button
                            type="button"
                            aria-pressed={isSelected}
                            className={cx(
                              styles.blockNode,
                              isSelected && styles.selected,
                              searching && blHits === 0 && styles.dim,
                              searching && blHits > 0 && styles.hit,
                            )}
                            onClick={() => {
                              select({ kind: 'block', branch: b.id, block: bl.id });
                            }}
                          >
                            <span className={styles.blockTitle}>{bl.title}</span>
                            <span className={styles.blockMethods}>
                              {bl.endpoints.map((e) => (
                                <span
                                  key={e.id}
                                  className={cx(styles.dot, styles[`dot${e.method}`])}
                                  title={`${e.method} ${e.path}`}
                                />
                              ))}
                              <span className={styles.blockCount}>
                                {countLabel(bl.endpoints.length)}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>

      <div className={styles.legend} aria-label="Обозначения">
        <MethodTag method="GET" /> получить
        <MethodTag method="POST" /> создать / действие
        <MethodTag method="PUT" /> назначить
        <MethodTag method="DELETE" /> удалить
        <MethodTag method="EVENT" /> приходит в /events и на вебхук
      </div>

      <div ref={detailRef} className={styles.detail}>
        {searching ? (
          <>
            <h3 className={styles.detailTitle}>Поиск: «{query.trim()}»</h3>
            {(() => {
              const found = searchAll(query);
              return found.length ? (
                renderList(found)
              ) : (
                <p className={styles.muted}>
                  Ничего не нашлось — попробуйте часть пути или имя поля.
                </p>
              );
            })()}
          </>
        ) : selection.kind === 'root' ? (
          <>
            <h3 className={styles.detailTitle}>Общие правила</h3>
            <dl className={styles.facts}>
              <div className={styles.fact}>
                <dt>Адрес</dt>
                <dd>
                  <code>{baseUrl}</code>
                </dd>
              </div>
              <div className={styles.fact}>
                <dt>
                  <KeyRound size={14} /> Авторизация
                </dt>
                <dd>
                  заголовок <code>X-Api-Key: &lt;ключ интеграции&gt;</code>; ключ выдаёт оператор
                  платформы
                </dd>
              </div>
              <div className={styles.fact}>
                <dt>Формат</dt>
                <dd>JSON, UTF-8; пользователь — ваш id (external_id)</dd>
              </div>
              <div className={styles.fact}>
                <dt>Ошибки</dt>
                <dd>
                  <code>{'{"code", "message", "retryable"}'}</code>, сообщения на русском
                </dd>
              </div>
              <div className={styles.fact}>
                <dt>Лимит</dt>
                <dd>
                  {info ? String(info.rate_per_minute) : '600'} запросов в минуту на ключ, сверх —
                  429 и Retry-After
                </dd>
              </div>
            </dl>

            <section className={styles.cors} aria-label="Доступ из браузера">
              <h4 className={styles.corsTitle}>
                <ShieldCheck size={18} /> Каким сайтам открыт API
              </h4>
              {isError ? (
                <p className={styles.muted}>Не удалось загрузить список сайтов.</p>
              ) : info && info.allowed_origins.length > 0 ? (
                <ul className={styles.origins}>
                  {info.allowed_origins.map((o) => (
                    <li key={o} className={styles.origin}>
                      <Globe size={14} /> {o}
                    </li>
                  ))}
                </ul>
              ) : info ? (
                <p className={styles.closed}>
                  Ни одному сайту: из браузера API закрыт, вызывать его можно только со своего
                  сервера.
                </p>
              ) : null}
              <p className={styles.muted}>
                Список задаёт оператор платформы в настройке <code>API_ALLOWED_ORIGINS</code>{' '}
                (CORS). Браузер пустит запрос к <code>/v1</code> только со страниц этих сайтов. CORS
                не действует на серверы и curl, поэтому доступ всё равно решает ключ — а ключ в коде
                страницы видит любой посетитель. Надёжнее вызывать API со своего сервера.
              </p>
            </section>

            <h3 className={styles.detailTitle}>Ручки интеграции</h3>
            {renderList(integrationEndpoints.map((e) => ({ endpoint: e, key: `root:${e.id}` })))}
          </>
        ) : selectedBranch && selectedBlock ? (
          <>
            <p className={styles.crumbs}>
              Открытый API → {selectedBranch.title} → <strong>{selectedBlock.title}</strong>
            </p>
            <h3 className={styles.detailTitle}>{selectedBlock.title}</h3>
            <p className={styles.muted}>{selectedBlock.description}</p>
            <p className={cx(styles.roleNote, styles[selectedBranch.id])}>
              {selectedBranch.description}
            </p>
            {renderList(
              selectedBlock.endpoints.map((e) => ({
                endpoint: e,
                key: `${selectedBranch.id}:${e.id}`,
              })),
            )}
          </>
        ) : null}
      </div>
    </Card>
  );
};
