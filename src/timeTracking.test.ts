import { describe, expect, it } from 'vitest'
import { createEmptyStore } from './storage'
import {
  addProject,
  addTask,
  getProjectTotals,
  getTaskTotals,
  pauseCurrent,
  resumeCurrent,
  startTask,
} from './timeTracking'

describe('time tracking', () => {
  it('switches tasks by closing the previous session and starting a new one', () => {
    let store = createEmptyStore('2026-06-03')
    store = addTask(store, '기획', null)
    store = addTask(store, '개발', null)

    const planningTaskId = store.tasks[0].id
    const developmentTaskId = store.tasks[1].id

    store = startTask(store, planningTaskId, '2026-06-03T09:00')
    store = startTask(store, developmentTaskId, '2026-06-03T09:25')

    expect(store.sessions).toHaveLength(2)
    expect(store.sessions[0].endAt).toBe('2026-06-03T09:25')
    expect(store.sessions[1].startAt).toBe('2026-06-03T09:25')
    expect(store.currentTaskId).toBe(developmentTaskId)
  })

  it('accumulates minutes when pausing and resuming the same task', () => {
    let store = createEmptyStore('2026-06-03')
    store = addTask(store, '문서 작성', null)

    const taskId = store.tasks[0].id

    store = startTask(store, taskId, '2026-06-03T10:00')
    store = pauseCurrent(store, '2026-06-03T10:15')
    store = resumeCurrent(store, '2026-06-03T10:30')
    store = pauseCurrent(store, '2026-06-03T10:50')

    expect(getTaskTotals(store, '2026-06-03T10:50')[taskId]).toBe(35)
  })

  it('groups totals by project snapshot stored on sessions', () => {
    let store = createEmptyStore('2026-06-03')
    store = addProject(store, '고객사 A')
    const projectId = store.projects[0].id
    store = addTask(store, '회의', projectId)
    const taskId = store.tasks[0].id

    store = startTask(store, taskId, '2026-06-03T13:00')
    store = pauseCurrent(store, '2026-06-03T13:45')

    expect(getProjectTotals(store, '2026-06-03T13:45')[projectId]).toBe(45)
  })
})