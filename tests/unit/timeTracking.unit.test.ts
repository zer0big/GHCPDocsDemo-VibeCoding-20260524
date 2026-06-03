import { describe, expect, it } from 'vitest'
import { createEmptyStore } from '../../src/storage'
import {
  addProject,
  addTask,
  formatDuration,
  getProjectTaskTotals,
  getProjectTotals,
  getTaskTotals,
  pauseCurrent,
  resumeCurrent,
  startTask,
  stopCurrent,
} from '../../src/timeTracking'

describe('timeTracking unit', () => {
  it('aggregates totals per task, project, and project task', () => {
    let store = createEmptyStore('2026-06-03')
    store = addProject(store, 'Alpha')
    store = addTask(store, '분석', store.projects[0].id)
    store = addTask(store, '설계', store.projects[0].id)

    const [analysisTaskId, designTaskId] = store.tasks.map((task) => task.id)

    store = startTask(store, analysisTaskId, '2026-06-03T09:00')
    store = pauseCurrent(store, '2026-06-03T09:30')
    store = startTask(store, designTaskId, '2026-06-03T10:00')
    store = pauseCurrent(store, '2026-06-03T10:45')

    expect(getTaskTotals(store, '2026-06-03T11:00')).toEqual({
      [analysisTaskId]: 30,
      [designTaskId]: 45,
    })
    expect(getProjectTotals(store, '2026-06-03T11:00')).toEqual({
      [store.projects[0].id]: 75,
    })
    expect(getProjectTaskTotals(store, '2026-06-03T11:00')).toEqual({
      [store.projects[0].id]: {
        [analysisTaskId]: 30,
        [designTaskId]: 45,
      },
    })
  })

  it('resumes the current task as a new session and stop clears current task', () => {
    let store = createEmptyStore('2026-06-03')
    store = addTask(store, '개발', null)
    const taskId = store.tasks[0].id

    store = startTask(store, taskId, '2026-06-03T13:00')
    store = pauseCurrent(store, '2026-06-03T13:10')
    store = resumeCurrent(store, '2026-06-03T13:15')
    store = stopCurrent(store, '2026-06-03T13:45')

    expect(store.currentTaskId).toBeNull()
    expect(store.activeSessionId).toBeNull()
    expect(store.sessions).toHaveLength(2)
    expect(getTaskTotals(store, '2026-06-03T13:45')[taskId]).toBe(40)
  })

  it('formats durations consistently', () => {
    expect(formatDuration(7)).toBe('07m')
    expect(formatDuration(70)).toBe('1h 10m')
  })
})
