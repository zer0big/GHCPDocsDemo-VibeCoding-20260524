export type Project = {
  id: string
  name: string
}

export type Task = {
  id: string
  name: string
  projectId: string | null
}

export type Session = {
  id: string
  taskId: string
  projectId: string | null
  startAt: string
  endAt: string | null
}

export type DailyStore = {
  dateKey: string
  projects: Project[]
  tasks: Task[]
  sessions: Session[]
  currentTaskId: string | null
  activeSessionId: string | null
}