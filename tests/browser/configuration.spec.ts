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
  await expect(page.getByRole('heading', { level: 1, name: 'Configuration' })).toBeVisible()
  await page.getByLabel('Search settings').fill('site.tagline')
  await expect(page.getByRole('heading', { level: 2, name: 'Tagline', exact: true })).toBeVisible()
  const setting = page.getByRole('listitem').filter({ has: page.getByRole('heading', { level: 2, name: 'Tagline', exact: true }) })
  const value = 'Fixture ' + randomUUID()
  await setting.getByRole('button', { name: 'Change' }).focus()
  await page.keyboard.press('Enter')
  await expect(setting.getByRole('textbox', { name: 'Tagline', exact: true })).toHaveJSProperty('tagName', 'INPUT')
  await expect(setting.getByLabel('Reason')).toHaveJSProperty('tagName', 'SELECT')
  await setting.getByLabel('Reason').selectOption('update')
  await setting.getByRole('textbox', { name: 'Tagline', exact: true }).fill(value)
  await setting.getByRole('button', { name: 'Save' }).focus()
  await page.keyboard.press('Enter')
  await expect(setting.getByRole('status')).toHaveText('Saved.')
  await page.reload()
  await expect(setting).toContainText(value)
  await page.evaluate(dark => document.documentElement.classList.toggle('dark', dark), info.project.name === 'dark')
  await setting.getByRole('button', { name: 'Change' }).focus()
  await page.keyboard.press('Enter')
  await expect(setting.getByRole('textbox', { name: 'Tagline', exact: true })).toBeVisible()
  const results = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze()
  expect(results.violations.map(v => v.id)).toEqual([])
  await setting.getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('link', { name: /Applied change history/ }).click()
  await expect(page.getByRole('heading', { name: 'Applied change history' })).toBeVisible()
  await expect(page.getByText(value, { exact: true }).first()).toBeVisible()
  const historyResults = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze()
  expect(historyResults.violations.map(v => v.id)).toEqual([])
})


const tags = ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']
async function accessible(page: import('@playwright/test').Page) {
  const result = await new AxeBuilder({ page }).withTags(tags).analyze()
  expect(result.violations.map(v => v.id)).toEqual([])
}
async function noOverflow(page: import('@playwright/test').Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true)
}
const dimensions = [[320, 640], [390, 844], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]] as const

test.describe('adaptive Configuration workspace', () => {
  test.use({ hasTouch: true })

  test('container reflow, category navigation, touch, keyboard and cancellation', async ({ page, context }, info) => {
    test.setTimeout(120000)
    await context.setExtraHTTPHeaders({ 'x-configuration-test-token': token, 'x-configuration-test-actor': 'alice' })
    await page.goto(url)
    await page.evaluate(dark => document.documentElement.classList.toggle('dark', dark), info.project.name === 'dark')
    await expect(page.getByRole('heading', { level: 1, name: 'Configuration' })).toBeVisible()
    const search = page.getByRole('searchbox', { name: 'Search settings' })
    const nav = page.getByRole('navigation', { name: 'Setting categories' })
    const compact = nav.getByRole('combobox', { name: 'Setting categories' })
    const setting = page.getByRole('listitem').filter({ has: page.getByRole('heading', { level: 2, name: 'Tagline', exact: true }) })
    const edit = setting.getByRole('button', { name: 'Change', exact: true })
    await expect(setting).toBeVisible()
    await expect(page.getByRole('heading', { level: 2, name: 'Logo', exact: true })).toBeHidden()
    for (const [width, height] of dimensions) {
      await page.setViewportSize({ width, height })
      await expect(nav).toBeVisible()
      const workspace = page.locator('[class~="@container/workspace"]').first()
      await expect(workspace).toBeVisible()
      const actualWidth = (await workspace.boundingBox())!.width
      const rootFontSize = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))
      const navigation = page.getByRole('navigation', { name: 'Configuration navigation' })
      const settingsLink = navigation.getByRole('link', { name: 'Settings', exact: true })
      await expect(settingsLink).toHaveAttribute('aria-current', 'page')
      await expect(navigation.getByRole('link')).toHaveCount(3)
      for (const link of await navigation.getByRole('link').all()) {
        const target = (await link.boundingBox())!
        expect(target.height).toBeGreaterThanOrEqual(44)
        expect(target.width).toBeGreaterThanOrEqual(44)
        expect(await link.evaluate(el => getComputedStyle(el).textDecorationLine)).toBe('none')
      }
      const navigationBox = (await navigation.boundingBox())!
      const searchBox = (await search.boundingBox())!
      expect(searchBox.width).toBeGreaterThanOrEqual(actualWidth - 2)
      expect(searchBox.y).toBeGreaterThanOrEqual(navigationBox.y + navigationBox.height)
      if (actualWidth >= 48 * await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))) {
        await expect(compact).toBeHidden()
        await nav.getByRole('button', { name: /^Appearance \(/ }).click()
      } else {
        await expect(compact).toBeVisible()
        await compact.selectOption('appearance')
      }
      await expect(page.getByRole('heading', { level: 2, name: 'Logo', exact: true })).toBeVisible()
      await expect(setting).toBeHidden()
      await search.fill('site.tagline')
      await expect(setting).toBeVisible()
      await noOverflow(page)
      const target = (await edit.boundingBox())!
      expect(target.height).toBeGreaterThanOrEqual(44)
      expect(target.width).toBeGreaterThanOrEqual(44)
      if (width <= 390) await edit.tap()
      else { await edit.focus(); await page.keyboard.press('Enter') }
      const input = setting.getByRole('textbox', { name: 'Tagline', exact: true })
      await expect(input).toBeFocused()
      expect((await setting.getByRole('form', { name: 'Change Tagline' }).boundingBox())!.width).toBeLessThanOrEqual(44 * rootFontSize + 1)
      const original = await input.inputValue()
      await input.fill('Unsubmitted responsive draft')
      await noOverflow(page)
      if ([320, 768, 1440].includes(width)) await accessible(page)
      await setting.getByRole('button', { name: 'Cancel', exact: true }).click()
      await expect(edit).toBeFocused()
      await edit.click()
      await expect(input).toHaveValue(original)
      await setting.getByRole('button', { name: 'Cancel', exact: true }).click()
      await search.clear()
      await expect(setting).toBeHidden()
    }
    // Prove the component adapts to a constrained host even with a desktop viewport.
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.locator('main').evaluate(el => { el.style.maxWidth = '480px' })
    await expect(compact).toBeVisible()
    await compact.selectOption('general')
    await expect(setting).toBeVisible()
    await noOverflow(page)
    await accessible(page)
  })

  test('phone approval, searchable history and rollback review retain governance', async ({ page, context }, info) => {
    test.setTimeout(90000)
    const identify = (actor: string) => context.setExtraHTTPHeaders({ 'x-configuration-test-token': token, 'x-configuration-test-actor': actor })
    await identify('alice')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(url)
    const mode = () => page.evaluate(dark => document.documentElement.classList.toggle('dark', dark), info.project.name === 'dark')
    await mode()
    await page.getByRole('searchbox', { name: 'Search settings' }).fill('organisation.legal-name')
    const setting = page.getByRole('listitem').filter({ has: page.getByRole('heading', { level: 2, name: 'Legal name', exact: true }) })
    const value = 'Mobile approval ' + randomUUID()
    await setting.getByRole('button', { name: 'Change' }).tap()
    await setting.getByRole('textbox', { name: 'Legal name', exact: true }).fill(value)
    await setting.getByRole('button', { name: 'Save' }).tap()
    await expect(setting.getByRole('status')).toContainText('Sent for approval')
    await page.getByRole('link', { name: /Changes awaiting a decision/ }).click()
    await mode()
    const request = page.getByRole('article', { name: 'Legal name' }).filter({ hasText: value })
    await expect(request).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Configuration navigation' }).getByRole('link', { name: /Changes awaiting a decision/ })).toHaveAttribute('aria-current', 'page')
    await expect(request.getByRole('button', { name: 'Approve' })).toHaveCount(0)
    await expect(request.getByRole('button', { name: 'Withdraw' })).toBeVisible()
    await noOverflow(page)
    await accessible(page)
    await identify('bob')
    await page.reload()
    await mode()
    await request.getByRole('button', { name: 'Approve' }).tap()
    await expect(page.getByRole('status').filter({ hasText: 'Approved and applied.' })).toBeVisible()
    await page.getByRole('link', { name: /Applied change history/ }).click()
    await mode()
    const historyNavigation = page.getByRole('navigation', { name: 'Configuration navigation' })
    await expect(historyNavigation.getByRole('link', { name: /Applied change history/ })).toHaveAttribute('aria-current', 'page')
    const search = page.getByRole('searchbox', { name: 'Search history' })
    await search.fill('no-such-setting-xyz')
    await expect(page.getByText('No history entries match your search.')).toBeVisible()
    await search.fill('organisation.legal-name')
    const item = page.getByRole('listitem').filter({ hasText: value }).first()
    const review = item.getByRole('button', { name: 'Review rollback' })
    await review.tap()
    await expect(page.getByRole('heading', { name: 'Review rollback — Legal name' })).toBeVisible()
    await expect(page.getByLabel('Reference (optional)')).toBeFocused()
    await noOverflow(page)
    await accessible(page)
    await page.getByRole('button', { name: 'Cancel', exact: true }).tap()
    await expect(review).toBeFocused()
    await expect(page.getByRole('heading', { name: 'Review rollback — Legal name' })).toHaveCount(0)
    await historyNavigation.getByRole('link', { name: 'Settings', exact: true }).tap()
    await expect(page).toHaveURL(new RegExp('groupId=' + group))
    await expect(page.getByRole('navigation', { name: 'Configuration navigation' }).getByRole('link', { name: 'Settings', exact: true })).toHaveAttribute('aria-current', 'page')
  })
})
