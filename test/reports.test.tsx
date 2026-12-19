import { screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { renderApp } from './renderApp'

async function answerFirstQuestionOf1_1(user: ReturnType<typeof renderApp>['user']) {
  await user.click(await screen.findByRole('link', { name: /Example Certification/ }))
  await user.click(await screen.findByRole('link', { name: /Example Exam One/ }))
  await user.click(await screen.findByRole('link', { name: /Widgets/ }))
  await user.click(await screen.findByRole('link', { name: 'Practise 1.1' }))
  await user.click(await screen.findByRole('radio', { name: 'It widgets' }))
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))
  return screen.findByRole('region', { name: 'Feedback' })
}

async function openReports(user: ReturnType<typeof renderApp>['user']) {
  await user.click(await screen.findByRole('link', { name: 'Reports' }))
  return screen.findByRole('list', { name: 'Reports' })
}

test('learner Reports a Question from Practice feedback and sees it listed after reopening the app', async () => {
  const startedAt = new Date().toISOString()
  const first = renderApp()
  const feedback = await answerFirstQuestionOf1_1(first.user)

  await first.user.click(within(feedback).getByRole('button', { name: 'Report Question' }))
  await first.user.type(within(feedback).getByRole('textbox', { name: 'Note' }), 'The wording is unclear')
  await first.user.click(within(feedback).getByRole('button', { name: 'Save Report' }))
  expect(await within(feedback).findByText('Report saved. Thank you.')).toBeInTheDocument()
  first.unmount()

  const second = renderApp()
  const list = await openReports(second.user)
  const [report] = within(list).getAllByRole('listitem')
  expect(within(report!).getByText('What does a widget do?')).toBeInTheDocument()
  expect(within(report!).getByText('exm-100-1.1-001')).toBeInTheDocument()
  expect(within(report!).getByText('The wording is unclear')).toBeInTheDocument()
  const time = within(report!).getByText((_, element) => element?.tagName === 'TIME')
  expect(time.getAttribute('datetime')! >= startedAt).toBe(true)
})

test('learner exports Reports as a file holding each Report with a globally unique ID', async () => {
  const { user } = renderApp()
  const feedback = await answerFirstQuestionOf1_1(user)
  await user.click(within(feedback).getByRole('button', { name: 'Report Question' }))
  await user.type(within(feedback).getByRole('textbox', { name: 'Note' }), 'Option B is also right')
  await user.click(within(feedback).getByRole('button', { name: 'Save Report' }))
  await within(feedback).findByText('Report saved. Thank you.')

  await user.click(within(feedback).getByRole('button', { name: 'Next Question' }))
  await user.click(await screen.findByRole('radio', { name: 'The sprocket' }))
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))
  const nextFeedback = await screen.findByRole('region', { name: 'Feedback' })
  await user.click(within(nextFeedback).getByRole('button', { name: 'Report Question' }))
  await user.type(within(nextFeedback).getByRole('textbox', { name: 'Note' }), 'Typo in the prompt')
  await user.click(within(nextFeedback).getByRole('button', { name: 'Save Report' }))
  await within(nextFeedback).findByText('Report saved. Thank you.')

  await user.click(screen.getByRole('link', { name: 'Certifications' }))
  await openReports(user)
  const exportLink = screen.getByRole('link', { name: 'Export Reports' })
  expect(exportLink.getAttribute('download')).toMatch(/^reports-.*\.json$/)

  const href = exportLink.getAttribute('href')!
  const prefix = 'data:application/json;charset=utf-8,'
  expect(href.startsWith(prefix)).toBe(true)
  const exported = JSON.parse(decodeURIComponent(href.slice(prefix.length)))
  expect(exported.reports).toEqual([
    expect.objectContaining({ questionId: 'exm-100-1.1-001', note: 'Option B is also right' }),
    expect.objectContaining({ questionId: 'exm-100-1.1-002', note: 'Typo in the prompt' }),
  ])
  const [one, two] = exported.reports
  expect(one.id).toMatch(/^[0-9a-f-]{36}$/)
  expect(two.id).toMatch(/^[0-9a-f-]{36}$/)
  expect(two.id).not.toBe(one.id)
  expect(one.reportedAt <= two.reportedAt).toBe(true)
})
