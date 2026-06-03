import { describe, expect, it } from 'vitest'
import { createEmptyStore, loadStore, saveStore } from '../../src/storage'

describe('storage database tests', () => {
  it('persists and reloads today store from localStorage', () => {
    const store = createEmptyStore('2026-06-03')
    store.projects.push({ id: 'project-1', name: '고객사 A' })
    store.tasks.push({ id: 'task-1', name: '개발', projectId: 'project-1' })
    store.sessions.push({
      id: 'session-1',
      taskId: 'task-1',
      projectId: 'project-1',
      startAt: '2026-06-03T09:00',
      endAt: '2026-06-03T10:00',
    })
    store.currentTaskId = 'task-1'

    saveStore(store)

    expect(loadStore('2026-06-03')).toEqual({ ...store, activeSessionId: null })
  })

  it('returns an empty store for malformed persisted data', () => {
    window.localStorage.setItem('local-time-tracker:day:2026-06-03', '{bad json')

    expect(loadStore('2026-06-03')).toEqual(createEmptyStore('2026-06-03'))
  })

  it('filters out invalid persisted entities', () => {
    window.localStorage.setItem(
      'local-time-tracker:day:2026-06-03',
      JSON.stringify({
        dateKey: '2026-06-03',
        projects: [{ id: 'project-1', name: 'Alpha' }, { bad: true }],
        tasks: [{ id: 'task-1', name: '개발', projectId: null }, { id: 1 }],
        sessions: [{ id: 'session-1', taskId: 'task-1', projectId: null, startAt: '2026-06-03T09:00', endAt: '2026-06-03T09:30' }, { nope: true }],
        currentTaskId: 'task-1',
        activeSessionId: 'session-1',
      }),
    )

    expect(loadStore('2026-06-03')).toEqual({
      dateKey: '2026-06-03',
      projects: [{ id: 'project-1', name: 'Alpha' }],
      tasks: [{ id: 'task-1', name: '개발', projectId: null }],
      sessions: [{ id: 'session-1', taskId: 'task-1', projectId: null, startAt: '2026-06-03T09:00', endAt: '2026-06-03T09:30' }],
      currentTaskId: 'task-1',
      activeSessionId: 'session-1',
    })
  })
})
