import { screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { Library } from '@/content/library'
import type { Question, SimulatedTerminal } from '@/content/questions'
import { openLearnerStore } from '@/storage/learnerStore'
import { renderApp } from './renderApp'

type User = ReturnType<typeof renderApp>['user']

/** Two Parts: a command that must be run, and a result that either of two commands gives. */
const terminal: SimulatedTerminal = {
  id: 'terminal-1',
  type: 'simulated-terminal',
  prompt: 'Show the full IP configuration, then test the connection to the gateway.',
  shell: 'windows',
  shellPrompt: 'C:\\>',
  commands: [
    { id: 'config', accepts: ['ipconfig'], output: 'IPv4 Address: 192.168.1.20' },
    { id: 'full-config', accepts: ['ipconfig /all', 'ipconfig -all'], output: 'Physical Address: 00-1A-2B-3C-4D-5E' },
    { id: 'ping', accepts: ['ping 192.168.1.1'], output: 'Reply from 192.168.1.1: bytes=32 time=1ms TTL=64' },
    { id: 'trace', accepts: ['tracert 192.168.1.1'], output: 'Trace complete.' },
  ],
  answer: [
    { id: 'show', text: 'Show the full IP configuration', commands: ['full-config'] },
    { id: 'reach', text: 'Test the connection to the gateway', commands: ['ping', 'trace'] },
  ],
}

const standalone: Question = { ...terminal, objective: '1.1', explanation: 'The /all switch adds the physical address.' }

const choice: Question = {
  id: 'choice-1',
  objective: '1.1',
  type: 'single-answer-choice',
  prompt: 'Which one is right?',
  explanation: 'The right one is right.',
  options: [
    { id: 'right', text: 'Right' },
    { id: 'wrong', text: 'Wrong', explanation: 'It is wrong.' },
  ],
  answer: 'right',
}

function libraryWith(questions: Question[]): Library {
  return {
    certifications: [
      {
        id: 'support',
        name: 'Support Certification',
        exams: [
          {
            code: 'SUP-100',
            name: 'Command Subject',
            questionLimit: questions.length,
            timeLimitMinutes: 90,
            passMark: 500,
            scale: { min: 100, max: 900 },
            domains: [
              { number: '1.0', name: 'Commands', weighting: 100, objectives: [{ number: '1.1', text: 'Use commands', questions }] },
            ],
          },
        ],
      },
    ],
  }
}

async function openExam(user: User) {
  await user.click(await screen.findByRole('link', { name: /Support Certification/ }))
  await user.click(await screen.findByRole('link', { name: /Command Subject/ }))
}

async function startPractice(question: Question = standalone) {
  const app = renderApp({ library: libraryWith([question]) })
  await openExam(app.user)
  await app.user.click(await screen.findByRole('link', { name: /Commands/ }))
  await app.user.click(await screen.findByRole('link', { name: 'Practise 1.1' }))
  expect(await screen.findByText(question.prompt)).toBeInTheDocument()
  return app
}

async function run(user: User, command: string) {
  await user.type(screen.getByRole('textbox', { name: 'Command' }), `${command}{Enter}`)
}

const log = () => screen.getByRole('log', { name: 'Terminal' })
const submit = (user: User) => user.click(screen.getByRole('button', { name: 'Submit answer' }))
const feedback = () => within(screen.getByRole('region', { name: 'Feedback' }))

test('learner runs the required commands, sees their output and earns one Point for each Part', async () => {
  const { user, unmount } = await startPractice()
  expect(screen.getByRole('button', { name: 'Submit answer' })).toBeDisabled()

  await run(user, 'ipconfig /all')
  expect(log()).toHaveTextContent('C:\\>ipconfig /all')
  expect(log()).toHaveTextContent('Physical Address: 00-1A-2B-3C-4D-5E')
  expect(screen.getByRole('textbox', { name: 'Command' })).toHaveValue('')
  await run(user, 'tracert 192.168.1.1')
  expect(log()).toHaveTextContent('Trace complete.')
  await submit(user)

  expect(feedback().getByText('Correct')).toBeInTheDocument()
  expect(feedback().getByText('2 of 2 Points')).toBeInTheDocument()
  expect(feedback().getByText('The /all switch adds the physical address.')).toBeInTheDocument()
  unmount()
  expect(await openLearnerStore().attempts()).toEqual([
    expect.objectContaining({ questionId: 'terminal-1', pointsEarned: 2, pointsAvailable: 2 }),
  ])
})

test('an unknown command gives the error a Windows command prompt gives', async () => {
  const { user } = await startPractice()
  await run(user, 'ifconfig -a')

  expect(log()).toHaveTextContent(
    "'ifconfig' is not recognized as an internal or external command, operable program or batch file.",
  )
})

test('an unknown command gives the error a Linux shell gives', async () => {
  const { user } = await startPractice({ ...standalone, shell: 'linux', shellPrompt: 'tech@pc:~$ ' })
  await run(user, 'tracerout 192.168.1.1')

  expect(log()).toHaveTextContent('bash: tracerout: command not found')
})

test('a known program with options the script does not cover is not called unknown', async () => {
  const { user } = await startPractice()
  await run(user, 'ipconfig /everything')

  expect(log()).toHaveTextContent('ipconfig: this simulated terminal has no output for those options.')
  expect(log()).not.toHaveTextContent('is not recognized')
})

test('a Windows command works in any case, with any spacing', async () => {
  const { user } = await startPractice()
  await run(user, '  IPCONFIG/ALL ')
  await run(user, 'Ping   192.168.1.1')
  await submit(user)

  expect(feedback().getByText('2 of 2 Points')).toBeInTheDocument()
})

test('Windows switches can follow each other with no space', async () => {
  const commands = [{ id: 'full-config', accepts: ['dir /s /b'], output: 'report.txt' }]
  const { user } = await startPractice({ ...standalone, commands, answer: [terminal.answer[0]!] })
  await run(user, 'dir/s/b')
  await run(user, 'dir /s/b')
  expect(within(log()).getAllByText(/report\.txt/)).toHaveLength(2)
})

test('a command that is typed but not run is not lost by submitting', async () => {
  const { user } = await startPractice()
  await run(user, 'ipconfig /all')
  await user.type(screen.getByRole('textbox', { name: 'Command' }), 'ping 192.168.1.1')
  expect(screen.getByRole('button', { name: 'Submit answer' })).toBeDisabled()
  expect(screen.getByText('Run or delete the command you typed before you submit.')).toBeInTheDocument()

  await user.keyboard('{Enter}')
  await submit(user)
  expect(feedback().getByText('2 of 2 Points')).toBeInTheDocument()
})

test('a Linux command works only in its exact case', async () => {
  const { user } = await startPractice({ ...standalone, shell: 'linux', shellPrompt: 'tech@pc:~$ ' })
  await run(user, 'Ping 192.168.1.1')
  expect(log()).toHaveTextContent('bash: Ping: command not found')
  await run(user, 'ping  192.168.1.1')
  expect(log()).toHaveTextContent('Reply from 192.168.1.1')
})

test('an empty line is not a command', async () => {
  const { user } = await startPractice()
  await run(user, '  ')

  expect(screen.getByRole('button', { name: 'Submit answer' })).toBeDisabled()
})

test('the feedback shows each Part, the command that earns a missed one, and what the learner typed', async () => {
  const { user } = await startPractice()
  await run(user, 'ipconfig')
  // The touch keyboard is not the only way to run a command.
  await user.type(screen.getByRole('textbox', { name: 'Command' }), 'PING 192.168.1.1')
  await user.click(screen.getByRole('button', { name: 'Run' }))
  await submit(user)

  expect(feedback().getByText('Incorrect')).toBeInTheDocument()
  expect(feedback().getByText('1 of 2 Points')).toBeInTheDocument()
  const [show, reach] = within(feedback().getByRole('list', { name: 'Required commands' })).getAllByRole('listitem')
  expect(show).toHaveTextContent('Show the full IP configuration')
  expect(show).toHaveTextContent('You did not run a command that does this.')
  expect(show).toHaveTextContent('Correct command: ipconfig /all')
  expect(reach).toHaveTextContent('Test the connection to the gateway')
  expect(reach).toHaveTextContent('Your command: PING 192.168.1.1')
  expect(within(reach!).getByText('Correct command')).toBeInTheDocument()
  expect(feedback().getByRole('region', { name: 'Your terminal' })).toHaveTextContent('IPv4 Address: 192.168.1.20')
})

test('a terminal works as a Task, and keeps its commands when the learner moves around a Mock Exam', async () => {
  const scenario: Question = {
    id: 'pbq-1',
    objective: '1.1',
    type: 'performance-based',
    prompt: 'A customer cannot open any website.',
    explanation: 'Check the address first, then the gateway.',
    tasks: [
      { ...terminal, id: 'investigate' },
      { ...choice, id: 'conclude', prompt: 'What is wrong?' },
    ],
  }
  const { user } = renderApp({ library: libraryWith([scenario, choice]) })
  await openExam(user)
  await user.click(await screen.findByRole('link', { name: 'Mock Exam' }))
  await user.click(await screen.findByRole('button', { name: 'Start Mock Exam' }))

  await run(user, 'ipconfig /all')
  await user.click(screen.getByRole('button', { name: 'Question 2, unanswered' }))
  await user.click(screen.getByRole('radio', { name: 'Right' }))
  await user.click(screen.getByRole('button', { name: 'Question 1, unanswered' }))
  expect(screen.getByText('Task 2 of 2')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Previous Task' }))
  expect(log()).toHaveTextContent('Physical Address: 00-1A-2B-3C-4D-5E')
  await run(user, 'ping 192.168.1.1')
  await submit(user)
  await user.click(screen.getByRole('radio', { name: 'Right' }))
  await user.click(screen.getByRole('button', { name: 'Review answers' }))
  await user.click(screen.getByRole('button', { name: 'Submit Mock Exam' }))

  expect(await screen.findByRole('region', { name: 'Mock Exam result' })).toHaveTextContent('4 of 4 Points')
})

test('the Mock Exam review of an unanswered terminal shows every way to earn each Part', async () => {
  const { user } = renderApp({ library: libraryWith([standalone]) })
  await openExam(user)
  await user.click(await screen.findByRole('link', { name: 'Mock Exam' }))
  await user.click(await screen.findByRole('button', { name: 'Start Mock Exam' }))
  await user.click(screen.getByRole('button', { name: 'Review answers' }))
  await user.click(screen.getByRole('button', { name: 'Submit Mock Exam' }))
  await user.click(await screen.findByText(`1. ${terminal.prompt}`))

  const [, reach] = within(feedback().getByRole('list', { name: 'Required commands' })).getAllByRole('listitem')
  expect(reach).toHaveTextContent('Correct command: ping 192.168.1.1 or tracert 192.168.1.1')
  expect(reach).not.toHaveTextContent('You did not run')
  expect(feedback().queryByRole('region', { name: 'Your terminal' })).not.toBeInTheDocument()
})
