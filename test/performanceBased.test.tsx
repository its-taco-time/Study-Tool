import { screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { Exam, Library } from '@/content/library'
import type { PerformanceBasedQuestion, Question } from '@/content/questions'
import { openLearnerStore } from '@/storage/learnerStore'
import { renderApp } from './renderApp'

type User = ReturnType<typeof renderApp>['user']

const SCENARIO = 'A customer brings in a widget that has stopped turning.'

/** Three Tasks, worth 1, 2 and 3 Points. */
const brokenWidget: PerformanceBasedQuestion = {
  id: 'pbq-1',
  objective: '1.1',
  type: 'performance-based',
  prompt: SCENARIO,
  explanation: 'A widget with a worn sprocket cannot turn until the sprocket is replaced.',
  tasks: [
    {
      id: 'diagnose',
      type: 'single-answer-choice',
      prompt: 'Which part has failed?',
      options: [
        { id: 'sprocket', text: 'The sprocket' },
        { id: 'flange', text: 'The flange', explanation: 'The flange only holds the widget together.' },
      ],
      answer: 'sprocket',
    },
    {
      id: 'tools',
      type: 'multiple-answer-choice',
      prompt: 'Which tools do you need?',
      choose: 2,
      options: [
        { id: 'wrench', text: 'A wrench' },
        { id: 'clamp', text: 'A clamp' },
        { id: 'hammer', text: 'A hammer', explanation: 'A hammer would dent the widget.' },
      ],
      answer: ['wrench', 'clamp'],
    },
    {
      id: 'repair',
      type: 'ordering',
      prompt: 'Put the repair steps in order.',
      items: [
        { id: 'fit', text: 'Fit the new sprocket' },
        { id: 'remove', text: 'Remove the old sprocket' },
        { id: 'test', text: 'Test the widget' },
      ],
      answer: ['remove', 'fit', 'test'],
    },
  ],
}

function choice(number: number): Question {
  return {
    id: `choice-${number}`,
    objective: '1.1',
    type: 'single-answer-choice',
    prompt: `Choice question ${number}`,
    explanation: 'The right one is right.',
    options: [
      { id: 'right', text: 'Right' },
      { id: 'wrong', text: 'Wrong', explanation: 'It is wrong.' },
    ],
    answer: 'right',
  }
}

function libraryWith(questions: Question[]): Library {
  const exam: Exam = {
    code: 'PBQ-100',
    name: 'Repair Subject',
    questionLimit: questions.length,
    timeLimitMinutes: 90,
    passMark: 500,
    scale: { min: 100, max: 900 },
    domains: [
      { number: '1.0', name: 'Repairs', weighting: 100, objectives: [{ number: '1.1', text: 'Repair widgets', questions }] },
    ],
  }
  return { certifications: [{ id: 'repair', name: 'Repair Certification', exams: [exam] }] }
}

async function openExam(user: User) {
  await user.click(await screen.findByRole('link', { name: /Repair Certification/ }))
  await user.click(await screen.findByRole('link', { name: /Repair Subject/ }))
}

async function startPractice(questions: Question[] = [brokenWidget]) {
  const app = renderApp({ library: libraryWith(questions) })
  await openExam(app.user)
  await app.user.click(await screen.findByRole('link', { name: /Repairs/ }))
  await app.user.click(await screen.findByRole('link', { name: 'Practise 1.1' }))
  expect(await screen.findByText(SCENARIO)).toBeInTheDocument()
  return app
}

const submit = (user: User) => user.click(screen.getByRole('button', { name: 'Submit answer' }))

/** Earns 1 of 1, then 1 of 2, then 1 of 3 Points. */
async function answerTasks(user: User) {
  await user.click(screen.getByRole('radio', { name: 'The sprocket' }))
  await submit(user)
  await user.click(screen.getByRole('checkbox', { name: 'A wrench' }))
  await user.click(screen.getByRole('checkbox', { name: 'A hammer' }))
  await submit(user)
  await submit(user)
}

test('the learner sees the scenario and works through each Task in turn', async () => {
  const { user } = await startPractice()

  expect(screen.getByText('Task 1 of 3')).toBeInTheDocument()
  expect(screen.getByText('Which part has failed?')).toBeInTheDocument()
  expect(screen.queryByText('Which tools do you need?')).not.toBeInTheDocument()
  await user.click(screen.getByRole('radio', { name: 'The sprocket' }))
  await submit(user)

  // The scenario stays on screen, and there is no feedback until every Task is answered.
  expect(screen.getByText(SCENARIO)).toBeInTheDocument()
  expect(screen.getByText('Task 2 of 3')).toBeInTheDocument()
  expect(screen.getByText('Which tools do you need?')).toBeInTheDocument()
  expect(screen.queryByText('Which part has failed?')).not.toBeInTheDocument()
  expect(screen.queryByRole('region', { name: 'Feedback' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('checkbox', { name: 'A wrench' }))
  await user.click(screen.getByRole('checkbox', { name: 'A clamp' }))
  await submit(user)

  expect(screen.getByText('Task 3 of 3')).toBeInTheDocument()
  expect(screen.getByText('Put the repair steps in order.')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Move Remove the old sprocket up' }))
  await submit(user)

  const feedback = screen.getByRole('region', { name: 'Feedback' })
  expect(within(feedback).getByText('Correct')).toBeInTheDocument()
  expect(within(feedback).getByText('6 of 6 Points')).toBeInTheDocument()
})

test('Points are the total of all the Tasks\' Parts, and the feedback goes through each Task', async () => {
  const { user, unmount } = await startPractice()
  await answerTasks(user)

  const feedback = screen.getByRole('region', { name: 'Feedback' })
  expect(within(feedback).getByText('Incorrect')).toBeInTheDocument()
  expect(within(feedback).getByText('3 of 6 Points')).toBeInTheDocument()

  const diagnose = within(feedback).getByRole('region', { name: 'Task 1: Which part has failed?' })
  expect(within(diagnose).getByText('1 of 1 Point')).toBeInTheDocument()
  expect(within(diagnose).getByText('The flange only holds the widget together.')).toBeInTheDocument()

  const tools = within(feedback).getByRole('region', { name: 'Task 2: Which tools do you need?' })
  expect(within(tools).getByText('1 of 2 Points')).toBeInTheDocument()
  expect(within(tools).getByText('A hammer would dent the widget.')).toBeInTheDocument()

  const repair = within(feedback).getByRole('region', { name: 'Task 3: Put the repair steps in order.' })
  expect(within(repair).getByText('1 of 3 Points')).toBeInTheDocument()
  expect(within(repair).getByText('Correct answer: Remove the old sprocket')).toBeInTheDocument()

  expect(
    within(feedback).getByText('A widget with a worn sprocket cannot turn until the sprocket is replaced.'),
  ).toBeInTheDocument()
  unmount()

  // One Attempt for the whole Question, not one for each Task.
  expect(await openLearnerStore().attempts()).toEqual([
    expect.objectContaining({ questionId: 'pbq-1', pointsEarned: 3, pointsAvailable: 6 }),
  ])
})

test('Performance-Based Questions come first in a Mock Exam', async () => {
  // Shuffled, the two would come first by chance only once in 45 times.
  const second: PerformanceBasedQuestion = { ...brokenWidget, id: 'pbq-2' }
  const choices = Array.from({ length: 8 }, (_, index) => choice(index + 1))
  const { user } = renderApp({ library: libraryWith([...choices.slice(0, 4), brokenWidget, ...choices.slice(4), second]) })
  await openExam(user)
  await user.click(await screen.findByRole('link', { name: 'Mock Exam' }))
  await user.click(await screen.findByRole('button', { name: 'Start Mock Exam' }))

  for (const number of [1, 2]) {
    expect(screen.getByText(`Question ${number} of 10`)).toBeInTheDocument()
    expect(screen.getByText(SCENARIO)).toBeInTheDocument()
    await answerTasks(user)
  }
  for (let number = 3; number <= 10; number++) {
    expect(screen.getByText(`Question ${number} of 10`)).toBeInTheDocument()
    expect(screen.getByText(/^Choice question \d$/)).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'Right' }))
    await submit(user)
  }

  await user.click(screen.getByRole('button', { name: 'Submit Mock Exam' }))

  // 3 of 6 Points for each Performance-Based Question, and 8 of 8 for the rest.
  expect(await screen.findByRole('region', { name: 'Mock Exam result' })).toHaveTextContent('14 of 20 Points')
})

test('the learner can go back to an earlier Task and change its answer before submitting', async () => {
  const { user } = await startPractice()
  expect(screen.queryByRole('button', { name: 'Previous Task' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('radio', { name: 'The flange' }))
  await submit(user)
  await user.click(screen.getByRole('checkbox', { name: 'A wrench' }))
  await user.click(screen.getByRole('button', { name: 'Previous Task' }))

  expect(screen.getByText('Task 1 of 3')).toBeInTheDocument()
  expect(screen.getByRole('radio', { name: 'The flange' })).toBeChecked()
  await user.click(screen.getByRole('radio', { name: 'The sprocket' }))
  await submit(user)

  // What the learner had already given for the second Task is still there.
  expect(screen.getByRole('checkbox', { name: 'A wrench' })).toBeChecked()
  await user.click(screen.getByRole('checkbox', { name: 'A clamp' }))
  await submit(user)
  await submit(user)

  expect(within(screen.getByRole('region', { name: 'Feedback' })).getByText('4 of 6 Points')).toBeInTheDocument()
})

test('a part-way answer is kept when the learner moves around a Mock Exam, and counts as unanswered', async () => {
  const { user } = renderApp({ library: libraryWith([brokenWidget, choice(1)]) })
  await openExam(user)
  await user.click(await screen.findByRole('link', { name: 'Mock Exam' }))
  await user.click(await screen.findByRole('button', { name: 'Start Mock Exam' }))

  await user.click(screen.getByRole('radio', { name: 'The sprocket' }))
  await submit(user)
  await user.click(screen.getByRole('checkbox', { name: 'A wrench' }))
  await user.click(screen.getByRole('button', { name: 'Question 2, unanswered' }))
  await user.click(screen.getByRole('button', { name: 'Question 1, unanswered' }))

  // The learner comes back to the first Task that still needs an answer.
  expect(screen.getByText('Task 2 of 3')).toBeInTheDocument()
  expect(screen.getByRole('checkbox', { name: 'A wrench' })).toBeChecked()
  await user.click(screen.getByRole('checkbox', { name: 'A clamp' }))
  await submit(user)
  await user.click(screen.getByRole('button', { name: 'Move Remove the old sprocket up' }))
  await submit(user)
  await user.click(screen.getByRole('radio', { name: 'Right' }))
  expect(screen.getByRole('button', { name: 'Question 1, answered' })).toBeInTheDocument()

  // Once every Task is answered, it opens at the first one.
  await user.click(screen.getByRole('button', { name: 'Question 1, answered' }))
  expect(screen.getByText('Task 1 of 3')).toBeInTheDocument()
  expect(screen.getByRole('radio', { name: 'The sprocket' })).toBeChecked()
  await user.click(screen.getByRole('button', { name: 'Review answers' }))
  await user.click(screen.getByRole('button', { name: 'Submit Mock Exam' }))

  expect(await screen.findByRole('region', { name: 'Mock Exam result' })).toHaveTextContent('7 of 7 Points')
})

test('feedback still opens when an update has added a Task since the learner answered', async () => {
  const { user, unmount } = await startPractice()
  await answerTasks(user)
  unmount()

  const updated: PerformanceBasedQuestion = {
    ...brokenWidget,
    tasks: [...brokenWidget.tasks, { ...brokenWidget.tasks[2]!, id: 'retest', prompt: 'Put the test steps in order.' }],
  }
  const reopened = renderApp({ library: libraryWith([updated]) })
  await reopened.user.click(await screen.findByRole('button', { name: /Resume/ }))

  const added = await screen.findByRole('region', { name: 'Task 4: Put the test steps in order.' })
  expect(within(added).getByText('0 of 3 Points')).toBeInTheDocument()
  expect(within(added).getByText('You did not answer this Task.')).toBeInTheDocument()
})

test('the Mock Exam review of an unanswered scenario shows the answer key of every Task', async () => {
  const { user } = renderApp({ library: libraryWith([brokenWidget, choice(1)]) })
  await openExam(user)
  await user.click(await screen.findByRole('link', { name: 'Mock Exam' }))
  await user.click(await screen.findByRole('button', { name: 'Start Mock Exam' }))
  await user.click(screen.getByRole('button', { name: 'Review answers' }))
  await user.click(screen.getByRole('button', { name: 'Submit Mock Exam' }))
  await user.click(await screen.findByText(`1. ${SCENARIO}`))

  const feedback = screen.getByRole('region', { name: 'Feedback' })
  expect(within(feedback).getByText('0 of 6 Points')).toBeInTheDocument()
  const diagnose = within(feedback).getByRole('region', { name: 'Task 1: Which part has failed?' })
  expect(within(diagnose).getByText('Correct answer')).toBeInTheDocument()
  expect(within(diagnose).queryByText('Your answer')).not.toBeInTheDocument()
  const repair = within(feedback).getByRole('region', { name: 'Task 3: Put the repair steps in order.' })
  expect(within(repair).getByText('Correct answer: Remove the old sprocket')).toBeInTheDocument()
})

test('a resumed Mock Exam opens a part-way scenario at the Task the learner had reached', async () => {
  const library = libraryWith([brokenWidget, choice(1)])
  const { user, unmount } = renderApp({ library })
  await openExam(user)
  await user.click(await screen.findByRole('link', { name: 'Mock Exam' }))
  await user.click(await screen.findByRole('button', { name: 'Start Mock Exam' }))
  await user.click(screen.getByRole('radio', { name: 'The sprocket' }))
  await submit(user)
  await user.click(screen.getByRole('checkbox', { name: 'A wrench' }))
  unmount()

  const reopened = renderApp({ library })
  await reopened.user.click(await screen.findByRole('button', { name: /Resume/ }))
  expect(await screen.findByText('Task 2 of 3')).toBeInTheDocument()
  expect(screen.getByRole('checkbox', { name: 'A wrench' })).toBeChecked()
  await reopened.user.click(screen.getByRole('button', { name: 'Previous Task' }))
  expect(screen.getByRole('radio', { name: 'The sprocket' })).toBeChecked()
})
