import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import './App.css'
import { formatMinuteStamp, getDateKey, loadStore, saveStore } from './storage'
import type { DailyStore } from './types'
import {
  addProject,
  addTask,
  deleteProject,
  deleteTask,
  formatDuration,
  getProjectTaskTotals,
  getProjectTotals,
  getTaskTotals,
  pauseCurrent,
  resumeCurrent,
  startTask,
  stopCurrent,
  updateProject,
  updateTask,
} from './timeTracking'

function App() {
  const [store, setStore] = useState<DailyStore>(() => loadStore())
  const [tick, setTick] = useState(() => Date.now())
  const currentDateKeyRef = useRef(store.dateKey)
  const [projectName, setProjectName] = useState('')
  const [projectError, setProjectError] = useState('')
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null)
  const [editingProjectName, setEditingProjectName] = useState('')
  const [taskName, setTaskName] = useState('')
  const [taskProjectId, setTaskProjectId] = useState('')
  const [taskError, setTaskError] = useState('')
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
  const [editingTaskName, setEditingTaskName] = useState('')
  const [editingTaskProjectId, setEditingTaskProjectId] = useState('')

  useEffect(() => {
    const timerId = window.setInterval(() => {
      const now = new Date()
      const nextDateKey = getDateKey(now)

      if (nextDateKey !== currentDateKeyRef.current) {
        setStore((current) => {
          const closedStore = stopCurrent(current, formatMinuteStamp(now))
          saveStore(closedStore)
          currentDateKeyRef.current = nextDateKey
          return loadStore(nextDateKey)
        })
        setProjectError('')
        setTaskError('')
      }

      setTick(now.getTime())
    }, 1000)

    return () => window.clearInterval(timerId)
  }, [])

  useEffect(() => {
    saveStore(store)
  }, [store])

  useEffect(() => {
    currentDateKeyRef.current = store.dateKey
  }, [store.dateKey])

  const minuteStamp = formatMinuteStamp(new Date(tick))
  const currentTask = store.tasks.find((task) => task.id === store.currentTaskId) ?? null
  const currentProject = currentTask
    ? store.projects.find((project) => project.id === currentTask.projectId) ?? null
    : null
  const activeSession =
    store.sessions.find((session) => session.id === store.activeSessionId) ?? null
  const taskTotals = getTaskTotals(store, minuteStamp)
  const projectTotals = getProjectTotals(store, minuteStamp)
  const projectTaskTotals = getProjectTaskTotals(store, minuteStamp)

  const applyChange = (updater: (current: DailyStore) => DailyStore) => {
    setStore((current) => updater(current))
  }

  const handleProjectSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setProjectError('')

    try {
      applyChange((current) => addProject(current, projectName))
      setProjectName('')
    } catch (error) {
      setProjectError(error instanceof Error ? error.message : '프로젝트를 저장하지 못했습니다.')
    }
  }

  const handleProjectUpdate = (projectId: string) => {
    setProjectError('')

    try {
      applyChange((current) => updateProject(current, projectId, editingProjectName))
      setEditingProjectId(null)
      setEditingProjectName('')
    } catch (error) {
      setProjectError(error instanceof Error ? error.message : '프로젝트를 수정하지 못했습니다.')
    }
  }

  const handleTaskSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setTaskError('')

    try {
      applyChange((current) => addTask(current, taskName, taskProjectId || null))
      setTaskName('')
      setTaskProjectId('')
    } catch (error) {
      setTaskError(error instanceof Error ? error.message : '작업을 저장하지 못했습니다.')
    }
  }

  const handleTaskUpdate = (taskId: string) => {
    setTaskError('')

    try {
      applyChange((current) =>
        updateTask(current, taskId, editingTaskName, editingTaskProjectId || null),
      )
      setEditingTaskId(null)
      setEditingTaskName('')
      setEditingTaskProjectId('')
    } catch (error) {
      setTaskError(error instanceof Error ? error.message : '작업을 수정하지 못했습니다.')
    }
  }

  const startTracking = (taskId: string) => {
    applyChange((current) => startTask(current, taskId, minuteStamp))
  }

  const pauseTracking = () => {
    applyChange((current) => pauseCurrent(current, minuteStamp))
  }

  const resumeTracking = () => {
    applyChange((current) => resumeCurrent(current, minuteStamp))
  }

  const stopTracking = () => {
    applyChange((current) => stopCurrent(current, minuteStamp))
  }

  const currentElapsedMinutes = activeSession
    ? Math.max(0, Math.floor((new Date(minuteStamp).getTime() - new Date(activeSession.startAt).getTime()) / 60000))
    : 0

  const summaryProjectOrder = Object.entries(projectTotals).sort((left, right) => right[1] - left[1])
  const summaryTaskOrder = Object.entries(taskTotals).sort((left, right) => right[1] - left[1])
  const dayLabel = new Date().toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">오늘의 시간 추적</p>
          <h1>업무 타이머</h1>
          <p className="topbar-copy">{dayLabel} 기준으로만 저장됩니다.</p>
        </div>
        <section className="current-card">
          <div>
            <p className="card-label">현재 상태</p>
            <strong>{currentTask ? currentTask.name : '선택된 작업 없음'}</strong>
            <p className="muted">
              {currentProject ? currentProject.name : '프로젝트 없음'}
              {activeSession ? ' · 실행 중' : currentTask ? ' · 일시 중지됨' : ' · 대기 중'}
            </p>
          </div>
          <div className="current-meta">
            <span className="pill">{activeSession ? formatDuration(currentElapsedMinutes) : '00m'}</span>
            <div className="button-row">
              <button type="button" onClick={pauseTracking} disabled={!activeSession}>
                일시 중지
              </button>
              <button type="button" onClick={resumeTracking} disabled={Boolean(activeSession) || !currentTask}>
                재개
              </button>
              <button type="button" onClick={stopTracking} disabled={!currentTask} className="ghost-button">
                종료
              </button>
            </div>
          </div>
        </section>
      </header>

      <section className="workspace-grid">
        <section className="panel">
          <div className="panel-header">
            <div>
              <p className="card-label">프로젝트</p>
              <h2>프로젝트 관리</h2>
            </div>
            <span className="count-chip">{store.projects.length}</span>
          </div>

          <form className="stack-form" onSubmit={handleProjectSubmit}>
            <label>
              <span>새 프로젝트 이름</span>
              <input
                type="text"
                maxLength={50}
                value={projectName}
                onChange={(event) => setProjectName(event.target.value)}
                placeholder="최대 50자"
              />
            </label>
            <button type="submit">프로젝트 추가</button>
            {projectError ? <p className="error-text">{projectError}</p> : null}
          </form>

          <div className="list-stack">
            {store.projects.map((project) => {
              const isEditing = editingProjectId === project.id

              return (
                <article className="list-card" key={project.id}>
                  {isEditing ? (
                    <div className="inline-edit">
                      <input
                        type="text"
                        maxLength={50}
                        value={editingProjectName}
                        onChange={(event) => setEditingProjectName(event.target.value)}
                      />
                      <div className="button-row compact">
                        <button type="button" onClick={() => handleProjectUpdate(project.id)}>
                          저장
                        </button>
                        <button
                          type="button"
                          className="ghost-button"
                          onClick={() => {
                            setEditingProjectId(null)
                            setEditingProjectName('')
                          }}
                        >
                          취소
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <strong>{project.name}</strong>
                        <p className="muted">총 {formatDuration(projectTotals[project.id] ?? 0)}</p>
                      </div>
                      <div className="button-row compact">
                        <button
                          type="button"
                          className="ghost-button"
                          onClick={() => {
                            setEditingProjectId(project.id)
                            setEditingProjectName(project.name)
                          }}
                        >
                          수정
                        </button>
                        <button
                          type="button"
                          className="ghost-button danger-button"
                          onClick={() => applyChange((current) => deleteProject(current, project.id))}
                        >
                          삭제
                        </button>
                      </div>
                    </>
                  )}
                </article>
              )
            })}
            {store.projects.length === 0 ? <p className="empty-text">아직 프로젝트가 없습니다.</p> : null}
          </div>
        </section>

        <section className="panel panel-wide">
          <div className="panel-header">
            <div>
              <p className="card-label">작업</p>
              <h2>작업 선택과 기록</h2>
            </div>
            <span className="count-chip">{store.tasks.length}</span>
          </div>

          <form className="stack-form" onSubmit={handleTaskSubmit}>
            <label>
              <span>새 작업 이름</span>
              <input
                type="text"
                maxLength={50}
                value={taskName}
                onChange={(event) => setTaskName(event.target.value)}
                placeholder="최대 50자"
              />
            </label>
            <label>
              <span>연결 프로젝트</span>
              <select value={taskProjectId} onChange={(event) => setTaskProjectId(event.target.value)}>
                <option value="">프로젝트 없음</option>
                {store.projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit">작업 추가</button>
            {taskError ? <p className="error-text">{taskError}</p> : null}
          </form>

          <div className="task-list">
            {store.tasks.map((task) => {
              const isEditing = editingTaskId === task.id
              const project = store.projects.find((item) => item.id === task.projectId) ?? null
              const isCurrent = store.currentTaskId === task.id

              return (
                <article className={`task-card ${isCurrent ? 'task-card-active' : ''}`} key={task.id}>
                  {isEditing ? (
                    <div className="task-edit-grid">
                      <input
                        type="text"
                        maxLength={50}
                        value={editingTaskName}
                        onChange={(event) => setEditingTaskName(event.target.value)}
                      />
                      <select
                        value={editingTaskProjectId}
                        onChange={(event) => setEditingTaskProjectId(event.target.value)}
                      >
                        <option value="">프로젝트 없음</option>
                        {store.projects.map((projectOption) => (
                          <option key={projectOption.id} value={projectOption.id}>
                            {projectOption.name}
                          </option>
                        ))}
                      </select>
                      <div className="button-row compact">
                        <button type="button" onClick={() => handleTaskUpdate(task.id)}>
                          저장
                        </button>
                        <button
                          type="button"
                          className="ghost-button"
                          onClick={() => {
                            setEditingTaskId(null)
                            setEditingTaskName('')
                            setEditingTaskProjectId('')
                          }}
                        >
                          취소
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button type="button" className="task-start" onClick={() => startTracking(task.id)}>
                        <span>
                          <strong>{task.name}</strong>
                          <span className="muted">
                            {project ? project.name : '프로젝트 없음'}
                            {isCurrent ? activeSession ? ' · 실행 중' : ' · 일시 중지됨' : ''}
                          </span>
                        </span>
                        <span className="task-time">{formatDuration(taskTotals[task.id] ?? 0)}</span>
                      </button>
                      <div className="button-row compact task-actions">
                        <button
                          type="button"
                          className="ghost-button"
                          onClick={() => {
                            setEditingTaskId(task.id)
                            setEditingTaskName(task.name)
                            setEditingTaskProjectId(task.projectId ?? '')
                          }}
                        >
                          수정
                        </button>
                        <button
                          type="button"
                          className="ghost-button danger-button"
                          onClick={() => applyChange((current) => deleteTask(current, task.id))}
                        >
                          삭제
                        </button>
                      </div>
                    </>
                  )}
                </article>
              )
            })}
            {store.tasks.length === 0 ? (
              <p className="empty-text">작업을 추가하면 클릭 한 번으로 타이머를 시작할 수 있습니다.</p>
            ) : null}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <p className="card-label">요약</p>
              <h2>오늘의 합계</h2>
            </div>
          </div>

          <div className="summary-block">
            <h3>작업별</h3>
            <div className="summary-list">
              {summaryTaskOrder.map(([taskId, totalMinutes]) => {
                const task = store.tasks.find((item) => item.id === taskId)

                return (
                  <div className="summary-row" key={taskId}>
                    <span>{task?.name ?? '삭제된 작업'}</span>
                    <strong>{formatDuration(totalMinutes)}</strong>
                  </div>
                )
              })}
              {summaryTaskOrder.length === 0 ? <p className="empty-text">기록된 시간이 없습니다.</p> : null}
            </div>
          </div>

          <div className="summary-block">
            <h3>프로젝트별</h3>
            <div className="summary-list">
              {summaryProjectOrder.map(([projectId, totalMinutes]) => {
                const project = store.projects.find((item) => item.id === projectId)

                return (
                  <div className="summary-row" key={projectId}>
                    <span>{project?.name ?? '프로젝트 없음'}</span>
                    <strong>{formatDuration(totalMinutes)}</strong>
                  </div>
                )
              })}
              {summaryProjectOrder.length === 0 ? <p className="empty-text">프로젝트 합계가 없습니다.</p> : null}
            </div>
          </div>

          <div className="summary-block">
            <h3>프로젝트별 작업</h3>
            <div className="project-task-list">
              {Object.entries(projectTaskTotals).map(([projectId, taskEntries]) => {
                const project = store.projects.find((item) => item.id === projectId)

                return (
                  <section className="project-task-group" key={projectId}>
                    <div className="summary-row">
                      <span>{project?.name ?? '프로젝트 없음'}</span>
                      <strong>
                        {formatDuration(
                          Object.values(taskEntries).reduce((sum, value) => sum + value, 0),
                        )}
                      </strong>
                    </div>
                    {Object.entries(taskEntries)
                      .sort((left, right) => right[1] - left[1])
                      .map(([taskId, totalMinutes]) => {
                        const task = store.tasks.find((item) => item.id === taskId)

                        return (
                          <div className="summary-row summary-row-child" key={taskId}>
                            <span>{task?.name ?? '삭제된 작업'}</span>
                            <strong>{formatDuration(totalMinutes)}</strong>
                          </div>
                        )
                      })}
                  </section>
                )
              })}
              {Object.keys(projectTaskTotals).length === 0 ? (
                <p className="empty-text">프로젝트별 작업 집계가 없습니다.</p>
              ) : null}
            </div>
          </div>
        </section>
      </section>
    </main>
  )
}

export default App
