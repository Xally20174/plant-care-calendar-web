/**
 * Ошибка обращения к серверу.
 *
 * status === 0 означает, что запрос вообще не дошёл до сервера
 * (сервер не запущен, неверный адрес, нет сети).
 */
export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }

  get isNetworkError(): boolean {
    return this.status === 0
  }
}

/** Текст ошибки для показа пользователю (подходит для ApiError, Error и unknown). */
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return 'Неизвестная ошибка'
}
