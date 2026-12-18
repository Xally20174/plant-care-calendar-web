# Календарь ухода за растениями — веб-интерфейс

[![Tests](https://github.com/Xally20174/plant-care-calendar-web/actions/workflows/tests.yml/badge.svg)](https://github.com/Xally20174/plant-care-calendar-web/actions/workflows/tests.yml)
[![Code quality](https://github.com/Xally20174/plant-care-calendar-web/actions/workflows/quality.yml/badge.svg)](https://github.com/Xally20174/plant-care-calendar-web/actions/workflows/quality.yml)
[![Deploy to GitHub Pages](https://github.com/Xally20174/plant-care-calendar-web/actions/workflows/pages.yml/badge.svg)](https://github.com/Xally20174/plant-care-calendar-web/actions/workflows/pages.yml)

**Демо (GitHub Pages):** <https://xally20174.github.io/plant-care-calendar-web/>

Веб-интерфейс (frontend) для серверного приложения «Календарь ухода за
растениями» из лабораторной работы №6 — сервер:
<https://github.com/Xally20174/plant-care-calendar>.

Приложение запрашивает у пользователя адрес сервера, сохраняет его в
`localStorage` и позволяет вести коллекцию растений, смотреть календарь задач
ухода (полив, подкормка, разовые задачи) и отмечать задачи выполненными.

## Возможности

- **Подключение к серверу.** При первом запуске приложение спрашивает адрес
  сервера (например, `localhost:8000` или `http://localhost:8000`), проверяет
  его запросом `GET /health` и сохраняет в `localStorage`. Адрес можно сменить
  кнопкой «Сменить сервер».
- **Календарь ухода.** Задачи на выбранный период (по умолчанию 7 дней от
  сегодня), фильтр по растению, группировка по датам, просроченные задачи,
  отметка «Выполнено» (сервер сам создаёт следующую задачу по интервалу) и
  удаление разовых задач с подтверждением.
- **Растения.** Добавление, редактирование и удаление (с подтверждением)
  растений: имя, вид, расположение, интервалы полива и подкормки, даты
  последних процедур, заметки.
- **Разовые задачи.** Добавление задачи с названием, датой и привязкой к
  растению или без неё.
- **Ошибки и загрузка.** Понятные сообщения об ошибках сервера и сети, кнопка
  «Повторить», защита от устаревших ответов при быстром переключении фильтров
  и периода.

## Скриншоты

| Подключение к серверу                | Календарь ухода                     | Растения                   |
| ------------------------------------ | ----------------------------------- | -------------------------- |
| ![Экран подключения][connect-screen] | ![Календарь ухода][calendar-screen] | ![Растения][plants-screen] |

[connect-screen]: screenshots/06_connect.png
[calendar-screen]: screenshots/06_calendar.png
[plants-screen]: screenshots/06_plants.png

## Стек

| Назначение     | Инструмент                         |
| -------------- | ---------------------------------- |
| UI             | React 19 + TypeScript 7            |
| Сборка         | Vite 8                             |
| Тесты          | Vitest 5 + Testing Library + jsdom |
| Линтер         | oxlint                             |
| Форматирование | Prettier 3                         |
| CI/CD          | GitHub Actions, GitHub Pages       |

## Быстрый старт

Требуется Node.js 22 или новее (проверено на Node.js 26).

```bash
npm install           # установить зависимости
npm run dev           # dev-сервер: http://localhost:5173
npm run build         # типизация + production-сборка в dist/
npm run preview       # локальный просмотр собранного приложения
npm run test          # автотесты (Vitest)
npm run test:watch    # автотесты в watch-режиме
npm run lint          # проверка кода (oxlint)
npm run format        # отформатировать код (Prettier)
npm run format:check  # проверить оформление (Prettier)
npm run typecheck     # проверить типы (tsc -b)
npm run check         # все проверки сразу: lint + format + typecheck + test
```

## Запуск сервера

Для работы интерфейсу нужен запущенный сервер из ЛР6. Готовый образ
опубликован в GitHub Container Registry:

```bash
docker run --rm -p 8000:8000 ghcr.io/xally20174/plant-care-calendar:latest
```

После запуска сервер доступен по адресу `http://localhost:8000` (проверка:
`curl http://localhost:8000/health`). На экране подключения укажите
`http://localhost:8000` и нажмите «Подключиться». Сервер разрешает
кросс-доменные запросы (CORS), поэтому интерфейс работает как с локального
dev-сервера, так и с GitHub Pages.

## Тесты

```bash
npm run test
```

117 тестов в 7 файлах:

- `src/lib/serverUrl.test.ts` — нормализация адреса сервера, хранение в
  `localStorage`;
- `src/lib/dates.test.ts` — работа с датами, русские форматы, склонение
  числительных;
- `src/lib/calendar.test.ts` — группировка задач по датам, поиск растения,
  разбор интервала;
- `src/api/client.test.ts` — API-клиент `CareApiClient` (все 13 методов,
  ошибки, `204`, сетевые сбои, разбор `detail`);
- `src/components/ServerConnect.test.tsx` — экран подключения и его проверки;
- `src/components/PlantForm.test.tsx` — форма растения;
- `src/App.test.tsx` — сквозные сценарии приложения на фейковом сервере в
  памяти (`src/test/fakeServer.ts`), повторяющем контракт сервера из ЛР6.

## CI/CD

- `.github/workflows/tests.yml` — запускает `npm run test` при `push` в `main`,
  при открытии/обновлении Pull Request и вручную;
- `.github/workflows/quality.yml` — три независимые проверки: `lint` (oxlint),
  `format` (Prettier) и `typecheck` (TypeScript);
- `.github/workflows/pages.yml` — собирает проект и публикует `dist/` на
  GitHub Pages при `push` в `main` (и вручную через `workflow_dispatch`);
  в настройках репозитория `Settings → Pages → Source` выбрано
  `GitHub Actions`.

Таким образом, при создании Pull Request выполняются четыре проверки: тесты,
линтер, форматирование и типы.

## Структура проекта

```text
.github/workflows/     workflow GitHub Actions (tests, quality, pages)
src/
  api/                 типы API, ошибки и HTTP-клиент CareApiClient
  components/          экраны и формы (подключение, календарь, растения)
  lib/                 утилиты: даты, календарь, адрес сервера
  test/                настройка тестов, фабрики данных, фейковый сервер
  App.tsx              выбор экрана «подключение» / «рабочая область»
  index.css            стили приложения
screenshots/           скриншоты интерфейса
vite.config.ts         конфигурация Vite и Vitest
```
