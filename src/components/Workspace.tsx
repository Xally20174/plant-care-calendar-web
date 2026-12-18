import { useCallback, useEffect, useRef, useState } from 'react'
import type { CareApiClient } from '../api/client'
import { getErrorMessage } from '../api/errors'
import type {
  Calendar,
  CustomTaskPayload,
  Plant,
  PlantCreatePayload,
  PlantUpdatePayload,
} from '../api/types'
import { addDaysIso, DEFAULT_CALENDAR_DAYS, todayIso } from '../lib/dates'
import CalendarPanel from './CalendarPanel'
import PlantsPanel from './PlantsPanel'

type Tab = 'calendar' | 'plants'

interface WorkspaceProps {
  client: CareApiClient
  serverUrl: string
  onChangeServer: () => void
}

function Workspace({ client, serverUrl, onChangeServer }: WorkspaceProps) {
  const [tab, setTab] = useState<Tab>('calendar')

  const [plants, setPlants] = useState<Plant[]>([])
  const [plantsLoading, setPlantsLoading] = useState(true)
  const [plantsError, setPlantsError] = useState<string | null>(null)

  const [start, setStart] = useState(() => todayIso())
  const [end, setEnd] = useState(() => addDaysIso(todayIso(), DEFAULT_CALENDAR_DAYS - 1))
  const [filterPlantId, setFilterPlantId] = useState<number | ''>('')

  const [calendar, setCalendar] = useState<Calendar | null>(null)
  const [calendarLoading, setCalendarLoading] = useState(true)
  const [calendarError, setCalendarError] = useState<string | null>(null)

  // Номера последних запросов: ответ устаревшего запроса не должен
  // перезаписывать более свежие данные (например, при быстрой смене периода).
  const plantsRequestId = useRef(0)
  const calendarRequestId = useRef(0)

  const loadPlants = useCallback(async () => {
    const requestId = ++plantsRequestId.current
    setPlantsLoading(true)
    setPlantsError(null)
    try {
      const data = await client.listPlants()
      if (requestId === plantsRequestId.current) setPlants(data)
    } catch (err) {
      if (requestId === plantsRequestId.current) setPlantsError(getErrorMessage(err))
    } finally {
      if (requestId === plantsRequestId.current) setPlantsLoading(false)
    }
  }, [client])

  const loadCalendar = useCallback(async () => {
    if (!start || !end) return
    const requestId = ++calendarRequestId.current
    setCalendarError(null)
    setCalendarLoading(true)
    try {
      const data = await client.getCalendar({
        start,
        end,
        plantId: filterPlantId === '' ? undefined : filterPlantId,
      })
      if (requestId === calendarRequestId.current) setCalendar(data)
    } catch (err) {
      if (requestId === calendarRequestId.current) setCalendarError(getErrorMessage(err))
    } finally {
      if (requestId === calendarRequestId.current) setCalendarLoading(false)
    }
  }, [client, start, end, filterPlantId])

  // Начальная загрузка растений. Состояние обновляется только после ответа
  // сервера, чтобы не вызывать лишних перерисовок синхронно внутри эффекта.
  useEffect(() => {
    const requestId = ++plantsRequestId.current
    let cancelled = false
    client
      .listPlants()
      .then((data) => {
        if (cancelled || requestId !== plantsRequestId.current) return
        setPlants(data)
        setPlantsError(null)
      })
      .catch((err: unknown) => {
        if (cancelled || requestId !== plantsRequestId.current) return
        setPlantsError(getErrorMessage(err))
      })
      .finally(() => {
        if (cancelled || requestId !== plantsRequestId.current) return
        setPlantsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [client])

  // Загрузка календаря при смене сервера, периода или фильтра.
  useEffect(() => {
    if (!start || !end) return
    const requestId = ++calendarRequestId.current
    let cancelled = false
    client
      .getCalendar({
        start,
        end,
        plantId: filterPlantId === '' ? undefined : filterPlantId,
      })
      .then((data) => {
        if (cancelled || requestId !== calendarRequestId.current) return
        setCalendar(data)
        setCalendarError(null)
      })
      .catch((err: unknown) => {
        if (cancelled || requestId !== calendarRequestId.current) return
        setCalendarError(getErrorMessage(err))
      })
      .finally(() => {
        if (cancelled || requestId !== calendarRequestId.current) return
        setCalendarLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [client, start, end, filterPlantId])

  async function handleCreatePlant(payload: PlantCreatePayload) {
    await client.createPlant(payload)
    await Promise.all([loadPlants(), loadCalendar()])
  }

  async function handleUpdatePlant(plantId: number, payload: PlantUpdatePayload) {
    await client.updatePlant(plantId, payload)
    await Promise.all([loadPlants(), loadCalendar()])
  }

  async function handleDeletePlant(plantId: number) {
    await client.deletePlant(plantId)
    setPlants((prev) => prev.filter((plant) => plant.id !== plantId))
    if (filterPlantId === plantId) {
      // Фильтр по удалённому растению сбрасываем — эффект сам перезагрузит календарь.
      setFilterPlantId('')
    }
    await Promise.all([
      loadPlants(),
      filterPlantId === plantId ? Promise.resolve() : loadCalendar(),
    ])
  }

  async function handleCompleteTask(taskId: number) {
    await client.completeTask(taskId)
    await Promise.all([loadPlants(), loadCalendar()])
  }

  async function handleCreateCustomTask(payload: CustomTaskPayload) {
    await client.createCustomTask(payload)
    await loadCalendar()
  }

  async function handleDeleteCustomTask(taskId: number) {
    await client.deleteCustomTask(taskId)
    await loadCalendar()
  }

  const periodIncomplete = !start || !end

  return (
    <>
      <div className="server-bar">
        <span className="server-info">
          Сервер: <code>{serverUrl}</code>
        </span>
        <button type="button" className="btn btn-small" onClick={onChangeServer}>
          Сменить сервер
        </button>
      </div>

      <div className="tabs" role="tablist" aria-label="Разделы">
        <button
          type="button"
          role="tab"
          id="tab-calendar"
          aria-selected={tab === 'calendar'}
          aria-controls="panel-calendar"
          className={`tab${tab === 'calendar' ? ' tab-active' : ''}`}
          onClick={() => setTab('calendar')}
        >
          Календарь
        </button>
        <button
          type="button"
          role="tab"
          id="tab-plants"
          aria-selected={tab === 'plants'}
          aria-controls="panel-plants"
          className={`tab${tab === 'plants' ? ' tab-active' : ''}`}
          onClick={() => setTab('plants')}
        >
          Растения
        </button>
      </div>

      <div
        id="panel-calendar"
        role="tabpanel"
        aria-labelledby="tab-calendar"
        hidden={tab !== 'calendar'}
      >
        <CalendarPanel
          calendar={calendar}
          loading={calendarLoading && !periodIncomplete}
          error={
            periodIncomplete ? 'Укажите обе даты периода' : calendarLoading ? null : calendarError
          }
          plants={plants}
          start={start}
          end={end}
          filterPlantId={filterPlantId}
          onStartChange={setStart}
          onEndChange={setEnd}
          onFilterChange={setFilterPlantId}
          onRefresh={loadCalendar}
          onCompleteTask={handleCompleteTask}
          onDeleteCustomTask={handleDeleteCustomTask}
          onCreateCustomTask={handleCreateCustomTask}
        />
      </div>

      <div id="panel-plants" role="tabpanel" aria-labelledby="tab-plants" hidden={tab !== 'plants'}>
        <PlantsPanel
          plants={plants}
          loading={plantsLoading}
          error={plantsError}
          onRefresh={loadPlants}
          onCreatePlant={handleCreatePlant}
          onUpdatePlant={handleUpdatePlant}
          onDeletePlant={handleDeletePlant}
        />
      </div>
    </>
  )
}

export default Workspace
