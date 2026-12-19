import { act, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { renderApp } from './renderApp'
import type { AppUpdate } from '@/pwa/appUpdate'

/** Stands in for the service worker: the test decides when a new version has downloaded. */
function fakeAppUpdate() {
  const listeners = new Set<() => void>()
  let applied = 0
  const update: AppUpdate = {
    onReady(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    apply() {
      applied++
    },
  }
  return {
    update,
    downloadNewVersion: () => act(() => listeners.forEach((listener) => listener())),
    timesApplied: () => applied,
  }
}

test('the update prompt appears only once a new version has downloaded', async () => {
  const sw = fakeAppUpdate()
  renderApp({ update: sw.update })
  await screen.findByRole('link', { name: /Example Certification/ })
  expect(screen.queryByText('Update available')).not.toBeInTheDocument()

  sw.downloadNewVersion()

  expect(await screen.findByText('Update available')).toBeInTheDocument()
  expect(sw.timesApplied()).toBe(0)
})

test('the update applies only when the learner accepts it', async () => {
  const sw = fakeAppUpdate()
  const { user } = renderApp({ update: sw.update })
  sw.downloadNewVersion()

  await user.click(await screen.findByRole('button', { name: 'Update' }))

  expect(sw.timesApplied()).toBe(1)
})

test('the learner can put the update off and keep studying on the current version', async () => {
  const sw = fakeAppUpdate()
  const { user } = renderApp({ update: sw.update })
  sw.downloadNewVersion()

  await user.click(await screen.findByRole('button', { name: 'Later' }))

  expect(screen.queryByText('Update available')).not.toBeInTheDocument()
  expect(sw.timesApplied()).toBe(0)
})
