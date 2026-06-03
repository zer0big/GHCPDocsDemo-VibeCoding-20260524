import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import './App.css'
import { exportElementToPdf } from './pdfReport'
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

const UNASSIGNED_PROJECT_KEY = '__unassigned__'

const formatSessionWindow = (startAt: string, endAt: string | null) => {
  const start = new Date(startAt)
  const end = new Date(endAt ?? startAt)

  const formatTime = (value: Date) =>
    value.toLocaleTimeString('ko-KR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })

  return `${formatTime(start)} - ${formatTime(end)}`
}

function App() {
  const [store, setStore] = useState<DailyStore>(() => loadStore())
  const [tick, setTick] = useState(() => Date.now())
  const currentDateKeyRef = useRef(store.dateKey)
  const reportRef = useRef<HTMLDivElement | null>(null)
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
  const [isExportingPdf, setIsExportingPdf] = useState(false)
  const projectNameInputId = 'project-name-input'
  const taskNameInputId = 'task-name-input'
  const taskProjectSelectId = 'task-project-select'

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
  const totalTrackedMinutes = Object.values(taskTotals).reduce((sum, value) => sum + value, 0)
  const currentStatusLabel = activeSession ? '실행 중' : currentTask ? '일시 중지됨' : '대기 중'
  const sessionTimeline = [...store.sessions]
    .sort((left, right) => new Date(left.startAt).getTime() - new Date(right.startAt).getTime())
    .map((session) => {
      const task = store.tasks.find((item) => item.id === session.taskId) ?? null
      const project =
        session.projectId === null
          ? null
          : store.projects.find((item) => item.id === session.projectId) ?? null
      const endAt = session.endAt ?? minuteStamp
      const minutes = Math.max(
        0,
        Math.floor((new Date(endAt).getTime() - new Date(session.startAt).getTime()) / 60000),
      )

      return {
        id: session.id,
        taskName: task?.name ?? '삭제된 작업',
        projectName: project?.name ?? '프로젝트 없음',
        windowLabel: formatSessionWindow(session.startAt, endAt),
        durationLabel: formatDuration(minutes),
      }
    })
  const dayLabel = new Date().toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })

  const handleExportPdf = async () => {
    if (!reportRef.current || isExportingPdf) {
      return
    }

    try {
      setIsExportingPdf(true)
      await exportElementToPdf(reportRef.current, `timesheet-${store.dateKey}.pdf`)
    } finally {
      setIsExportingPdf(false)
    }
  }

  return (
    <main className="app-shell container-fluid px-3 px-xl-4 py-4">
      <header className="row g-3 mb-3 align-items-stretch">
        <section className="col-xl-7">
          <div className="card border-0 shadow-sm business-hero h-100">
            <div className="card-body p-4 p-xxl-5 d-flex flex-column justify-content-between gap-4">
              <div>
                <span className="text-uppercase fw-semibold small text-primary-emphasis business-eyebrow">
                  오늘의 시간 추적
                </span>
                <h1 className="display-6 fw-bold text-dark mt-2 mb-2">업무 타이머</h1>
                <p className="text-secondary mb-0 fs-5">{dayLabel} 기준으로만 저장됩니다.</p>
              </div>

              <div className="row g-3">
                <div className="col-sm-4">
                  <div className="metric-tile rounded-4 h-100 p-3 border bg-white">
                    <div className="text-secondary small text-uppercase fw-semibold">총 기록</div>
                    <div className="fs-2 fw-bold text-dark mt-2">{formatDuration(totalTrackedMinutes)}</div>
                  </div>
                </div>
                <div className="col-sm-4">
                  <div className="metric-tile rounded-4 h-100 p-3 border bg-white">
                    <div className="text-secondary small text-uppercase fw-semibold">프로젝트</div>
                    <div className="fs-2 fw-bold text-dark mt-2">{store.projects.length}</div>
                  </div>
                </div>
                <div className="col-sm-4">
                  <div className="metric-tile rounded-4 h-100 p-3 border bg-white">
                    <div className="text-secondary small text-uppercase fw-semibold">작업</div>
                    <div className="fs-2 fw-bold text-dark mt-2">{store.tasks.length}</div>
                  </div>
                </div>
              </div>

              <div className="d-flex justify-content-start">
                <button
                  type="button"
                  className="btn btn-outline-primary btn-lg"
                  onClick={handleExportPdf}
                  disabled={isExportingPdf}
                >
                  {isExportingPdf ? 'PDF 생성 중...' : 'PDF 작업 시간표 생성'}
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="col-xl-5">
          <div className="card border-0 shadow-sm current-status-card h-100">
            <div className="card-body p-4 d-flex flex-column justify-content-between gap-4">
              <div>
                <div className="d-flex justify-content-between align-items-start gap-3 mb-3">
                  <div>
                    <span className="text-uppercase fw-semibold small text-primary-emphasis business-eyebrow">
                      현재 상태
                    </span>
                    <h2 className="h1 fw-bold text-dark mt-2 mb-2 status-title">
                      {currentTask ? currentTask.name : '선택된 작업 없음'}
                    </h2>
                    <p className="text-secondary mb-0 fs-5">
                      {currentProject ? currentProject.name : '프로젝트 없음'} · {currentStatusLabel}
                    </p>
                  </div>
                  <span className="badge rounded-pill text-bg-primary px-4 py-3 fs-4 fw-semibold status-badge">
                    {activeSession ? formatDuration(currentElapsedMinutes) : '00m'}
                  </span>
                </div>
              </div>

              <div className="d-flex flex-wrap gap-2 justify-content-end">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-lg"
                  onClick={pauseTracking}
                  disabled={!activeSession}
                >
                  일시 중지
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={resumeTracking}
                  disabled={Boolean(activeSession) || !currentTask}
                >
                  재개
                </button>
                <button
                  type="button"
                  className="btn btn-light border btn-lg"
                  onClick={stopTracking}
                  disabled={!currentTask}
                >
                  종료
                </button>
              </div>
            </div>
          </div>
        </section>
      </header>

      <section className="row g-3 workspace-row align-items-stretch">
        <section className="col-xl-3 col-lg-4">
          <div className="card border-0 shadow-sm section-card h-100">
            <div className="card-body p-3 p-xl-4 d-flex flex-column gap-3">
              <div className="d-flex justify-content-between align-items-start gap-3">
                <div>
                  <span className="text-uppercase fw-semibold small text-primary-emphasis business-eyebrow">
                    프로젝트
                  </span>
                  <h2 className="h4 fw-bold text-dark mb-0 mt-2">프로젝트 관리</h2>
                </div>
                <span className="badge rounded-pill text-bg-light border text-dark px-3 py-2">
                  {store.projects.length}
                </span>
              </div>

              <form className="row g-2" onSubmit={handleProjectSubmit}>
                <div className="col-12">
                  <label className="form-label small text-secondary mb-1" htmlFor={projectNameInputId}>
                    새 프로젝트 이름
                  </label>
                  <input
                    id={projectNameInputId}
                    className="form-control"
                    type="text"
                    maxLength={50}
                    value={projectName}
                    onChange={(event) => setProjectName(event.target.value)}
                    placeholder="최대 50자"
                  />
                </div>
                <div className="col-12 d-grid">
                  <button type="submit" className="btn btn-primary">
                    프로젝트 추가
                  </button>
                </div>
                {projectError ? <div className="col-12 text-danger small">{projectError}</div> : null}
              </form>

              <div className="list-group list-group-flush project-list flex-grow-1 overflow-auto">
                {store.projects.map((project) => {
                  const isEditing = editingProjectId === project.id

                  return (
                    <article className="list-group-item px-0 py-3" key={project.id}>
                      {isEditing ? (
                        <div className="d-grid gap-2">
                          <input
                            className="form-control"
                            type="text"
                            maxLength={50}
                            value={editingProjectName}
                            onChange={(event) => setEditingProjectName(event.target.value)}
                          />
                          <div className="d-flex gap-2">
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => handleProjectUpdate(project.id)}>
                              저장
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm"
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
                        <div className="d-flex justify-content-between gap-3 align-items-start">
                          <div>
                            <div className="fw-semibold text-dark">{project.name}</div>
                            <div className="text-secondary small mt-1">총 {formatDuration(projectTotals[project.id] ?? 0)}</div>
                          </div>
                          <div className="btn-group btn-group-sm">
                            <button
                              type="button"
                              className="btn btn-outline-secondary"
                              onClick={() => {
                                setEditingProjectId(project.id)
                                setEditingProjectName(project.name)
                              }}
                            >
                              수정
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-danger"
                              onClick={() => applyChange((current) => deleteProject(current, project.id))}
                            >
                              삭제
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  )
                })}
                {store.projects.length === 0 ? (
                  <div className="text-secondary small py-2">아직 프로젝트가 없습니다.</div>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        <section className="col-xl-5 col-lg-8">
          <div className="card border-0 shadow-sm section-card h-100">
            <div className="card-body p-3 p-xl-4 d-flex flex-column gap-3">
              <div className="d-flex justify-content-between align-items-start gap-3">
                <div>
                  <span className="text-uppercase fw-semibold small text-primary-emphasis business-eyebrow">
                    작업
                  </span>
                  <h2 className="h4 fw-bold text-dark mb-0 mt-2">작업 선택과 기록</h2>
                </div>
                <span className="badge rounded-pill text-bg-light border text-dark px-3 py-2">
                  {store.tasks.length}
                </span>
              </div>

              <form className="row g-2" onSubmit={handleTaskSubmit}>
                <div className="col-md-5">
                  <label className="form-label small text-secondary mb-1" htmlFor={taskNameInputId}>
                    새 작업 이름
                  </label>
                  <input
                    id={taskNameInputId}
                    className="form-control"
                    type="text"
                    maxLength={50}
                    value={taskName}
                    onChange={(event) => setTaskName(event.target.value)}
                    placeholder="최대 50자"
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label small text-secondary mb-1" htmlFor={taskProjectSelectId}>
                    연결 프로젝트
                  </label>
                  <select
                    id={taskProjectSelectId}
                    className="form-select"
                    value={taskProjectId}
                    onChange={(event) => setTaskProjectId(event.target.value)}
                  >
                    <option value="">프로젝트 없음</option>
                    {store.projects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-3 d-grid align-self-end">
                  <button type="submit" className="btn btn-primary">
                    작업 추가
                  </button>
                </div>
                {taskError ? <div className="col-12 text-danger small">{taskError}</div> : null}
              </form>

              <div className="task-list flex-grow-1 overflow-auto d-grid gap-2">
                {store.tasks.map((task) => {
                  const isEditing = editingTaskId === task.id
                  const project = store.projects.find((item) => item.id === task.projectId) ?? null
                  const isCurrent = store.currentTaskId === task.id

                  return (
                    <article
                      className={`task-record rounded-4 border p-3 ${isCurrent ? 'task-record-active' : ''}`}
                      key={task.id}
                    >
                      {isEditing ? (
                        <div className="row g-2 align-items-end">
                          <div className="col-md-5">
                            <label className="form-label small text-secondary mb-1">작업 이름</label>
                            <input
                              className="form-control"
                              type="text"
                              maxLength={50}
                              value={editingTaskName}
                              onChange={(event) => setEditingTaskName(event.target.value)}
                            />
                          </div>
                          <div className="col-md-4">
                            <label className="form-label small text-secondary mb-1">프로젝트</label>
                            <select
                              className="form-select"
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
                          </div>
                          <div className="col-md-3 d-flex gap-2">
                            <button type="button" className="btn btn-primary btn-sm flex-fill" onClick={() => handleTaskUpdate(task.id)}>
                              저장
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm flex-fill"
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
                        <div className="d-flex flex-column flex-md-row justify-content-between gap-3 align-items-md-center">
                          <button
                            type="button"
                            className="btn btn-link text-decoration-none text-start text-dark p-0 flex-grow-1 task-launch"
                            onClick={() => startTracking(task.id)}
                          >
                            <div className="d-flex flex-column gap-1">
                              <span className="fw-semibold fs-5">{task.name}</span>
                              <span className="text-secondary">
                                {project ? project.name : '프로젝트 없음'}
                                {isCurrent ? activeSession ? ' · 실행 중' : ' · 일시 중지됨' : ''}
                              </span>
                            </div>
                          </button>

                          <div className="d-flex flex-wrap gap-2 align-items-center justify-content-end">
                            <span className="badge text-bg-light border text-dark px-3 py-2 fs-6">
                              {formatDuration(taskTotals[task.id] ?? 0)}
                            </span>
                            <div className="btn-group btn-group-sm">
                              <button
                                type="button"
                                className="btn btn-outline-secondary"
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
                                className="btn btn-outline-danger"
                                onClick={() => applyChange((current) => deleteTask(current, task.id))}
                              >
                                삭제
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </article>
                  )
                })}
                {store.tasks.length === 0 ? (
                  <div className="text-secondary small py-2">
                    작업을 추가하면 클릭 한 번으로 타이머를 시작할 수 있습니다.
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        <section className="col-xl-4">
          <div className="card border-0 shadow-sm section-card h-100">
            <div className="card-body p-3 p-xl-4 d-flex flex-column gap-4">
              <div>
                <span className="text-uppercase fw-semibold small text-primary-emphasis business-eyebrow">
                  요약
                </span>
                <h2 className="h4 fw-bold text-dark mb-0 mt-2">오늘의 합계</h2>
              </div>

              <section>
                <h3 className="h6 text-secondary text-uppercase fw-semibold mb-3">작업별</h3>
                <div className="d-grid gap-2">
                  {summaryTaskOrder.map(([taskId, totalMinutes]) => {
                    const task = store.tasks.find((item) => item.id === taskId)

                    return (
                      <div className="summary-item rounded-3 border px-3 py-2 bg-white" key={taskId}>
                        <div className="d-flex justify-content-between gap-3 align-items-center">
                          <span className="text-dark fw-medium">{task?.name ?? '삭제된 작업'}</span>
                          <strong className="text-dark">{formatDuration(totalMinutes)}</strong>
                        </div>
                      </div>
                    )
                  })}
                  {summaryTaskOrder.length === 0 ? <div className="text-secondary small">기록된 시간이 없습니다.</div> : null}
                </div>
              </section>

              <section>
                <h3 className="h6 text-secondary text-uppercase fw-semibold mb-3">프로젝트별</h3>
                <div className="d-grid gap-2">
                  {summaryProjectOrder.map(([projectId, totalMinutes]) => {
                    const project =
                      projectId === UNASSIGNED_PROJECT_KEY
                        ? null
                        : store.projects.find((item) => item.id === projectId)

                    return (
                      <div className="summary-item rounded-3 border px-3 py-2 bg-white" key={projectId}>
                        <div className="d-flex justify-content-between gap-3 align-items-center">
                          <span className="text-dark fw-medium">{project?.name ?? '프로젝트 없음'}</span>
                          <strong className="text-dark">{formatDuration(totalMinutes)}</strong>
                        </div>
                      </div>
                    )
                  })}
                  {summaryProjectOrder.length === 0 ? <div className="text-secondary small">프로젝트 합계가 없습니다.</div> : null}
                </div>
              </section>

              <section className="flex-grow-1 overflow-auto">
                <h3 className="h6 text-secondary text-uppercase fw-semibold mb-3">프로젝트별 작업</h3>
                <div className="d-grid gap-3">
                  {Object.entries(projectTaskTotals).map(([projectId, taskEntries]) => {
                    const project =
                      projectId === UNASSIGNED_PROJECT_KEY
                        ? null
                        : store.projects.find((item) => item.id === projectId)

                    return (
                      <section className="border rounded-4 p-3 bg-white" key={projectId}>
                        <div className="d-flex justify-content-between align-items-center gap-3 mb-2">
                          <span className="fw-semibold text-dark">{project?.name ?? '프로젝트 없음'}</span>
                          <strong className="text-dark">
                            {formatDuration(
                              Object.values(taskEntries).reduce((sum, value) => sum + value, 0),
                            )}
                          </strong>
                        </div>
                        <div className="d-grid gap-2">
                          {Object.entries(taskEntries)
                            .sort((left, right) => right[1] - left[1])
                            .map(([taskId, totalMinutes]) => {
                              const task = store.tasks.find((item) => item.id === taskId)

                              return (
                                <div className="d-flex justify-content-between gap-3 small text-secondary" key={taskId}>
                                  <span>{task?.name ?? '삭제된 작업'}</span>
                                  <span className="fw-semibold text-dark">{formatDuration(totalMinutes)}</span>
                                </div>
                              )
                            })}
                        </div>
                      </section>
                    )
                  })}
                  {Object.keys(projectTaskTotals).length === 0 ? (
                    <div className="text-secondary small">프로젝트별 작업 집계가 없습니다.</div>
                  ) : null}
                </div>
              </section>
            </div>
          </div>
        </section>
      </section>

      <div className="pdf-report-sheet" aria-hidden="true">
        <div className="pdf-report-content" ref={reportRef}>
          <header className="mb-4 pb-3 border-bottom">
            <div className="d-flex justify-content-between align-items-start gap-3">
              <div>
                <div className="text-uppercase small fw-semibold text-primary mb-2">오늘 작업 시간표</div>
                <h1 className="h2 fw-bold text-dark mb-1">업무 타이머 일일 리포트</h1>
                <div className="text-secondary">{dayLabel}</div>
              </div>
              <div className="text-end">
                <div className="small text-secondary">총 기록 시간</div>
                <div className="h3 fw-bold text-dark mb-0">{formatDuration(totalTrackedMinutes)}</div>
              </div>
            </div>
          </header>

          <section className="mb-4">
            <h2 className="h5 fw-bold text-dark mb-3">프로젝트별 작업 총 소요 시간</h2>
            <div className="pdf-table">
              <div className="pdf-table-header">
                <span>프로젝트</span>
                <span>작업</span>
                <span className="text-end">소요 시간</span>
              </div>
              {Object.entries(projectTaskTotals)
                .sort((left, right) => {
                  const leftTotal = Object.values(left[1]).reduce((sum, value) => sum + value, 0)
                  const rightTotal = Object.values(right[1]).reduce((sum, value) => sum + value, 0)
                  return rightTotal - leftTotal
                })
                .flatMap(([projectId, taskEntries]) => {
                  const project =
                    projectId === UNASSIGNED_PROJECT_KEY
                      ? null
                      : store.projects.find((item) => item.id === projectId) ?? null
                  const orderedEntries = Object.entries(taskEntries).sort((left, right) => right[1] - left[1])

                  return orderedEntries.map(([taskId, totalMinutes], index) => {
                    const task = store.tasks.find((item) => item.id === taskId) ?? null

                    return (
                      <div className="pdf-table-row" key={`${projectId}-${taskId}`}>
                        <span>{index === 0 ? project?.name ?? '프로젝트 없음' : ''}</span>
                        <span>{task?.name ?? '삭제된 작업'}</span>
                        <span className="text-end">{formatDuration(totalMinutes)}</span>
                      </div>
                    )
                  })
                })}
              {Object.keys(projectTaskTotals).length === 0 ? (
                <div className="pdf-table-row pdf-empty-row">
                  <span>기록된 프로젝트 작업 시간이 없습니다.</span>
                </div>
              ) : null}
            </div>
          </section>

          <section className="mb-4">
            <h2 className="h5 fw-bold text-dark mb-3">프로젝트별 총 소요 시간</h2>
            <div className="pdf-table">
              <div className="pdf-table-header pdf-two-column">
                <span>프로젝트</span>
                <span className="text-end">소요 시간</span>
              </div>
              {summaryProjectOrder.map(([projectId, totalMinutes]) => {
                const project =
                  projectId === UNASSIGNED_PROJECT_KEY
                    ? null
                    : store.projects.find((item) => item.id === projectId) ?? null

                return (
                  <div className="pdf-table-row pdf-two-column" key={`project-total-${projectId}`}>
                    <span>{project?.name ?? '프로젝트 없음'}</span>
                    <span className="text-end">{formatDuration(totalMinutes)}</span>
                  </div>
                )
              })}
              {summaryProjectOrder.length === 0 ? (
                <div className="pdf-table-row pdf-empty-row">
                  <span>기록된 프로젝트 시간이 없습니다.</span>
                </div>
              ) : null}
            </div>
          </section>

          <section className="mb-4">
            <h2 className="h5 fw-bold text-dark mb-3">작업별 총 소요 시간</h2>
            <div className="pdf-table">
              <div className="pdf-table-header pdf-two-column">
                <span>작업</span>
                <span className="text-end">소요 시간</span>
              </div>
              {summaryTaskOrder.map(([taskId, totalMinutes]) => {
                const task = store.tasks.find((item) => item.id === taskId) ?? null

                return (
                  <div className="pdf-table-row pdf-two-column" key={`task-total-${taskId}`}>
                    <span>{task?.name ?? '삭제된 작업'}</span>
                    <span className="text-end">{formatDuration(totalMinutes)}</span>
                  </div>
                )
              })}
              {summaryTaskOrder.length === 0 ? (
                <div className="pdf-table-row pdf-empty-row">
                  <span>기록된 작업 시간이 없습니다.</span>
                </div>
              ) : null}
            </div>
          </section>

          <section>
            <h2 className="h5 fw-bold text-dark mb-3">오늘 수행한 작업 목록</h2>
            <div className="pdf-table">
              <div className="pdf-table-header pdf-timeline-header">
                <span>시간</span>
                <span>프로젝트</span>
                <span>작업</span>
                <span className="text-end">소요 시간</span>
              </div>
              {sessionTimeline.map((item) => (
                <div className="pdf-table-row pdf-timeline-row" key={item.id}>
                  <span>{item.windowLabel}</span>
                  <span>{item.projectName}</span>
                  <span>{item.taskName}</span>
                  <span className="text-end">{item.durationLabel}</span>
                </div>
              ))}
              {sessionTimeline.length === 0 ? (
                <div className="pdf-table-row pdf-empty-row">
                  <span>오늘 기록된 작업이 없습니다.</span>
                </div>
              ) : null}
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}

export default App
