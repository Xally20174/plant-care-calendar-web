import { useState } from 'react'
import { getErrorMessage } from '../api/errors'
import type { Calendar, CalendarEntry, CustomTaskPayload, Plant } from '../api/types'
import { groupByDueDate, plantNameFor } from '../lib/calendar'
import { formatDateRu, formatShortDateRu, taskKindLabel, weekdayShortRu } from '../lib/dates'
import CustomTaskForm from './CustomTaskForm'

interface CalendarPanelProps {
  calendar: Calendar | null
  loading: boolean
  error: string | null
  plants: Plant[]
  start: string
  end: string
  filterPlantId: number | ''
  onStartChange: (value: string) => void
  onEndChange: (value: string) => void
  onFilterChange: (value: number | '') => void
  onRefresh: () => void | Promise<void>
  onCompleteTask: (taskId: number) => Promise<void>
  onDeleteCustomTask: (taskId: number) => Promise<void>
  onCreateCustomTask: (payload: CustomTaskPayload) => Promise<void>
}

function CalendarPanel({
  calendar,
  loading,
  error,
  plants,
  start,
  end,
  filterPlantId,
  onStartChange,
  onEndChange,
  onFilterChange,
  onRefresh,
  onCompleteTask,
  onDeleteCustomTask,
  onCreateCustomTask,
}: CalendarPanelProps) {
  const [showCustomForm, setShowCustomForm] = useState(false)
  const [busyTaskId, setBusyTaskId] = useState<number | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  async function runTaskAction(taskId: number, action: () => Promise<void>) {
    setActionError(null)
    setBusyTaskId(taskId)
    try {
      await action()
      setConfirmDeleteId(null)
    } catch (err) {
      setActionError(getErrorMessage(err))
    } finally {
      setBusyTaskId(null)
    }
  }

  const groups = groupByDueDate(calendar?.items ?? [])

  function renderTask(entry: CalendarEntry) {
    const plantName = plantNameFor(plants, entry.plant_id)
    const busy = busyTaskId === entry.id
    return (
      <li
        key={entry.id}
        className={`task-item${entry.overdue ? ' task-overdue' : ''}${
          entry.status === 'done' ? ' task-done' : ''
        }`}
      >
        <div className="task-main">
          <span className={`badge badge-${entry.kind}`}>{taskKindLabel(entry.kind)}</span>
          <span className="task-title">{entry.title}</span>
          <span className="task-plant muted">{plantName ?? 'Без растения'}</span>
        </div>
        <div className="task-actions">
          {entry.overdue && <span className="badge badge-overdue">Просрочено</span>}
          {entry.status === 'done' ? (
            <span className="badge badge-done">
              Выполнено
              {entry.completed_on ? ` ${formatShortDateRu(entry.completed_on)}` : ''}
            </span>
          ) : (
            <button
              type="button"
              className="btn btn-small btn-primary"
              disabled={busy}
              onClick={() => void runTaskAction(entry.id, () => onCompleteTask(entry.id))}
            >
              {busy ? 'Сохранение…' : 'Выполнено'}
            </button>
          )}
          {entry.kind === 'custom' &&
            (confirmDeleteId === entry.id ? (
              <>
                <span className="confirm-text">Удалить задачу?</span>
                <button
                  type="button"
                  className="btn btn-small btn-danger"
                  disabled={busy}
                  onClick={() => void runTaskAction(entry.id, () => onDeleteCustomTask(entry.id))}
                >
                  {busy ? 'Удаление…' : 'Да, удалить'}
                </button>
                <button
                  type="button"
                  className="btn btn-small"
                  disabled={busy}
                  onClick={() => setConfirmDeleteId(null)}
                >
                  Отмена
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-small btn-danger-outline"
                disabled={busy}
                onClick={() => {
                  setActionError(null)
                  setConfirmDeleteId(entry.id)
                }}
              >
                Удалить
              </button>
            ))}
        </div>
      </li>
    )
  }

  return (
    <section className="panel" aria-labelledby="calendar-title">
      <div className="panel-head">
        <h2 id="calendar-title">Календарь ухода</h2>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setActionError(null)
            setShowCustomForm((value) => !value)
          }}
        >
          {showCustomForm ? 'Скрыть форму' : 'Добавить разовую задачу'}
        </button>
      </div>

      {showCustomForm && (
        <div className="card">
          <CustomTaskForm
            plants={plants}
            onSubmit={onCreateCustomTask}
            onDone={() => setShowCustomForm(false)}
            onCancel={() => setShowCustomForm(false)}
          />
        </div>
      )}

      <div className="toolbar" role="search" aria-label="Параметры календаря">
        <div className="field field-inline">
          <label htmlFor="calendar-start">С</label>
          <input
            id="calendar-start"
            type="date"
            value={start}
            onChange={(event) => onStartChange(event.target.value)}
          />
        </div>
        <div className="field field-inline">
          <label htmlFor="calendar-end">По</label>
          <input
            id="calendar-end"
            type="date"
            value={end}
            onChange={(event) => onEndChange(event.target.value)}
          />
        </div>
        <div className="field field-inline">
          <label htmlFor="calendar-plant">Фильтр по растению</label>
          <select
            id="calendar-plant"
            value={filterPlantId === '' ? '' : String(filterPlantId)}
            onChange={(event) =>
              onFilterChange(event.target.value === '' ? '' : Number(event.target.value))
            }
          >
            <option value="">Все растения</option>
            {plants.map((plant) => (
              <option key={plant.id} value={plant.id}>
                {plant.name}
              </option>
            ))}
          </select>
        </div>
        <button type="button" className="btn" onClick={() => void onRefresh()} disabled={loading}>
          {loading ? 'Загрузка…' : 'Обновить'}
        </button>
      </div>

      {calendar && !error && (
        <p className="muted period-note">
          Период: {formatDateRu(calendar.from_date)} — {formatDateRu(calendar.to_date)}.
          Просроченные задачи показываются всегда.
        </p>
      )}

      {actionError && (
        <p className="error-banner" role="alert">
          {actionError}
        </p>
      )}

      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-small" onClick={() => void onRefresh()}>
            Повторить
          </button>
        </div>
      )}

      {loading && !calendar && <p className="muted">Загрузка календаря…</p>}

      {!loading && !error && calendar && calendar.items.length === 0 && (
        <p className="empty">
          На выбранный период задач нет. Добавьте растение или разовую задачу.
        </p>
      )}

      {!error && calendar && calendar.items.length > 0 && (
        <div className="day-groups">
          {groups.map((group) => (
            <div className="day-group" key={group.date}>
              <h3 className="day-title">
                {formatDateRu(group.date)}
                <span className="muted"> · {weekdayShortRu(group.date)}</span>
              </h3>
              <ul className="task-list">{group.items.map(renderTask)}</ul>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export default CalendarPanel
