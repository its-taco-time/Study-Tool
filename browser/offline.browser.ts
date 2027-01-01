import type { Page } from '@playwright/test'
import { expect, test } from './builtApp'

/** Waits until the service worker has stored every file of the app on the device. */
async function stored(page: Page) {
  await page.evaluate(() => navigator.serviceWorker.ready)
}

test('the app opens and the learner can practise with no connection', async ({ page, context, app }) => {
  await page.goto(app.url)
  await stored(page)

  await context.setOffline(true)
  await page.reload()
  await page.getByRole('link', { name: 'CompTIA A+' }).click()
  await page.getByRole('link', { name: 'Core 1' }).click()
  await page.getByRole('link', { name: 'Practise the whole Exam' }).click()
  await expect(page.getByText(/^Question 1 of \d+$/)).toBeVisible()
})

test('a new version waits until the learner accepts it', async ({ page, app }) => {
  await page.goto(app.url)
  await stored(page)
  app.publishNewVersion()

  // The browser looks for a new version each time the app opens.
  await page.reload()
  await expect(page.getByText('Update available')).toBeVisible()
  const isWaiting = () =>
    page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting != null)
  expect(await isWaiting()).toBe(true)

  const reloaded = page.waitForEvent('load')
  await page.getByRole('button', { name: 'Update' }).click()
  await reloaded
  await expect(page.getByRole('heading', { name: 'Certifications' })).toBeVisible()
  expect(await isWaiting()).toBe(false)
  await expect(page.getByText('Update available')).toBeHidden()
})
