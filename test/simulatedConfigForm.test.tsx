import { screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { Exam, Library } from '@/content/library'
import type { PerformanceBasedQuestion, Question, SimulatedConfigForm } from '@/content/questions'
import { openLearnerStore } from '@/storage/learnerStore'
import { renderApp } from './renderApp'

type User = ReturnType<typeof renderApp>['user']

/** Four scored settings, one of which (guest access) is already correct. The channel is not scored. */
const wirelessForm: SimulatedConfigForm = {
  id: 'form-1',
  type: 'simulated-config-form',
  prompt: 'Secure the wireless network.',
  title: 'Wireless settings',
  fields: [
    { id: 'ssid', type: 'text', label: 'Network name', initial: 'default' },
    {
      id: 'security',
      type: 'dropdown',
      label: 'Security mode',
      options: [
        { id: 'open', text: 'Open' },
        { id: 'wep', text: 'WEP' },
        { id: 'wpa3', text: 'WPA3-Personal' },
      ],
      initial: 'open',
    },
    {
      id: 'channel',
      type: 'dropdown',
      label: 'Channel',
      options: [
        { id: '1', text: 'Channel 1' },
        { id: '6', text: 'Channel 6' },
      ],
    },
    { id: 'wps', type: 'toggle', label: 'WPS', initial: true },
    { id: 'guest', type: 'toggle', label: 'Guest access' },
  ],
  answer: [
    { field: 'ssid', value: 'Office' },
    { field: 'security', value: 'wpa3' },
    { field: 'wps', value: false },
    { field: 'guest', value: false },
  ],
}

const wirelessQuestion: Question = {
  ...wirelessForm,
  objective: '1.1',
  explanation: 'WPA3 is the strongest mode, and WPS can be brute-forced.',
}

const scenario: PerformanceBasedQuestion = {
  id: 'pbq-1',
  objective: '1.1',
  type: 'performance-based',
  prompt: 'A small office has a new router.',
  explanation: 'Secure the router, then test it.',
  tasks: [
    { ...wirelessForm, id: 'secure' },
    {
      id: 'next',
      type: 'single-answer-choice',
      prompt: 'What do you do next?',
      options: [
        { id: 'test', text: 'Test the connection' },
        { id: 'leave', text: 'Leave', explanation: 'The work is not proved yet.' },
      ],
      answer: 'test',
    },
  ],
}

function libraryWith(question: Question): Library {
  const exam: Exam = {
    code: 'CFG-100',
    name: 'Router Subject',
    questionLimit: 1,
    timeLimitMinutes: 90,
    passMark: 500,
    scale: { min: 100, max: 900 },
    domains: [
      {
        number: '1.0',
        name: 'Routers',
        weighting: 100,
        objectives: [{ number: '1.1', text: 'Set up routers', questions: [question] }],
      },
    ],
  }
  return { certifications: [{ id: 'router', name: 'Router Certification', exams: [exam] }] }
}

async function openExam(user: User) {
  await user.click(await screen.findByRole('link', { name: /Router Certification/ }))
  await user.click(await screen.findByRole('link', { name: /Router Subject/ }))
}

async function startPractice(question: Question = wirelessQuestion) {
  const app = renderApp({ library: libraryWith(question) })
  await openExam(app.user)
  await app.user.click(await screen.findByRole('link', { name: /Routers/ }))
  await app.user.click(await screen.findByRole('link', { name: 'Practise 1.1' }))
  expect(await screen.findByText(question.prompt)).toBeInTheDocument()
  return app
}

async function startMockExam(user: User) {
  await openExam(user)
  await user.click(await screen.findByRole('link', { name: 'Mock Exam' }))
  await user.click(await screen.findByRole('button', { name: 'Start Mock Exam' }))
}

const networkName = () => screen.getByRole('textbox', { name: 'Network name' })
const securityMode = () => screen.getByRole('combobox', { name: 'Security mode' })
const wps = () => screen.getByRole('switch', { name: 'WPS' })
const submit = (user: User) => user.click(screen.getByRole('button', { name: 'Submit answer' }))

async function type(user: User, name: string) {
  await user.clear(networkName())
  await user.type(networkName(), name)
}

/** The feedback on one setting. */
function setting(label: string) {
  const settings = within(screen.getByRole('list', { name: 'Settings' }))
  return within(settings.getByText(label).closest('li')!)
}

test('the form starts with the settings in the content, and every correct setting earns a Point', async () => {
  const { user } = await startPractice()

  const form = within(screen.getByRole('group', { name: 'Wireless settings' }))
  expect(form.getByRole('textbox', { name: 'Network name' })).toHaveValue('default')
  expect(form.getByRole('combobox', { name: 'Security mode' })).toHaveDisplayValue('Open')
  expect(form.getByRole('combobox', { name: 'Channel' })).toHaveDisplayValue('Select…')
  expect(form.getByRole('switch', { name: 'WPS' })).toBeChecked()
  expect(form.getByRole('switch', { name: 'Guest access' })).not.toBeChecked()

  await type(user, 'Office')
  await user.selectOptions(securityMode(), 'WPA3-Personal')
  await user.click(wps())
  await submit(user)

  const feedback = within(screen.getByRole('region', { name: 'Feedback' }))
  expect(feedback.getByText('Correct')).toBeInTheDocument()
  expect(feedback.getByText('4 of 4 Points')).toBeInTheDocument()
  expect(feedback.getByText('WPA3 is the strongest mode, and WPS can be brute-forced.')).toBeInTheDocument()
})

test('each scored setting is one Part, and the learner sees the right value for each wrong one', async () => {
  const { user, unmount } = await startPractice()

  await user.clear(networkName())
  await user.selectOptions(securityMode(), 'WEP')
  await submit(user)

  const feedback = within(screen.getByRole('region', { name: 'Feedback' }))
  expect(feedback.getByText('Incorrect')).toBeInTheDocument()
  expect(feedback.getByText('1 of 4 Points')).toBeInTheDocument()
  expect(setting('Network name').getByText('Your answer: Nothing')).toBeInTheDocument()
  expect(setting('Network name').getByText('Correct answer: Office')).toBeInTheDocument()
  expect(setting('Security mode').getByText('Your answer: WEP')).toBeInTheDocument()
  expect(setting('Security mode').getByText('Correct answer: WPA3-Personal')).toBeInTheDocument()
  expect(setting('WPS').getByText('Your answer: On')).toBeInTheDocument()
  expect(setting('WPS').getByText('Correct answer: Off')).toBeInTheDocument()
  expect(setting('Guest access').getByText('Off')).toBeInTheDocument()
  expect(setting('Guest access').getByText('Correct setting')).toBeInTheDocument()
  // The channel earns no Point, so the feedback leaves it out.
  expect(feedback.queryByText('Channel')).not.toBeInTheDocument()
  unmount()

  expect(await openLearnerStore().attempts()).toEqual([
    expect.objectContaining({ questionId: 'form-1', pointsEarned: 1, pointsAvailable: 4 }),
  ])
})

test('typed text must match exactly, apart from spaces around it', async () => {
  const { user, unmount } = await startPractice()
  await type(user, '  Office ')
  await submit(user)
  expect(setting('Network name').getByText('Correct setting')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Finish Practice' }))
  unmount()

  const again = await startPractice()
  await type(again.user, 'office')
  await submit(again.user)
  expect(setting('Network name').getByText('Your answer: office')).toBeInTheDocument()
})

test('Enter in a field does not submit a half-finished form', async () => {
  const { user } = await startPractice()

  await type(user, 'Office{Enter}')
  wps().focus()
  await user.keyboard('{Enter}')

  expect(screen.queryByRole('region', { name: 'Feedback' })).not.toBeInTheDocument()
  expect(networkName()).toHaveValue('Office')
})

test('the learner fills in the form with the keyboard alone', async () => {
  const { user } = await startPractice()

  networkName().focus()
  await user.tab()
  expect(securityMode()).toHaveFocus()
  await user.tab()
  await user.tab()
  expect(wps()).toHaveFocus()
  await user.keyboard(' ')
  expect(wps()).not.toBeChecked()
  await user.tab()
  await user.tab()
  await user.keyboard('{Enter}')

  expect(screen.getByRole('region', { name: 'Feedback' })).toBeInTheDocument()
  expect(setting('WPS').getByText('Correct setting')).toBeInTheDocument()
})

test('a config form works as a Task, and going back to it shows what the learner set', async () => {
  const { user } = await startPractice(scenario)

  expect(screen.getByText('Task 1 of 2')).toBeInTheDocument()
  await type(user, 'Office')
  await user.selectOptions(securityMode(), 'WEP')
  await user.click(wps())
  await submit(user)
  await user.click(screen.getByRole('button', { name: 'Previous Task' }))
  expect(networkName()).toHaveValue('Office')
  expect(securityMode()).toHaveDisplayValue('WEP')
  expect(wps()).not.toBeChecked()
  await submit(user)
  await user.click(screen.getByRole('radio', { name: 'Test the connection' }))
  await submit(user)

  expect(within(screen.getByRole('region', { name: 'Feedback' })).getByText('4 of 5 Points')).toBeInTheDocument()
  const task = within(screen.getByRole('region', { name: 'Task 1: Secure the wireless network.' }))
  expect(task.getByText('3 of 4 Points')).toBeInTheDocument()
})

test('a resumed Mock Exam keeps the settings, and the result counts them', async () => {
  const library = libraryWith(wirelessQuestion)
  const { user, unmount } = renderApp({ library })
  await startMockExam(user)
  await type(user, 'Office')
  await user.click(wps())
  unmount()

  const reopened = renderApp({ library })
  await reopened.user.click(await screen.findByRole('button', { name: /Resume/ }))
  expect(await screen.findByRole('textbox', { name: 'Network name' })).toHaveValue('Office')
  expect(wps()).not.toBeChecked()
  await submit(reopened.user)
  await reopened.user.click(screen.getByRole('button', { name: 'Submit Mock Exam' }))

  expect(await screen.findByRole('region', { name: 'Mock Exam result' })).toHaveTextContent('3 of 4 Points')
})

test('the review of an unanswered config form shows only the answer key', async () => {
  const { user } = renderApp({ library: libraryWith(wirelessQuestion) })
  await startMockExam(user)
  await user.click(screen.getByRole('button', { name: 'Review answers' }))
  await user.click(screen.getByRole('button', { name: 'Submit Mock Exam' }))
  await user.click(await screen.findByText('1. Secure the wireless network.'))

  const feedback = within(screen.getByRole('region', { name: 'Feedback' }))
  expect(feedback.getByText('0 of 4 Points')).toBeInTheDocument()
  expect(setting('Security mode').getByText('Correct answer: WPA3-Personal')).toBeInTheDocument()
  expect(setting('Guest access').getByText('Correct answer: Off')).toBeInTheDocument()
  expect(feedback.queryByText(/Your answer/)).not.toBeInTheDocument()
})

test('feedback makes sense when an update has added a scored field since the learner answered', async () => {
  const { user, unmount } = await startPractice()
  await submit(user)
  unmount()

  const updated: Question = {
    ...wirelessQuestion,
    fields: [...wirelessForm.fields, { id: 'remote', type: 'toggle', label: 'Remote management' }],
    answer: [...wirelessForm.answer, { field: 'remote', value: false }],
  }
  const reopened = renderApp({ library: libraryWith(updated) })
  await reopened.user.click(await screen.findByRole('button', { name: /Resume/ }))

  expect(await screen.findByText('Remote management')).toBeInTheDocument()
  expect(setting('Remote management').getByText('Your answer: Nothing')).toBeInTheDocument()
  expect(setting('Remote management').getByText('Correct answer: Off')).toBeInTheDocument()
})
