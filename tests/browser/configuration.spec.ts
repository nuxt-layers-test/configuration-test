import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { randomUUID } from 'node:crypto'

const group = '01900000-0000-7000-8000-000000000001'
const url = '/configuration?scope=group&groupId=' + group
const token = process.env.CONFIGURATION_TEST_TOKEN ?? ''
test('real settings journey, keyboard and accessibility', async ({ page, context }, info) => {
  expect(token).toMatch(/^[a-f0-9]{64}$/)
  await context.setExtraHTTPHeaders({ 'x-configuration-test-token': token, 'x-configuration-test-actor': 'alice' })
  await page.goto(url)
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
  await page.getByLabel('Search settings').fill('site.tagline')
  await expect(page.getByRole('heading', { level: 2, name: 'Tagline', exact: true })).toBeVisible()
  const setting = page.getByRole('listitem').filter({ has: page.getByRole('heading', { level: 2, name: 'Tagline', exact: true }) })
  const value = 'Fixture ' + randomUUID()
  await setting.getByRole('button', { name: 'Change' }).focus()
  await page.keyboard.press('Enter')
  await expect(setting.getByLabel('Tagline')).toHaveJSProperty('tagName', 'INPUT')
  await expect(setting.getByLabel('Reason')).toHaveJSProperty('tagName', 'SELECT')
  await setting.getByLabel('Reason').selectOption('update')
  await setting.getByLabel('Tagline').fill(value)
  await setting.getByRole('button', { name: 'Save' }).focus()
  await page.keyboard.press('Enter')
  await expect(setting.getByRole('status')).toHaveText('Saved.')
  await page.reload()
  await expect(setting).toContainText(value)
  await page.evaluate(dark => document.documentElement.classList.toggle('dark', dark), info.project.name === 'dark')
  await setting.getByRole('button', { name: 'Change' }).focus()
  await page.keyboard.press('Enter')
  await expect(setting.getByLabel('Tagline')).toBeVisible()
  const results = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze()
  expect(results.violations.map(v => v.id)).toEqual([])
  await setting.getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('link', { name: 'Applied change history' }).click()
  await expect(page.getByRole('heading', { name: 'Applied change history' })).toBeVisible()
  await expect(page.getByText(value, { exact: true }).first()).toBeVisible()
  const historyResults = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze()
  expect(historyResults.violations.map(v => v.id)).toEqual([])
})
