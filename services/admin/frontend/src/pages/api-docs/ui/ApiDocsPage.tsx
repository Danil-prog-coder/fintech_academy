import { ApiDocs } from '@/widgets/api-docs';
import { PanelLayout } from '@/widgets/panel-layout';

/** «Документация» — открытый API платформы для интеграций (не путать с документами проекта). */
export const ApiDocsPage = () => (
  <PanelLayout title="Документация">
    <ApiDocs />
  </PanelLayout>
);
