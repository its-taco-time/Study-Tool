import { act, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import indexHtml from '../index.html?raw'
import { setDeviceToDark } from './deviceTheme'
import { renderApp } from './renderApp'

const page = document.documentElement

test('the app is light or dark as the device is, and follows a change while it is open', async () => {
  setDeviceToDark(true)
  renderApp()
  expect(await screen.findByRole('radio', { name: 'System' })).toBeChecked()
  expect(page).toHaveClass('dark')

  act(() => setDeviceToDark(false))
  expect(page).not.toHaveClass('dark')
})

test('a chosen theme wins over the device, and is kept when the app is opened again', async () => {
  const { user, unmount } = renderApp()
  await user.click(await screen.findByRole('radio', { name: 'Dark' }))
  expect(page).toHaveClass('dark')

  unmount()
  renderApp()
  expect(await screen.findByRole('radio', { name: 'Dark' })).toBeChecked()
  expect(page).toHaveClass('dark')

  await user.click(screen.getByRole('radio', { name: 'Light' }))
  act(() => setDeviceToDark(true))
  expect(page).not.toHaveClass('dark')

  await user.click(screen.getByRole('radio', { name: 'System' }))
  expect(page).toHaveClass('dark')
})

test('the theme can still be changed when the browser blocks storage', async () => {
  const blocked = () => {
    throw new DOMException('Blocked', 'SecurityError')
  }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
  try {
    const { user } = renderApp()
    await user.click(await screen.findByRole('radio', { name: 'Dark' }))
    expect(page).toHaveClass('dark')
  } finally {
    vi.restoreAllMocks()
  }
})

test.each([
  { chosen: 'System', device: 'dark', shown: 'dark' },
  { chosen: 'System', device: 'light', shown: 'light' },
  { chosen: 'Dark', device: 'light', shown: 'dark' },
  { chosen: 'Light', device: 'dark', shown: 'light' },
])('with $chosen chosen on a $device device, the page is $shown before the app has loaded', async ({ chosen, device, shown }) => {
  const { user, unmount } = renderApp()
  await user.click(await screen.findByRole('radio', { name: chosen }))
  unmount()
  setDeviceToDark(device === 'dark')
  // The opposite of what is expected, so that only the page's own script can put it right.
  page.classList.toggle('dark', shown === 'light')

  const script = new DOMParser().parseFromString(indexHtml, 'text/html').querySelector('head script')
  new Function(script?.textContent ?? '')()

  expect(page.classList.contains('dark')).toBe(shown === 'dark')
})
