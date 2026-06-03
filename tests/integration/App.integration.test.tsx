import React from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from '../../src/App'

vi.mock('../../src/pdfReport', () => ({
  exportElementToPdf: vi.fn().mockResolvedValue(undefined),
}))

describe('App integration', () => {
  it('allows creating projects and tasks and starts tracking with summary updates', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(screen.getByLabelText('새 프로젝트 이름'), '고객사 A')
    await user.click(screen.getByRole('button', { name: '프로젝트 추가' }))

    await user.type(screen.getByLabelText('새 작업 이름'), '요구사항 분석')
    await user.selectOptions(screen.getByLabelText('연결 프로젝트'), '고객사 A')
    await user.click(screen.getByRole('button', { name: '작업 추가' }))

    const taskButton = screen.getByRole('button', { name: /요구사항 분석/ })
    await user.click(taskButton)

    expect(screen.getByRole('heading', { name: '요구사항 분석' })).toBeInTheDocument()
    expect(screen.getAllByText(/고객사 A\s*·\s*실행 중/)).toHaveLength(2)
    expect(screen.getByRole('button', { name: '일시 중지' })).toBeEnabled()

    const summarySection = screen.getByRole('heading', { name: '작업별' }).closest('section')
    expect(summarySection).not.toBeNull()
    expect(within(summarySection as HTMLElement).getByText('요구사항 분석')).toBeInTheDocument()
  })

  it('exports the PDF report when requested', async () => {
    const user = userEvent.setup()
    const pdfModule = await import('../../src/pdfReport')
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'PDF 작업 시간표 생성' }))

    expect(pdfModule.exportElementToPdf).toHaveBeenCalledTimes(1)
  })
})
