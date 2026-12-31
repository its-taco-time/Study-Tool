import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { loadLibrary } from '@/content/library'
import { renderApp } from './renderApp'

type User = ReturnType<typeof renderApp>['user']

const ALT = 'Diagram of a widget'

/** A 200 by 100 image. The sprocket is on the left and the flange is on the right. */
const image = { src: 'images/widget.svg', alt: ALT, width: 200, height: 100 }
const sprocket = { id: 'sprocket', text: 'Sprocket', x: 20, y: 20, width: 40, height: 40 }
const flange = { id: 'flange', text: 'Flange', x: 140, y: 20, width: 40, height: 40 }

const findSprocket = {
  id: 'hotspot-1',
  type: 'hotspot',
  objective: '1.1',
  prompt: 'Click the sprocket.',
  image,
  regions: [sprocket],
  explanation: 'The sprocket is the toothed wheel on the left.',
}

const findBoth = {
  ...findSprocket,
  id: 'hotspot-2',
  prompt: 'Click the sprocket and the flange.',
  regions: [sprocket, flange],
}

const findInScenario = {
  id: 'pbq-1',
  type: 'performance-based',
  objective: '1.1',
  prompt: 'A widget has stopped turning.',
  explanation: 'The sprocket is worn.',
  tasks: [
    { id: 'find', type: 'hotspot', prompt: 'Click the worn part.', image, regions: [sprocket] },
    { id: 'both', type: 'hotspot', prompt: 'Click the parts to replace.', image, regions: [sprocket, flange] },
  ],
}

function libraryWith(question: object) {
  const exam = {
    code: 'HOT-100',
    name: 'Hotspot Subject',
    questionLimit: 1,
    timeLimitMinutes: 90,
    passMark: 500,
    scale: { min: 100, max: 900 },
    domains: [{ number: '1.0', name: 'Parts', weighting: 100, objectives: [{ number: '1.1', text: 'Find widget parts' }] }],
  }
  return loadLibrary(
    {
      '/content/hot/certification.json': { id: 'hot', name: 'Hotspot Certification', exams: ['HOT-100'] },
      '/content/hot/HOT-100/exam.json': exam,
      '/content/hot/HOT-100/questions/1.1.json': { questions: [question] },
    },
    { '/content/hot/HOT-100/images/widget.svg': '/assets/widget-abc123.svg' },
  )
}

// The simulated DOM has no layout, so the image is given a place on screen: twice its own size, at (100, 50).
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 50, 400, 200))
})
afterEach(() => {
  vi.restoreAllMocks()
})

async function startPractice(question: { prompt: string }) {
  const app = renderApp({ library: libraryWith(question) })
  await app.user.click(await screen.findByRole('link', { name: /Hotspot Certification/ }))
  await app.user.click(await screen.findByRole('link', { name: /Hotspot Subject/ }))
  await app.user.click(await screen.findByRole('link', { name: /Parts/ }))
  await app.user.click(await screen.findByRole('link', { name: 'Practise 1.1' }))
  expect(await screen.findByText(question.prompt)).toBeInTheDocument()
  return app
}

const picture = () => screen.getByRole('button', { name: ALT })
const submitButton = () => screen.getByRole('button', { name: 'Submit answer' })
const feedback = () => screen.getByRole('region', { name: 'Feedback' })

/** On-screen places. */
const ON_SPROCKET = { clientX: 180, clientY: 130 }
const ON_FLANGE = { clientX: 420, clientY: 130 }
const ON_NEITHER = { clientX: 300, clientY: 130 }

async function press(user: User, coords: { clientX: number; clientY: number }, keys = '[MouseLeft]') {
  await user.pointer({ keys, target: picture(), coords })
}

test.each([
  ['clicks', '[MouseLeft]'],
  ['taps', '[TouchA]'],
])('learner %s the correct place on the image and earns its Point', async (_, keys) => {
  const { user } = await startPractice(findSprocket)

  expect(screen.getByRole('img', { name: ALT })).toHaveAttribute('src', '/assets/widget-abc123.svg')
  // Nothing on screen gives the place away.
  expect(screen.queryByText('Sprocket')).not.toBeInTheDocument()
  expect(submitButton()).toBeDisabled()
  await press(user, ON_SPROCKET, keys)
  await user.click(submitButton())

  expect(within(feedback()).getByText('Correct')).toBeInTheDocument()
  expect(within(feedback()).getByText('1 of 1 Point')).toBeInTheDocument()
  expect(within(feedback()).getByText('The sprocket is the toothed wheel on the left.')).toBeInTheDocument()
})

test('learner changes the place by clicking somewhere else, and sees the correct place after a wrong answer', async () => {
  const { user } = await startPractice(findSprocket)

  await press(user, ON_SPROCKET)
  await press(user, ON_NEITHER)
  await user.click(submitButton())

  expect(within(feedback()).getByText('Incorrect')).toBeInTheDocument()
  expect(within(feedback()).getByText('0 of 1 Point')).toBeInTheDocument()
  const [place] = within(within(feedback()).getByRole('list', { name: 'Correct places' })).getAllByRole('listitem')
  expect(within(place!).getByText('Sprocket')).toBeInTheDocument()
  expect(within(place!).getByText('Not found')).toBeInTheDocument()
  expect(within(feedback()).getByRole('img', { name: ALT })).toBeInTheDocument()
})

test('each region is one Part, in any order', async () => {
  const { user } = await startPractice(findBoth)

  expect(screen.getByRole('status')).toHaveTextContent('0 of 2 places marked')
  await press(user, ON_FLANGE)
  expect(screen.getByRole('status')).toHaveTextContent('1 of 2 places marked')
  expect(submitButton()).toBeDisabled()
  await press(user, ON_SPROCKET)
  await user.click(submitButton())

  expect(within(feedback()).getByText('2 of 2 Points')).toBeInTheDocument()
  expect(within(feedback()).getAllByText('Found')).toHaveLength(2)
})

test('two marks in the same region find it only once', async () => {
  const { user } = await startPractice(findBoth)

  await press(user, ON_SPROCKET)
  await press(user, { clientX: 190, clientY: 140 })
  await user.click(submitButton())

  expect(within(feedback()).getByText('1 of 2 Points')).toBeInTheDocument()
  const [first, second] = within(within(feedback()).getByRole('list', { name: 'Correct places' })).getAllByRole('listitem')
  expect(first).toHaveTextContent('Sprocket')
  expect(within(first!).getByText('Found')).toBeInTheDocument()
  expect(second).toHaveTextContent('Flange')
  expect(within(second!).getByText('Not found')).toBeInTheDocument()
})

test('learner removes a mark to put it somewhere else once every place is marked', async () => {
  const { user } = await startPractice(findBoth)

  await press(user, ON_NEITHER)
  await press(user, ON_FLANGE)
  // There is no mark left to place.
  await press(user, ON_SPROCKET)
  expect(screen.getByRole('status')).toHaveTextContent('2 of 2 places marked')
  await user.click(screen.getByRole('button', { name: 'Remove mark 1' }))
  expect(submitButton()).toBeDisabled()
  await press(user, ON_SPROCKET)
  await user.click(submitButton())

  expect(within(feedback()).getByText('2 of 2 Points')).toBeInTheDocument()
})

test('learner marks a place with the keyboard alone', async () => {
  const { user } = await startPractice(findSprocket)

  picture().focus()
  // The crosshair starts in the middle, at (100, 50). Each arrow press moves it by 2% of the image.
  await user.keyboard('{ArrowLeft>15/}{ArrowUp>5/}{Enter}')
  await user.click(submitButton())

  expect(within(feedback()).getByText('1 of 1 Point')).toBeInTheDocument()
})

test('hotspots work as Tasks, and keep their marks when the learner goes back', async () => {
  const { user } = await startPractice(findInScenario)

  await press(user, ON_SPROCKET)
  await user.click(submitButton())
  expect(screen.getByText('Click the parts to replace.')).toBeInTheDocument()
  await press(user, ON_FLANGE)
  await user.click(screen.getByRole('button', { name: 'Previous Task' }))
  await user.click(submitButton())
  expect(screen.getByRole('status')).toHaveTextContent('1 of 2 places marked')
  await press(user, ON_NEITHER)
  await user.click(submitButton())

  expect(within(feedback()).getByText('2 of 3 Points')).toBeInTheDocument()
})

test('the Mock Exam review of an unanswered hotspot shows the correct place', async () => {
  const { user } = renderApp({ library: libraryWith(findSprocket) })
  await user.click(await screen.findByRole('link', { name: /Hotspot Certification/ }))
  await user.click(await screen.findByRole('link', { name: /Hotspot Subject/ }))
  await user.click(await screen.findByRole('link', { name: 'Mock Exam' }))
  await user.click(await screen.findByRole('button', { name: 'Start Mock Exam' }))
  await user.click(screen.getByRole('button', { name: 'Review answers' }))
  await user.click(screen.getByRole('button', { name: 'Submit Mock Exam' }))
  await user.click(await screen.findByText('1. Click the sprocket.'))

  expect(within(feedback()).getByText('Sprocket')).toBeInTheDocument()
  expect(within(feedback()).queryByText('Not found')).not.toBeInTheDocument()
})

test('a double-click places one mark, not two', async () => {
  const { user } = await startPractice(findBoth)

  await press(user, ON_SPROCKET, '[MouseLeft][MouseLeft]')
  expect(screen.getByRole('status')).toHaveTextContent('1 of 2 places marked')
})

test('arrow keys with Alt are left to the browser', async () => {
  const { user } = await startPractice(findSprocket)

  picture().focus()
  await user.keyboard('{ArrowUp>5/}{Alt>}{ArrowLeft>15/}{/Alt}{Enter}')
  await user.click(submitButton())
  expect(within(feedback()).getByText('0 of 1 Point')).toBeInTheDocument()
})

test('a resumed Mock Exam keeps the marks and scores them', async () => {
  const { user, unmount } = renderApp({ library: libraryWith(findBoth) })
  await user.click(await screen.findByRole('link', { name: /Hotspot Certification/ }))
  await user.click(await screen.findByRole('link', { name: /Hotspot Subject/ }))
  await user.click(await screen.findByRole('link', { name: 'Mock Exam' }))
  await user.click(await screen.findByRole('button', { name: 'Start Mock Exam' }))
  await press(user, ON_SPROCKET)
  unmount()

  const reopened = renderApp({ library: libraryWith(findBoth) })
  await reopened.user.click(await screen.findByRole('button', { name: /Resume/ }))
  expect(await screen.findByText('1 of 2 places marked')).toBeInTheDocument()
  await press(reopened.user, ON_FLANGE)
  await reopened.user.click(screen.getByRole('button', { name: 'Review answers' }))
  await reopened.user.click(screen.getByRole('button', { name: 'Submit Mock Exam' }))

  expect(await screen.findByRole('region', { name: 'Mock Exam result' })).toHaveTextContent('2 of 2 Points')
})
