/**
 * Справочник открытого API `/v1` для раздела «Документация» на сайте.
 * Источник правды — services/admin/backend/admin_api/api/v1.py и docs/API.md: меняете ручку — поправьте и здесь.
 */

export type Method = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'EVENT';

export interface Field {
  name: string;
  type: string;
  required?: boolean;
  note: string;
}

export interface Endpoint {
  id: string;
  method: Method;
  /** Путь от `/v1`; `{id}` — id проекта. Для событий — тип события. */
  path: string;
  title: string;
  summary: string;
  /** Кто вправе вызвать (или кому придёт событие). */
  who?: string;
  pathParams?: Field[];
  query?: Field[];
  body?: Field[];
  bodyExample?: unknown;
  status?: string;
  returns: Field[];
  returnsExample?: unknown;
  errors?: string[];
  notes?: string[];
}

export interface Block {
  id: string;
  title: string;
  description: string;
  endpoints: Endpoint[];
}

export type BranchId = 'admin' | 'support' | 'user';

export interface Branch {
  id: BranchId;
  title: string;
  subtitle: string;
  description: string;
  blocks: Block[];
}

// ------------------------------------------------------------------ общие поля
const projectId: Field = { name: 'id', type: 'string', required: true, note: 'id проекта' };
const externalIdPath: Field = {
  name: 'external_id',
  type: 'string',
  required: true,
  note: 'id пользователя в вашей системе',
};
const escKey: Field = {
  name: 'key',
  type: 'string',
  required: true,
  note: 'ключ обращения, например ESC-12',
};
const externalId: Field = {
  name: 'external_id',
  type: 'string',
  required: true,
  note: 'кто действует: id пользователя в вашей системе (до 128 символов)',
};
const actingId: Field = {
  name: 'acting_external_id',
  type: 'string',
  required: true,
  note: 'кто выполняет действие: владелец или админ проекта',
};

const projectView = {
  id: '1f3a9c0b',
  name: 'Отдел кадров',
  role: 'owner',
  created_at: '2026-12-01T10:00:00Z',
};
const memberView = {
  external_id: 'u-77',
  role: 'user',
  display_name: 'Анна',
  allowed_sections: null,
  panel_login: null,
  panel_password_set: false,
  created_at: '…',
  updated_at: '…',
};
const memberFields: Field[] = [
  { name: 'external_id', type: 'string', note: 'id пользователя' },
  { name: 'role', type: "'owner' | 'admin' | 'support' | 'user'", note: 'статус в проекте' },
  { name: 'display_name', type: 'string | null', note: 'имя' },
  { name: 'allowed_sections', type: 'string[] | null', note: 'открытые разделы; null — все' },
  { name: 'panel_login', type: 'string | null', note: 'логин на сайте (для admin и support)' },
  { name: 'panel_password_set', type: 'boolean', note: 'доступ привязан к аккаунту сайта' },
  { name: 'created_at, updated_at', type: 'ISO-дата', note: '' },
];
const escalationView = {
  key: 'ESC-12',
  status: 'waiting',
  priority: 'Medium',
  reason: 'user_request',
  summary: 'Как оформить отпуск?',
  question: 'Как оформить отпуск?',
  external_id: 'u-7',
  created_at: '…',
  taken_at: null,
  closed_at: null,
  user_rating: null,
};
const escalationFields: Field[] = [
  { name: 'key', type: 'string', note: 'ключ обращения' },
  {
    name: 'status',
    type: 'string',
    note: 'waiting / in_progress / waiting_customer / resolved / closed',
  },
  { name: 'priority, reason, summary, question', type: 'string', note: 'суть обращения' },
  { name: 'taken_at, closed_at', type: 'ISO-дата | null', note: 'когда ТП взяла и закрыла' },
  { name: 'user_rating', type: '1 | -1 | null', note: 'оценка пользователя' },
];
const messagesField: Field = {
  name: 'messages',
  type: '{id, author, author_name, text, internal, created_at}[]',
  note: 'переписка; внутренние заметки ТП не показываются',
};

const svcErrors = ['503 llm_unavailable — сервис ответов недоступен, повторите позже'];

// ------------------------------------------------------------------ корень: всё, что про интеграцию в целом
export const integrationEndpoints: Endpoint[] = [
  {
    id: 'integration-me',
    method: 'GET',
    path: '/integration',
    title: 'Моя интеграция',
    summary: 'Проверить ключ: какой интеграции он принадлежит и куда уходят вебхуки.',
    returns: [
      { name: 'slug, name', type: 'string', note: 'интеграция' },
      { name: 'key_prefix', type: 'string', note: 'начало ключа — понять, какой ключ в работе' },
      { name: 'webhook_url', type: 'string | null', note: 'адрес вебхука' },
    ],
    returnsExample: {
      slug: 'my-bot',
      name: 'Мой бот',
      key_prefix: 'ik_my-bot_ab12',
      webhook_url: null,
    },
    errors: ['401 unauthorized — нет ключа или он неверный'],
  },
  {
    id: 'events-poll',
    method: 'GET',
    path: '/events',
    title: 'Забрать события',
    summary:
      'Ответы, которые приходят позже (админ ответил, ТП написала, документация обновилась). Работает без публичного адреса.',
    query: [
      { name: 'after', type: 'int', note: 'id последнего обработанного события, по умолчанию 0' },
      { name: 'limit', type: 'int 1…500', note: 'по умолчанию 100' },
    ],
    returns: [
      {
        name: 'events',
        type: '{id, event_id, type, project_id, created_at, data}[]',
        note: 'по возрастанию id',
      },
      { name: 'next_after', type: 'int', note: 'передайте в after в следующий раз' },
    ],
    returnsExample: {
      events: [
        {
          id: 17,
          event_id: 'uuid',
          type: 'question.answered',
          project_id: '1f3a9c0b',
          created_at: '…',
          data: {},
        },
      ],
      next_after: 17,
    },
    notes: ['Доставка «как минимум один раз»: дедуплицируйте по event_id.'],
  },
  {
    id: 'webhook-put',
    method: 'PUT',
    path: '/integration/webhook',
    title: 'Подключить вебхук',
    summary: 'Платформа сама пришлёт POST на ваш адрес при каждом событии, с подписью.',
    body: [
      { name: 'url', type: 'string', required: true, note: 'только https и не во внутреннюю сеть' },
    ],
    bodyExample: { url: 'https://bot.example.com/platform-hook' },
    returns: [
      { name: 'url', type: 'string', note: 'сохранённый адрес' },
      { name: 'secret', type: 'string', note: 'секрет подписи — показывается один раз' },
    ],
    returnsExample: { url: 'https://bot.example.com/platform-hook', secret: 'whsec_…', note: '…' },
    errors: ['400 bad_webhook_url — не http(s), с логином в адресе или во внутреннюю сеть'],
    notes: [
      'Заголовки: X-Platform-Event, X-Platform-Event-Id, X-Platform-Signature: t=<unix>,v1=<hex>.',
      'hex = HMAC-SHA256(secret, "<t>.<тело>"); отбрасывайте t старше 5 минут.',
      'Ответ не 2xx — повтор с нарастающей паузой.',
    ],
  },
  {
    id: 'webhook-delete',
    method: 'DELETE',
    path: '/integration/webhook',
    title: 'Отключить вебхук',
    summary: 'События остаются доступны через GET /events.',
    status: '204',
    returns: [],
  },
];

// ------------------------------------------------------------------ ветви по ролям
export const branches: Branch[] = [
  {
    id: 'admin',
    title: 'Администратор',
    subtitle: 'владелец и админы',
    description:
      'Создают проект, приглашают людей и назначают статусы. Действия от их имени передаются полем acting_external_id — правила проверяет платформа.',
    blocks: [
      {
        id: 'projects',
        title: 'Проекты',
        description: 'Создать проект, войти в него админом по коду, получить список.',
        endpoints: [
          {
            id: 'project-create',
            method: 'POST',
            path: '/projects',
            title: 'Создать проект',
            summary: 'Пользователь вашей системы становится владельцем нового проекта.',
            who: 'любой пользователь интеграции',
            body: [
              { name: 'name', type: 'string 1…64', required: true, note: 'название проекта' },
              {
                name: 'owner_external_id',
                type: 'string',
                required: true,
                note: 'id владельца у вас',
              },
              {
                name: 'owner_login',
                type: 'string 3…64',
                required: true,
                note: 'логин владельца на сайте',
              },
              { name: 'owner_display_name', type: 'string', note: 'имя владельца' },
            ],
            bodyExample: {
              name: 'Отдел кадров',
              owner_external_id: 'u-42',
              owner_login: 'hr-owner',
              owner_display_name: 'Ольга',
            },
            status: '201',
            returns: [
              { name: 'project', type: '{id, name, role, created_at}', note: 'созданный проект' },
              { name: 'project_code', type: 'string', note: 'код проекта — показывается один раз' },
              {
                name: 'owner_panel_setup_url',
                type: 'string',
                note: 'одноразовая ссылка: владелец входит на сайт (72 ч)',
              },
            ],
            returnsExample: {
              project: projectView,
              project_code: '1f3a9c0b-Zq…',
              owner_panel_setup_url: 'https://…/setup?token=…',
            },
            errors: ['400 bad_project_name', '400 bad_login', '409 projects_limit'],
            notes: [
              'Покажите код создателю сразу, во всплывающем окне, которое не остаётся в истории.',
            ],
          },
          {
            id: 'project-join',
            method: 'POST',
            path: '/projects/join',
            title: 'Войти админом по коду',
            summary: 'Тот, у кого есть код проекта, становится его админом.',
            who: 'пользователь с кодом проекта',
            body: [
              externalId,
              {
                name: 'project_code',
                type: 'string',
                required: true,
                note: 'код, который дал владелец',
              },
              { name: 'login', type: 'string', note: 'подсказка логина на сайте' },
              { name: 'display_name', type: 'string', note: 'имя' },
            ],
            bodyExample: { external_id: 'u-77', project_code: '1f3a9c0b-Zq…', login: 'anna' },
            returns: [
              { name: 'project', type: '{id, name, role, created_at}', note: 'role = admin' },
              { name: 'member', type: 'Member', note: 'участник' },
              {
                name: 'panel_setup_url',
                type: 'string',
                note: 'ссылка на сайт, если создан доступ',
              },
            ],
            returnsExample: {
              project: { ...projectView, role: 'admin' },
              member: { ...memberView, role: 'admin' },
            },
            errors: [
              '403 bad_project_code — неверный код',
              '403 status_by_owner — владелец уже назначил другой статус',
              '429 too_many_attempts',
            ],
          },
          {
            id: 'project-list',
            method: 'GET',
            path: '/projects',
            title: 'Список проектов',
            summary:
              'Проекты пользователя с его статусом; без external_id — все проекты интеграции.',
            query: [
              { name: 'external_id', type: 'string', note: 'чьи проекты' },
              { name: 'limit', type: 'int 1…200', note: 'по умолчанию 50' },
              { name: 'offset', type: 'int', note: 'сдвиг' },
            ],
            returns: [
              { name: 'projects', type: '{id, name, role, created_at}[]', note: 'проекты' },
              {
                name: 'panel_url',
                type: 'string',
                note: 'адрес сайта — для ссылки из вашего интерфейса',
              },
            ],
            returnsExample: { projects: [projectView], panel_url: 'https://…' },
          },
          {
            id: 'project-get',
            method: 'GET',
            path: '/projects/{id}',
            title: 'Проект',
            summary: 'Название и дата создания.',
            pathParams: [projectId],
            returns: [{ name: 'id, name, created_at', type: 'string', note: '' }],
            returnsExample: { id: '1f3a9c0b', name: 'Отдел кадров', created_at: '…' },
            errors: ['404 project_not_found — нет проекта или он другой интеграции'],
          },
          {
            id: 'project-sections',
            method: 'GET',
            path: '/projects/{id}/sections',
            title: 'Разделы документации',
            summary: 'Разделы проекта — их можно открыть пользователю через allowed_sections.',
            pathParams: [projectId],
            returns: [
              { name: 'sections', type: '{slug, title}[]', note: 'general («Общее») есть всегда' },
            ],
            returnsExample: {
              sections: [
                { slug: 'general', title: 'Общее' },
                { slug: 'hr', title: 'Кадры' },
              ],
            },
          },
        ],
      },
      {
        id: 'members',
        title: 'Участники и статусы',
        description: 'Добавить человека, выдать статус и разделы, удалить.',
        endpoints: [
          {
            id: 'member-put',
            method: 'PUT',
            path: '/projects/{id}/members/{external_id}',
            title: 'Назначить статус',
            summary:
              'Добавляет участника или меняет его статус. Админ управляет только пользователями (user); свой статус не меняет никто.',
            who: 'владелец — admin / support / user; админ — user',
            pathParams: [projectId, externalIdPath],
            body: [
              actingId,
              {
                name: 'role',
                type: "'admin' | 'support' | 'user'",
                required: true,
                note: 'новый статус',
              },
              {
                name: 'login',
                type: 'string',
                note: 'обязателен, когда человек впервые получает admin или support',
              },
              { name: 'display_name', type: 'string', note: 'имя' },
              {
                name: 'allowed_sections',
                type: 'string[] | null',
                note: 'разделы для user / support; null — все',
              },
              { name: 'keep_sections', type: 'boolean', note: 'false — сбросить разделы на «все»' },
            ],
            bodyExample: { acting_external_id: 'u-42', role: 'user', display_name: 'Анна' },
            returns: [
              { name: 'member', type: 'Member', note: 'участник' },
              { name: 'panel_setup_url', type: 'string', note: 'только если создан вход на сайт' },
            ],
            returnsExample: { member: memberView },
            errors: [
              '403 not_a_manager — действует не владелец и не админ',
              '403 owner_only / owner_is_fixed / cannot_change_self',
              '400 login_required, 400 unknown_section',
              '409 members_limit',
            ],
            notes: ['Понижение до user удаляет вход на сайт и закрывает его сессии.'],
          },
          {
            id: 'member-list',
            method: 'GET',
            path: '/projects/{id}/members',
            title: 'Участники',
            summary: 'Список участников проекта, можно по статусу.',
            pathParams: [projectId],
            query: [
              { name: 'role', type: 'string', note: 'owner / admin / support / user' },
              { name: 'limit', type: 'int 1…500', note: 'по умолчанию 100' },
              { name: 'offset', type: 'int', note: 'сдвиг' },
            ],
            returns: [{ name: 'members', type: 'Member[]', note: 'участники' }],
            returnsExample: { members: [memberView] },
          },
          {
            id: 'member-get',
            method: 'GET',
            path: '/projects/{id}/members/{external_id}',
            title: 'Участник',
            summary: 'Статус и разделы одного человека.',
            pathParams: [projectId, externalIdPath],
            returns: memberFields,
            returnsExample: memberView,
            errors: ['404 member_not_found'],
          },
          {
            id: 'member-delete',
            method: 'DELETE',
            path: '/projects/{id}/members/{external_id}',
            title: 'Удалить участника',
            summary: 'Владелец удаляет любого, админ — только пользователей.',
            pathParams: [projectId, externalIdPath],
            query: [{ ...actingId, note: 'кто удаляет' }],
            status: '204',
            returns: [],
            errors: ['403 not_a_manager', '403 owner_is_fixed', '404 member_not_found'],
          },
        ],
      },
      {
        id: 'admin-access',
        title: 'Доступ к сайту',
        description:
          'Владелец, админы и ТП работают на сайте своим аккаунтом; пароль через API не передаётся.',
        endpoints: [
          {
            id: 'password-reset',
            method: 'POST',
            path: '/projects/{id}/members/{external_id}/panel-password-reset',
            title: 'Новая ссылка доступа',
            summary:
              'Одноразовая ссылка …/setup?token=… (72 ч): человек открывает её, входит или регистрируется — проект добавляется к его аккаунту.',
            who: 'себе — сам человек; любому — владелец',
            pathParams: [projectId, externalIdPath],
            body: [actingId],
            bodyExample: { acting_external_id: 'u-42' },
            returns: [{ name: 'panel_setup_url', type: 'string', note: 'ссылка для входа' }],
            returnsExample: { panel_setup_url: 'https://…/setup?token=…' },
            errors: ['403 owner_only', '404 member_not_found'],
          },
        ],
      },
      {
        id: 'admin-events',
        title: 'События от админов',
        description: 'Что приходит в GET /events и на вебхук, когда админы работают на сайте.',
        endpoints: [
          {
            id: 'ev-question-answered',
            method: 'EVENT',
            path: 'question.answered',
            title: 'Админ ответил на вопрос',
            summary:
              'Вопрос, на который не нашлось ответа в документации, получил ответ админа. Перешлите его человеку.',
            who: 'интеграции, в которой задан вопрос',
            returns: [
              { name: 'external_id', type: 'string', note: 'кто спрашивал' },
              { name: 'question, answer', type: 'string', note: 'вопрос и ответ админа' },
              {
                name: 'question_id, request_id',
                type: 'int, string',
                note: 'связь с исходным вопросом',
              },
            ],
            returnsExample: {
              type: 'question.answered',
              data: {
                external_id: 'u-7',
                question: 'Можно ли перенести отпуск?',
                answer: 'Да, заявлением за 2 недели.',
                question_id: 5,
                request_id: 'ef1f…',
              },
            },
          },
          {
            id: 'ev-docs-updated',
            method: 'EVENT',
            path: 'docs.updated',
            title: 'Документация обновилась',
            summary:
              'Админ опубликовал новую версию базы знаний. Разошлите участникам проекта (GET …/members).',
            returns: [
              { name: 'kind', type: 'string', note: 'что произошло' },
              { name: 'summary', type: 'string', note: 'описание для людей' },
              { name: 'generation, counts', type: 'int, object', note: 'номер версии и счётчики' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'support',
    title: 'Поддержка (ТП)',
    subtitle: 'обращения пользователей',
    description:
      'ТП отвечает на обращения на сайте (раздел «Обращения в ТП») или в Jira. Интеграция назначает людей в ТП и доставляет их ответы пользователям.',
    blocks: [
      {
        id: 'support-access',
        title: 'Назначить в ТП',
        description: 'Статус support выдаёт только владелец; человек получает ссылку на сайт.',
        endpoints: [
          {
            id: 'support-put',
            method: 'PUT',
            path: '/projects/{id}/members/{external_id}',
            title: 'Выдать статус поддержки',
            summary:
              'Тот же вызов, что «Назначить статус», с role = support. Обращения проекта ТП видит все; разделы ограничивают только документы, по которым ассистент отвечает самому сотруднику.',
            who: 'только владелец',
            pathParams: [projectId, externalIdPath],
            body: [
              actingId,
              { name: 'role', type: "'support'", required: true, note: 'статус поддержки' },
              {
                name: 'login',
                type: 'string',
                required: true,
                note: 'логин на сайте (при первом назначении)',
              },
              {
                name: 'display_name',
                type: 'string',
                note: 'имя — его видит пользователь в переписке',
              },
              { name: 'allowed_sections', type: 'string[] | null', note: 'разделы; null — все' },
            ],
            bodyExample: {
              acting_external_id: 'u-42',
              role: 'support',
              login: 'anna-support',
              display_name: 'Анна',
              allowed_sections: ['general'],
            },
            returns: [
              { name: 'member', type: 'Member', note: 'role = support' },
              {
                name: 'panel_setup_url',
                type: 'string',
                note: 'ссылка для входа на сайт — передайте человеку',
              },
            ],
            returnsExample: {
              member: { ...memberView, role: 'support', panel_login: 'anna-support' },
              panel_setup_url: 'https://…/setup?token=…',
            },
            errors: ['403 owner_only — назначать ТП может только владелец', '400 login_required'],
          },
          {
            id: 'support-reset',
            method: 'POST',
            path: '/projects/{id}/members/{external_id}/panel-password-reset',
            title: 'Ссылка доступа для ТП',
            summary:
              'Если сотрудник ТП потерял доступ: новая ссылка привяжет проект к аккаунту, который её откроет.',
            who: 'себе — сам сотрудник; любому — владелец',
            pathParams: [projectId, externalIdPath],
            body: [actingId],
            bodyExample: { acting_external_id: 'u-42' },
            returns: [{ name: 'panel_setup_url', type: 'string', note: 'ссылка для входа' }],
          },
        ],
      },
      {
        id: 'support-events',
        title: 'События обращений',
        description: 'Как ответы и решения ТП доходят до интеграции: GET /events или вебхук.',
        endpoints: [
          {
            id: 'ev-esc-created',
            method: 'EVENT',
            path: 'escalation.created',
            title: 'Открыто обращение',
            summary: 'Пользователь попросил человека, или ассистент передал вопрос в ТП.',
            returns: [
              { name: 'key', type: 'string', note: 'ключ обращения' },
              { name: 'external_id', type: 'string', note: 'чьё обращение' },
              { name: 'status, reason', type: 'string', note: 'статус и причина' },
            ],
          },
          {
            id: 'ev-esc-message',
            method: 'EVENT',
            path: 'escalation.message',
            title: 'ТП написала пользователю',
            summary:
              'Покажите сообщение человеку в вашем канале. Внутренние заметки ТП сюда не попадают.',
            returns: [
              { name: 'key, external_id', type: 'string', note: 'обращение и получатель' },
              { name: 'text', type: 'string', note: 'текст ответа' },
              { name: 'author, author_name', type: "'support', string", note: 'кто ответил' },
              { name: 'message_id', type: 'int', note: 'id сообщения' },
            ],
            returnsExample: {
              type: 'escalation.message',
              data: {
                key: 'ESC-12',
                external_id: 'u-7',
                text: 'Отправили заявление на согласование.',
                author: 'support',
                author_name: 'Анна',
                message_id: 31,
              },
            },
          },
          {
            id: 'ev-esc-status',
            method: 'EVENT',
            path: 'escalation.status_changed',
            title: 'Статус обращения изменился',
            summary: 'ТП взяла в работу, ждёт ответа пользователя, решила или закрыла.',
            returns: [
              { name: 'key, external_id', type: 'string', note: 'обращение' },
              {
                name: 'status',
                type: 'string',
                note: 'waiting / in_progress / waiting_customer / resolved / closed',
              },
            ],
          },
        ],
      },
      {
        id: 'support-thread',
        title: 'Переписка с ТП',
        description: 'Вся переписка обращения — так, как её видит пользователь.',
        endpoints: [
          {
            id: 'support-thread-get',
            method: 'GET',
            path: '/projects/{id}/escalations/{key}',
            title: 'Обращение с перепиской',
            summary:
              'Сообщения пользователя и ТП по порядку. Внутренние заметки ТП не показываются.',
            pathParams: [projectId, escKey],
            query: [{ ...externalId, note: 'владелец обращения' }],
            returns: [...escalationFields, messagesField],
            returnsExample: {
              ...escalationView,
              messages: [
                {
                  id: 30,
                  author: 'user',
                  author_name: null,
                  text: 'Как оформить отпуск?',
                  internal: false,
                  created_at: '…',
                },
                {
                  id: 31,
                  author: 'support',
                  author_name: 'Анна',
                  text: 'Отправили заявление.',
                  internal: false,
                  created_at: '…',
                },
              ],
            },
            errors: ['404 escalation_not_found — нет обращения или оно чужое'],
          },
        ],
      },
    ],
  },
  {
    id: 'user',
    title: 'Пользователь',
    subtitle: 'задаёт вопросы в вашем канале',
    description:
      'На сайт не ходит: спрашивает ассистента, оценивает ответы, пишет в поддержку. Пользователь должен состоять в проекте, иначе 403 not_a_member.',
    blocks: [
      {
        id: 'ask',
        title: 'Вопросы ассистенту',
        description:
          'Ответы только по документации проекта: каждое утверждение с цитатой и ссылкой на источник.',
        endpoints: [
          {
            id: 'ask',
            method: 'POST',
            path: '/projects/{id}/ask',
            title: 'Задать вопрос',
            summary:
              'Поиск идёт только по разделам, открытым этому участнику. Память диалога ведётся на платформе по паре проект + external_id.',
            pathParams: [projectId],
            body: [
              externalId,
              {
                name: 'message',
                type: 'string ≤ 4000',
                note: 'вопрос; можно пусто, если есть картинка или файл',
              },
              { name: 'channel', type: 'string', note: 'ваш канал: mail, telegram, web…' },
              { name: 'stream', type: 'boolean', note: 'true — ответ потоком SSE' },
              { name: 'images', type: '{mime, data_base64}[]', note: 'PNG, JPEG, WebP, GIF' },
              {
                name: 'attachments',
                type: '{name, data_base64}[] ≤ 3',
                note: 'PDF с текстом, DOCX, TXT, MD, CSV; до 5 МБ каждый',
              },
            ],
            bodyExample: {
              external_id: 'u-7',
              message: 'Как оформить отпуск?',
              channel: 'telegram',
            },
            returns: [
              { name: 'request_id', type: 'string', note: 'id ответа — для оценки' },
              {
                name: 'action',
                type: "'answer' | 'clarify' | 'offer_operator' | 'escalate'",
                note: 'что произошло',
              },
              {
                name: 'text, formatted_text',
                type: 'string',
                note: 'ответ; formatted — с блоком «Источники»',
              },
              {
                name: 'sources',
                type: '{citation_label, document_title, section_path, excerpt, url}[]',
                note: 'цитаты; url открывается без ключа',
              },
              { name: 'images', type: '{id, url}[]', note: 'картинки из документации' },
              { name: 'confidence, confidence_level', type: 'number, string', note: 'уверенность' },
              {
                name: 'question_id',
                type: 'int',
                note: 'при offer_operator — вопрос ушёл админам',
              },
              {
                name: 'escalation',
                type: '{key, status}',
                note: 'при escalate — открыто обращение',
              },
            ],
            returnsExample: {
              request_id: 'ef1fd71c6c414894',
              action: 'answer',
              text: 'Заявление оформляется в кадровом портале [1].',
              sources: [
                {
                  citation_label: '[1]',
                  document_title: 'Регламент отпусков',
                  excerpt: 'Заявление на отпуск оформляется в кадровом портале',
                  url: 'https://…/v1/public/rag/documents/…?sig=…',
                },
              ],
              confidence: 0.82,
              confidence_level: 'high',
              cache_hit: false,
              latency_ms: 5400,
            },
            errors: [
              '403 not_a_member',
              '400 message_too_long / too_many_images / bad_attachment',
              ...svcErrors,
            ],
            notes: [
              'stream: true — события SSE: status, delta (проверенные абзацы), reset, один final (тот же объект), error.',
            ],
          },
          {
            id: 'transcribe',
            method: 'POST',
            path: '/projects/{id}/transcribe',
            title: 'Голос → текст',
            summary: 'Распознать голосовое сообщение; текст затем передайте в /ask.',
            pathParams: [projectId],
            body: [
              externalId,
              { name: 'mime', type: 'string', required: true, note: 'например audio/wav' },
              { name: 'data_base64', type: 'string ≤ 20 МБ', required: true, note: 'запись' },
            ],
            bodyExample: { external_id: 'u-7', mime: 'audio/wav', data_base64: '…' },
            returns: [{ name: 'text', type: 'string', note: 'распознанный текст' }],
            returnsExample: { text: 'Как оформить отпуск?' },
            errors: ['400 bad_audio', '400 no_speech', ...svcErrors],
          },
          {
            id: 'reset-dialog',
            method: 'POST',
            path: '/projects/{id}/members/{external_id}/reset-dialog',
            title: 'Начать диалог заново',
            summary: 'Ассистент забывает контекст прошлых вопросов этого человека.',
            pathParams: [projectId, externalIdPath],
            status: '204',
            returns: [],
            errors: ['403 not_a_member', ...svcErrors],
          },
        ],
      },
      {
        id: 'feedback',
        title: 'Оценки и подсказки',
        description: 'Лайк или дизлайк ответа, частые вопросы для меню, картинки из ответов.',
        endpoints: [
          {
            id: 'feedback',
            method: 'POST',
            path: '/projects/{id}/feedback',
            title: 'Оценить ответ',
            summary: 'Оценка −1 отправляет вопрос админам — они дополнят документацию.',
            pathParams: [projectId],
            body: [
              externalId,
              { name: 'request_id', type: 'string', required: true, note: 'из ответа /ask' },
              { name: 'value', type: '1 | -1', required: true, note: 'нравится / нет' },
              { name: 'comment', type: 'string ≤ 2000', note: 'комментарий' },
            ],
            bodyExample: {
              external_id: 'u-7',
              request_id: 'ef1fd71c6c414894',
              value: -1,
              comment: 'Устарело',
            },
            returns: [
              { name: 'ok', type: 'true', note: '' },
              { name: 'question_id', type: 'int', note: 'при −1 — вопрос ушёл админам' },
            ],
            returnsExample: { ok: true, question_id: 8 },
            errors: ['404 answer_not_found'],
          },
          {
            id: 'faq-popular',
            method: 'GET',
            path: '/projects/{id}/faq/popular',
            title: 'Частые вопросы',
            summary: 'Для меню или приветствия: что чаще всего спрашивают в проекте.',
            pathParams: [projectId],
            query: [{ name: 'limit', type: 'int 1…20', note: 'по умолчанию 5' }],
            returns: [{ name: 'questions', type: 'string[]', note: 'формулировки вопросов' }],
            returnsExample: { questions: ['Как оформить отпуск?', 'Где взять справку 2-НДФЛ?'] },
          },
          {
            id: 'image',
            method: 'GET',
            path: '/projects/{id}/images/{image_id}',
            title: 'Картинка из ответа',
            summary: 'Файл картинки из документации (id и url приходят в ответе /ask).',
            pathParams: [
              projectId,
              { name: 'image_id', type: 'string', required: true, note: 'id картинки' },
            ],
            query: [{ name: 'crop', type: 'boolean', note: 'true — фрагмент в рамке' }],
            returns: [{ name: '(тело)', type: 'image/*', note: 'сам файл' }],
            errors: ['404 image_not_found', ...svcErrors],
          },
        ],
      },
      {
        id: 'escalations',
        title: 'Обращения в ТП',
        description: 'Живой человек: открыть обращение, переписываться, оценить решение.',
        endpoints: [
          {
            id: 'esc-create',
            method: 'POST',
            path: '/projects/{id}/escalations',
            title: 'Связаться с поддержкой',
            summary: 'Открывает обращение; у человека одно открытое — повторный вызов вернёт его.',
            pathParams: [projectId],
            body: [
              externalId,
              {
                name: 'message',
                type: 'string ≤ 4000',
                note: 'текст; по умолчанию — последний вопрос',
              },
              {
                name: 'request_id',
                type: 'string',
                note: 'ответ, после которого человек обратился',
              },
            ],
            bodyExample: {
              external_id: 'u-7',
              message: 'Не могу оформить отпуск, портал выдаёт ошибку',
            },
            status: '201',
            returns: [...escalationFields, messagesField],
            returnsExample: { ...escalationView, messages: [] },
            errors: ['400 empty_message', '403 not_a_member'],
            notes: [
              'Если у проекта настроена Jira, обращение становится задачей, переписка — комментариями.',
            ],
          },
          {
            id: 'esc-list',
            method: 'GET',
            path: '/projects/{id}/escalations',
            title: 'Мои обращения',
            summary: 'Последние 50 обращений человека.',
            pathParams: [projectId],
            query: [
              { ...externalId, note: 'чьи обращения' },
              { name: 'status', type: "'open' | 'all'", note: 'по умолчанию all' },
            ],
            returns: [{ name: 'escalations', type: 'Escalation[]', note: 'без переписки' }],
            returnsExample: { escalations: [escalationView] },
          },
          {
            id: 'esc-message',
            method: 'POST',
            path: '/projects/{id}/escalations/{key}/messages',
            title: 'Написать в обращение',
            summary: 'Сообщение пользователя в переписку с ТП.',
            pathParams: [projectId, escKey],
            body: [
              externalId,
              { name: 'text', type: 'string 1…8000', required: true, note: 'текст' },
            ],
            bodyExample: { external_id: 'u-7', text: 'Вот скриншот ошибки' },
            status: '201',
            returns: [{ name: 'id, created_at', type: 'int, ISO-дата', note: 'сообщение' }],
            returnsExample: { id: 32, created_at: '…' },
            errors: ['409 escalation_closed — откройте новое', '404 escalation_not_found'],
          },
          {
            id: 'esc-rating',
            method: 'POST',
            path: '/projects/{id}/escalations/{key}/rating',
            title: 'Оценить решение',
            summary: 'Оценка работы ТП после закрытия обращения.',
            pathParams: [projectId, escKey],
            body: [externalId, { name: 'value', type: '1 | -1', required: true, note: 'оценка' }],
            bodyExample: { external_id: 'u-7', value: 1 },
            returns: [{ name: 'ok', type: 'true', note: '' }],
            returnsExample: { ok: true },
            errors: ['409 escalation_open — оценить можно после закрытия'],
          },
        ],
      },
    ],
  },
];

export const methodLabel: Record<Method, string> = {
  GET: 'GET',
  POST: 'POST',
  PUT: 'PUT',
  DELETE: 'DELETE',
  EVENT: 'СОБЫТИЕ',
};

/** Ручка подходит под поиск: путь, название, описание или поле. */
export const matches = (e: Endpoint, query: string): boolean => {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const fields = [...(e.pathParams ?? []), ...(e.query ?? []), ...(e.body ?? []), ...e.returns];
  return [e.method, e.path, e.title, e.summary, ...fields.map((f) => f.name)].some((s) =>
    s.toLowerCase().includes(q),
  );
};
