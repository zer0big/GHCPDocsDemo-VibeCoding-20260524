import type { DailyStore, Project, Session, Task } from './types'

const NAME_LIMIT = 50
const UNASSIGNED_PROJECT_ID = '__unassigned__'

const createId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

const normalizeName = (name: string) => name.trim()

const validateName = (name: string, label: '프로젝트' | '작업') => {
  const normalized = normalizeName(name)

  if (!normalized) {
    throw new Error(`${label} 이름을 입력해 주세요.`)
  }

  if (normalized.length > NAME_LIMIT) {
    throw new Error(`${label} 이름은 50자 이하여야 합니다.`)
  }

  return normalized
}

const ensureUniqueName = (
  items: Array<Project | Task>,
  name: string,
  label: '프로젝트' | '작업',
  currentId?: string,
) => {
  const isDuplicate = items.some(
    (item) => item.id !== currentId && item.name.localeCompare(name, 'ko-KR', { sensitivity: 'accent' }) === 0,
  )

  if (isDuplicate) {
    throw new Error(`같은 이름의 ${label}이 이미 있습니다.`)
  }
}

const requireTask = (store: DailyStore, taskId: string) => {
  const task = store.tasks.find((item) => item.id === taskId)

  if (!task) {
    throw new Error('작업을 찾을 수 없습니다.')
  }

  return task
}

const closeActiveSession = (store: DailyStore, endAt: string): DailyStore => {
  if (!store.activeSessionId) {
    return store
  }

  return {
    ...store,
    sessions: store.sessions.map((session) =>
      session.id === store.activeSessionId ? { ...session, endAt } : session,
    ),
    activeSessionId: null,
  }
}

const getSessionMinutes = (session: Session, currentMinute: string) => {
  const endAt = session.endAt ?? currentMinute
  const duration = Math.floor((new Date(endAt).getTime() - new Date(session.startAt).getTime()) / 60000)

  return Math.max(0, duration)
}

export const addProject = (store: DailyStore, projectName: string): DailyStore => {
  const name = validateName(projectName, '프로젝트')
  ensureUniqueName(store.projects, name, '프로젝트')

  return {
    ...store,
    projects: [...store.projects, { id: createId(), name }],
  }
}

export const updateProject = (store: DailyStore, projectId: string, projectName: string): DailyStore => {
  const name = validateName(projectName, '프로젝트')
  ensureUniqueName(store.projects, name, '프로젝트', projectId)

  return {
    ...store,
    projects: store.projects.map((project) =>
      project.id === projectId ? { ...project, name } : project,
    ),
  }
}

export const deleteProject = (store: DailyStore, projectId: string): DailyStore => ({
  ...store,
  projects: store.projects.filter((project) => project.id !== projectId),
  tasks: store.tasks.map((task) =>
    task.projectId === projectId ? { ...task, projectId: null } : task,
  ),
  sessions: store.sessions.map((session) =>
    session.projectId === projectId ? { ...session, projectId: null } : session,
  ),
})

export const addTask = (store: DailyStore, taskName: string, projectId: string | null): DailyStore => {
  const name = validateName(taskName, '작업')
  ensureUniqueName(store.tasks, name, '작업')

  return {
    ...store,
    tasks: [...store.tasks, { id: createId(), name, projectId }],
  }
}

export const updateTask = (
  store: DailyStore,
  taskId: string,
  taskName: string,
  projectId: string | null,
): DailyStore => {
  const name = validateName(taskName, '작업')
  ensureUniqueName(store.tasks, name, '작업', taskId)

  return {
    ...store,
    tasks: store.tasks.map((task) => (task.id === taskId ? { ...task, name, projectId } : task)),
    sessions: store.sessions.map((session) =>
      session.taskId === taskId && session.endAt === null ? { ...session, projectId } : session,
    ),
  }
}

export const deleteTask = (store: DailyStore, taskId: string): DailyStore => ({
  ...store,
  tasks: store.tasks.filter((task) => task.id !== taskId),
  sessions: store.sessions.filter((session) => session.taskId !== taskId),
  currentTaskId: store.currentTaskId === taskId ? null : store.currentTaskId,
  activeSessionId:
    store.currentTaskId === taskId ||
    store.sessions.some((session) => session.id === store.activeSessionId && session.taskId === taskId)
      ? null
      : store.activeSessionId,
})

export const startTask = (store: DailyStore, taskId: string, startAt: string): DailyStore => {
  const task = requireTask(store, taskId)
  const stoppedStore = closeActiveSession(store, startAt)

  if (stoppedStore.currentTaskId === taskId && stoppedStore.activeSessionId === null) {
    const session: Session = {
      id: createId(),
      taskId: task.id,
      projectId: task.projectId,
      startAt,
      endAt: null,
    }

    return {
      ...stoppedStore,
      currentTaskId: task.id,
      activeSessionId: session.id,
      sessions: [...stoppedStore.sessions, session],
    }
  }

  const session: Session = {
    id: createId(),
    taskId: task.id,
    projectId: task.projectId,
    startAt,
    endAt: null,
  }

  return {
    ...stoppedStore,
    currentTaskId: task.id,
    activeSessionId: session.id,
    sessions: [...stoppedStore.sessions, session],
  }
}

export const pauseCurrent = (store: DailyStore, endAt: string): DailyStore => closeActiveSession(store, endAt)

export const resumeCurrent = (store: DailyStore, startAt: string): DailyStore => {
  if (!store.currentTaskId || store.activeSessionId) {
    return store
  }

  return startTask(store, store.currentTaskId, startAt)
}

export const stopCurrent = (store: DailyStore, endAt: string): DailyStore => {
  const closedStore = closeActiveSession(store, endAt)

  return {
    ...closedStore,
    currentTaskId: null,
    activeSessionId: null,
  }
}

export const getTaskTotals = (store: DailyStore, currentMinute: string) => {
  return store.sessions.reduce<Record<string, number>>((totals, session) => {
    totals[session.taskId] = (totals[session.taskId] ?? 0) + getSessionMinutes(session, currentMinute)
    return totals
  }, {})
}

export const getProjectTotals = (store: DailyStore, currentMinute: string) => {
  return store.sessions.reduce<Record<string, number>>((totals, session) => {
    const projectId = session.projectId ?? UNASSIGNED_PROJECT_ID
    totals[projectId] = (totals[projectId] ?? 0) + getSessionMinutes(session, currentMinute)
    return totals
  }, {})
}

export const getProjectTaskTotals = (store: DailyStore, currentMinute: string) => {
  return store.sessions.reduce<Record<string, Record<string, number>>>((totals, session) => {
    const projectId = session.projectId ?? UNASSIGNED_PROJECT_ID

    if (!totals[projectId]) {
      totals[projectId] = {}
    }

    totals[projectId][session.taskId] =
      (totals[projectId][session.taskId] ?? 0) + getSessionMinutes(session, currentMinute)

    return totals
  }, {})
}

export const formatDuration = (totalMinutes: number) => {
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60

  if (hours === 0) {
    return `${String(minutes).padStart(2, '0')}m`
  }

  return `${hours}h ${String(minutes).padStart(2, '0')}m`
}