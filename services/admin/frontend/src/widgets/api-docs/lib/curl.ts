import { type Endpoint } from '../model/catalog';

const sampleValue: Record<string, string> = {
  external_id: 'u-7',
  acting_external_id: 'u-42',
  key: 'ESC-12',
  image_id: 'doc/img001.png',
};

/** Путь с подставленным id проекта и примерами остальных параметров. */
export const resolvePath = (e: Endpoint, projectId: string | undefined): string => {
  const path = e.path.replace('{id}', projectId ?? '{id}');
  return path.replace(/\{(\w+)\}/g, (whole, name: string) => sampleValue[name] ?? whole);
};

/** Готовый пример вызова: подставьте свой ключ вместо $KEY. */
export const buildCurl = (e: Endpoint, baseUrl: string, projectId: string | undefined): string => {
  const required = (e.query ?? []).filter((q) => q.required);
  const qs = required.map((q) => `${q.name}=${sampleValue[q.name] ?? '…'}`).join('&');
  const url = `${baseUrl}${resolvePath(e, projectId)}${qs ? `?${qs}` : ''}`;
  const lines = [`curl -X ${e.method} "${url}"`, '  -H "X-Api-Key: $KEY"'];
  if (e.bodyExample !== undefined) {
    lines.push('  -H "Content-Type: application/json"');
    lines.push(`  -d '${JSON.stringify(e.bodyExample)}'`);
  }
  return lines.join(' \\\n');
};
