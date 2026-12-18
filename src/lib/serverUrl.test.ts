import { afterEach, describe, expect, it } from 'vitest'
import {
  clearServerUrl,
  DEFAULT_SERVER_URL,
  loadServerUrl,
  normalizeServerUrl,
  saveServerUrl,
  SERVER_URL_STORAGE_KEY,
} from './serverUrl'

describe('normalizeServerUrl', () => {
  it.each([
    ['localhost:8000', 'http://localhost:8000'],
    ['  localhost:8000  ', 'http://localhost:8000'],
    ['http://localhost:8000', 'http://localhost:8000'],
    ['http://localhost:8000/', 'http://localhost:8000'],
    ['http://localhost:8000///', 'http://localhost:8000'],
    ['https://example.com/api/', 'https://example.com/api'],
    ['https://example.com/api/v1//', 'https://example.com/api/v1'],
    ['http://localhost:8000/plant-care', 'http://localhost:8000/plant-care'],
    ['HTTP://LocalHost:8000', 'http://localhost:8000'],
    ['192.168.1.10:8000', 'http://192.168.1.10:8000'],
  ])('нормализует %j → %j', (raw, expected) => {
    expect(normalizeServerUrl(raw)).toBe(expected)
  })

  it('сохраняет регистр пути', () => {
    expect(normalizeServerUrl('https://example.com/PlantCare/')).toBe(
      'https://example.com/PlantCare',
    )
  })

  it('отклоняет пустой адрес', () => {
    expect(() => normalizeServerUrl('')).toThrow(
      'Введите адрес сервера, например http://localhost:8000',
    )
    expect(() => normalizeServerUrl('   ')).toThrow('Введите адрес сервера')
  })

  it('отклоняет неподдерживаемую схему', () => {
    expect(() => normalizeServerUrl('ftp://example.com')).toThrow(
      'Адрес сервера должен начинаться с http:// или https://',
    )
    expect(() => normalizeServerUrl('ws://localhost:8000')).toThrow(
      'должен начинаться с http:// или https://',
    )
  })

  it('отклоняет некорректный адрес', () => {
    expect(() => normalizeServerUrl('http://')).toThrow('Некорректный адрес сервера')
    expect(() => normalizeServerUrl('http://bad host:8000')).toThrow('Некорректный адрес сервера')
  })
})

describe('хранение адреса сервера в localStorage', () => {
  afterEach(() => {
    localStorage.clear()
  })

  it('адрес по умолчанию указывает на локальный сервер', () => {
    expect(DEFAULT_SERVER_URL).toBe('http://localhost:8000')
  })

  it('возвращает null, если адрес не сохранён', () => {
    expect(loadServerUrl()).toBeNull()
  })

  it('сохраняет, читает и удаляет адрес', () => {
    saveServerUrl('http://localhost:8000')
    expect(localStorage.getItem(SERVER_URL_STORAGE_KEY)).toBe('http://localhost:8000')
    expect(loadServerUrl()).toBe('http://localhost:8000')

    clearServerUrl()
    expect(loadServerUrl()).toBeNull()
  })

  it('обрезает пробелы и пустое значение считает отсутствием адреса', () => {
    localStorage.setItem(SERVER_URL_STORAGE_KEY, '  http://example.com  ')
    expect(loadServerUrl()).toBe('http://example.com')

    localStorage.setItem(SERVER_URL_STORAGE_KEY, '   ')
    expect(loadServerUrl()).toBeNull()
  })

  it('не падает, если хранилище недоступно', () => {
    const denied = (): never => {
      throw new Error('SecurityError')
    }
    const broken: Storage = {
      length: 0,
      clear: denied,
      getItem: denied,
      key: denied,
      removeItem: denied,
      setItem: denied,
    }

    expect(loadServerUrl(broken)).toBeNull()
    expect(() => saveServerUrl('http://localhost:8000', broken)).not.toThrow()
    expect(() => clearServerUrl(broken)).not.toThrow()
  })
})
