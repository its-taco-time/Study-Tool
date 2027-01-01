import fs from 'node:fs'
import path from 'node:path'
import type { Locator, Page } from '@playwright/test'
import { expect, test } from './builtApp'

const questions = JSON.parse(
  fs.readFileSync(path.resolve(import.meta.dirname, '../content/comptia-a-plus/220-1201/questions/2.1.json'), 'utf8'),
).questions as { id: string; type: string }[]

/** Opens the app on Practice at an ordering Question, as a session the learner goes on with. */
async function openOrderingQuestion(page: Page, url: string) {
  await page.goto(url)
  // The app makes its database when it first opens.
  await expect(page.getByRole('heading', { name: 'Certifications' })).toBeVisible()
  await page.evaluate(
    async (questionId) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const opening = indexedDB.open('study-tool')
        opening.addEventListener('success', () => resolve(opening.result))
        opening.addEventListener('error', () => reject(opening.error))
      })
      const transaction = db.transaction('practice', 'readwrite')
      transaction.objectStore('practice').put(
        {
          sessionId: 'browser-test',
          certificationId: 'comptia-a-plus',
          examCode: '220-1201',
          scope: { domains: [], objectives: ['2.1'] },
          questionIds: [questionId],
          position: 0,
        },
        'unfinished',
      )
      await new Promise((resolve) => transaction.addEventListener('complete', resolve))
      db.close()
    },
    questions.find((question) => question.type === 'ordering')!.id,
  )
  await page.reload()
  await page.getByRole('button', { name: 'Resume' }).click()
  const rows = page.getByRole('list', { name: 'Items' }).getByRole('listitem')
  await expect(rows.first()).toBeVisible()
  return rows
}

/** Moves one finger from the middle of `row` by `distance` pixels down the screen, after holding it still. */
async function drag(page: Page, row: Locator, distance: number, { hold }: { hold: number }) {
  const box = (await row.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  const touch = await page.context().newCDPSession(page)
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  await page.waitForTimeout(hold)
  const steps = 10
  for (let step = 1; step <= steps; step++) {
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: y + (distance * step) / steps }],
    })
    await page.waitForTimeout(20)
  }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

test('a swipe over the items scrolls the page and moves no item', async ({ page, app }) => {
  // A short screen, so that there is something to scroll.
  await page.setViewportSize({ width: 412, height: 500 })
  const rows = await openOrderingQuestion(page, app.url)
  const before = await rows.allTextContents()

  await rows.nth(1).scrollIntoViewIfNeeded()
  const scrolled = () => page.evaluate(() => window.scrollY)
  const start = await scrolled()
  await drag(page, rows.nth(1), -150, { hold: 0 })

  await expect.poll(scrolled).toBeGreaterThan(start)
  expect(await rows.allTextContents()).toEqual(before)
})

test('a press and hold, then a drag, moves an item', async ({ page, app }) => {
  const rows = await openOrderingQuestion(page, app.url)
  const textOf = async (position: number) => (await rows.nth(position).locator('span').nth(1).textContent())!
  const [first, second] = [await textOf(0), await textOf(1)]
  const height = (await rows.nth(1).boundingBox())!.y - (await rows.nth(0).boundingBox())!.y

  await drag(page, rows.nth(0), height, { hold: 400 })

  await expect(rows.nth(0)).toContainText(second)
  await expect(rows.nth(1)).toContainText(first)
})
