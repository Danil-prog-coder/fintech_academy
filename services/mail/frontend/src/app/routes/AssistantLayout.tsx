import { Outlet, useMatch } from 'react-router';

import { AssistantBuddy } from '@/features/ask-assistant';
import { routePaths } from '@/shared/config';

/** Страницы почты с помощником-конвертом; на странице чата он не нужен — там весь чат. */
export const AssistantLayout = () => {
  const onChat = useMatch(routePaths.chat);
  return (
    <>
      <Outlet />
      {onChat ? null : <AssistantBuddy />}
    </>
  );
};
