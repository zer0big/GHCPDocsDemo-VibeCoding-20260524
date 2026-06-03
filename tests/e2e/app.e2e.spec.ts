import { expect, test } from '@playwright/test'

test('tracks work and shows daily summaries', async ({ page }) => {
  await page.goto('/')

  await page.getByLabel('새 프로젝트 이름').fill('고객사 A')
  await page.getByRole('button', { name: '프로젝트 추가' }).click()

  await page.getByLabel('새 작업 이름').fill('개발')
  await page.getByLabel('연결 프로젝트').selectOption({ label: '고객사 A' })
  await page.getByRole('button', { name: '작업 추가' }).click()

  await page.getByRole('button', { name: /개발/ }).click()

  await expect(page.getByRole('heading', { name: '개발' })).toBeVisible()
  await expect(page.getByText('고객사 A · 실행 중').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'PDF 작업 시간표 생성' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '오늘의 합계' })).toBeVisible()
})