# Календарь ухода за растениями — веб-интерфейс

Frontend для серверного приложения «Календарь ухода за растениями»
(лабораторная работа №6, сервер: <https://github.com/Xally20174/plant-care-calendar>).

Приложение запрашивает у пользователя адрес сервера, сохраняет его в
`localStorage` и позволяет вести коллекцию растений, смотреть календарь задач
ухода (полив, подкормка, разовые задачи) и отмечать задачи выполненными.

## Стек

| Назначение     | Инструмент                       |
| -------------- | -------------------------------- |
| UI             | React 19 + TypeScript            |
| Сборка         | Vite 8                           |
| Тесты          | Vitest + Testing Library + jsdom |
| Линтер         | oxlint                           |
| Форматирование | Prettier                         |
| CI/CD          | GitHub Actions, GitHub Pages     |

## Команды

```bash
npm install        # установить зависимости
npm run dev        # dev-сервер: http://localhost:5173
npm run build      # типизация + production-сборка в dist/
npm run preview    # локальный просмотр собранного приложения
npm run test       # автотесты (Vitest)
npm run lint       # проверка кода (oxlint)
npm run format:check  # проверка оформления (Prettier)
npm run typecheck  # проверка типов (tsc)
npm run check      # все проверки сразу: lint + format + typecheck + test
```

## Сервер

Образ сервера опубликован в GitHub Container Registry:

```bash
docker run --rm -p 8000:8000 ghcr.io/xally20174/plant-care-calendar:latest
```

После запуска сервер доступен по адресу `http://localhost:8000`
(проверка: `curl http://localhost:8000/health`), адрес нужно указать в
приложении на первом экране.
