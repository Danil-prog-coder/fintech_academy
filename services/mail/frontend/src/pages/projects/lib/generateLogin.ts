const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

const randomSuffix = (length: number) => {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
};

/**
 * Логин для сайта администратора: 3–64 символа, `[a-z0-9._@-]`.
 * Основа — имя из email (до «@»), чтобы логин был узнаваемым, плюс случайный хвост,
 * чтобы не совпасть с уже занятым.
 */
export const generateLogin = (email?: string) => {
  const base = (email ?? '')
    .replace(/@.*$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 24);
  return `${base.length >= 3 ? base : 'admin'}-${randomSuffix(4)}`;
};
