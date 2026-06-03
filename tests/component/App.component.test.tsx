import React from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from '../../src/App'

vi.mock('../../src/pdfReport', () => ({
  exportElementToPdf: vi.fn().mockResolvedValue(undefined),
}))

describe('App component', () => {
  it('renders dashboard summary and PDF action', () => {
    render(<App />)

    expect(screen.getByRole('heading', { name: '업무 타이머' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'PDF 작업 시간표 생성' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '프로젝트 관리' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '오늘의 합계' })).toBeInTheDocument()
  })

  it('shows disabled current task controls when nothing is active', () => {
    render(<App />)

    expect(screen.getByRole('button', { name: '일시 중지' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '재개' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '종료' })).toBeDisabled()
  })
})
