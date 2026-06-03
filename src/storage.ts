import type { DailyStore, Project, Session, Task } from './types'

const STORAGE_PREFIX = 'local-time-tracker:day:'

const isProject = (value: unknown): value is Project => {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as Record<string, unknown>
  return typeof candidate.id === 'string' && typeof candidate.name === 'string'
}

const isTask = (value: unknown): value is Task => {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    (typeof candidate.projectId === 'string' || candidate.projectId === null)
  )
}

const isSession = (value: unknown): value is Session => {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.taskId === 'string' &&
    (typeof candidate.projectId === 'string' || candidate.projectId === null) &&
    typeof candidate.startAt === 'string' &&
    (typeof candidate.endAt === 'string' || candidate.endAt === null)
  )
}

export const getDateKey = (date = new Date()) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

export const formatMinuteStamp = (date = new Date()) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')

  return `${year}-${month}-${day}T${hours}:${minutes}`
}

export const createEmptyStore = (dateKey = getDateKey()): DailyStore => ({
  dateKey,
  projects: [],
  tasks: [],
  sessions: [],
  currentTaskId: null,
  activeSessionId: null,
})

export const loadStore = (dateKey = getDateKey()): DailyStore => {
  if (typeof window === 'undefined') {
    return createEmptyStore(dateKey)
  }

  const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${dateKey}`)

  if (!raw) {
    return createEmptyStore(dateKey)
  }

  try {
    const parsed = JSON.parse(raw) as Partial<DailyStore>

    if (parsed.dateKey !== dateKey) {
      return createEmptyStore(dateKey)
    }

    return {
      dateKey,
      projects: Array.isArray(parsed.projects) ? parsed.projects.filter(isProject) : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks.filter(isTask) : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions.filter(isSession) : [],
      currentTaskId: typeof parsed.currentTaskId === 'string' ? parsed.currentTaskId : null,
      activeSessionId: typeof parsed.activeSessionId === 'string' ? parsed.activeSessionId : null,
    }
  } catch {
    return createEmptyStore(dateKey)
  }
}

export const saveStore = (store: DailyStore) => {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.setItem(`${STORAGE_PREFIX}${store.dateKey}`, JSON.stringify(store))
}