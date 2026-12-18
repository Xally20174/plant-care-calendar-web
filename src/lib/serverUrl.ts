/**
 * Хранение адреса сервера в localStorage и его нормализация.
 *
 * Пользователь может ввести адрес по-разному: «localhost:8000»,
 * «http://localhost:8000/», «  https://example.com/api/ ». Всё это
 * приводится к каноническому виду «схема://хост[:порт][путь]» без
 * завершающего слэша, чтобы к нему можно было безопасно приклеивать пути API.
 */

export const SERVER_URL_STORAGE_KEY = 'plant-care.server-url'

export const DEFAULT_SERVER_URL = 'http://localhost:8000'

const HAS_SCHEME = /^[a-z][a-z\d+.-]*:\/\//i

/**
 * Привести введённый адрес сервера к каноническому виду.
 * Бросает Error с понятным пользователю текстом, если адрес некорректен.
 */
export function normalizeServerUrl(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) {
    throw new Error('Введите адрес сервера, например http://localhost:8000')
  }

  const withScheme = HAS_SCHEME.test(trimmed) ? trimmed : `http://${trimmed}`

  let url: URL
  try {
    url = new URL(withScheme)
  } catch {
    throw new Error('Некорректный адрес сервера. Пример: http://localhost:8000')
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Адрес сервера должен начинаться с http:// или https://')
  }
  if (!url.hostname) {
    throw new Error('В адресе сервера не указан хост. Пример: http://localhost:8000')
  }

  const path = url.pathname.replace(/\/+$/, '')
  return `${url.origin}${path}`
}

/** Прочитать сохранённый адрес сервера; null — если его нет или он пуст. */
export function loadServerUrl(storage: Storage = window.localStorage): string | null {
  try {
    const value = storage.getItem(SERVER_URL_STORAGE_KEY)?.trim()
    return value ? value : null
  } catch {
    return null
  }
}

/** Сохранить адрес сервера в localStorage. */
export function saveServerUrl(url: string, storage: Storage = window.localStorage): void {
  try {
    storage.setItem(SERVER_URL_STORAGE_KEY, url)
  } catch {
    // Хранилище недоступно (например, приватный режим) — приложение продолжит
    // работать в рамках текущей сессии, просто не запомнит адрес.
  }
}

/** Забыть сохранённый адрес сервера. */
export function clearServerUrl(storage: Storage = window.localStorage): void {
  try {
    storage.removeItem(SERVER_URL_STORAGE_KEY)
  } catch {
    // см. saveServerUrl
  }
}
