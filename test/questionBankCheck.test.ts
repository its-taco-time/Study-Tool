import { expect, test } from 'vitest'
import { checkQuestionBank, formatProblem } from '@/content/questionBankCheck'
import certification from './content/example-certification/certification.json'
import exam from './content/example-certification/EXM-100/exam.json'

const CERTIFICATION = 'content/example-certification/certification.json'
const EXAM = 'content/example-certification/EXM-100/exam.json'
const QUESTIONS_1_1 = 'content/example-certification/EXM-100/questions/1.1.json'

function singleAnswer(overrides: Record<string, unknown> = {}) {
  return {
    id: 'exm-100-1.1-001',
    objective: '1.1',
    type: 'single-answer-choice',
    prompt: 'What does a widget do?',
    options: [
      { id: 'a', text: 'It widgets' },
      { id: 'b', text: 'It gadgets', explanation: 'Gadgets are a different thing.' },
      { id: 'c', text: 'Nothing', explanation: 'Widgets do something.' },
    ],
    answer: 'a',
    explanation: 'Widgets widget.',
    ...overrides,
  }
}

function multipleAnswer(overrides: Record<string, unknown> = {}) {
  return {
    id: 'exm-100-1.1-002',
    objective: '1.1',
    type: 'multiple-answer-choice',
    prompt: 'Which TWO are parts of a widget?',
    choose: 2,
    options: [
      { id: 'a', text: 'A sprocket' },
      { id: 'b', text: 'A flange' },
      { id: 'c', text: 'A gizmo', explanation: 'Gizmos belong to gadgets.' },
      { id: 'd', text: 'A doohickey', explanation: 'Doohickeys are not real.' },
    ],
    answer: ['a', 'b'],
    explanation: 'Widgets are made of sprockets and flanges.',
    ...overrides,
  }
}

function matching(overrides: Record<string, unknown> = {}) {
  return {
    id: 'exm-100-1.1-003',
    objective: '1.1',
    type: 'matching',
    prompt: 'Match each widget part to its job.',
    options: [
      { id: 'sprocket', text: 'Sprocket' },
      { id: 'flange', text: 'Flange' },
      { id: 'doohickey', text: 'Doohickey' },
    ],
    targets: [
      { id: 'turns', text: 'Turns the widget' },
      { id: 'holds', text: 'Holds the widget together' },
    ],
    answer: [
      { target: 'turns', option: 'sprocket' },
      { target: 'holds', option: 'flange' },
    ],
    explanation: 'The sprocket turns the widget and the flange holds it together.',
    ...overrides,
  }
}

function simulatedTerminal(overrides: Record<string, unknown> = {}) {
  return {
    id: 'exm-100-1.1-008',
    objective: '1.1',
    type: 'simulated-terminal',
    prompt: 'Make the widget turn.',
    shell: 'windows',
    shellPrompt: 'C:\\>',
    commands: [
      { id: 'spin', accepts: ['widget /spin', 'widget /s'], output: '' },
      { id: 'status', accepts: ['widget'], output: 'The widget is stopped.' },
    ],
    answer: [{ id: 'turn', text: 'Make the widget turn', commands: ['spin'] }],
    explanation: 'The /spin switch turns the widget.',
    ...overrides,
  }
}

function ordering(overrides: Record<string, unknown> = {}) {
  return {
    id: 'exm-100-1.1-005',
    objective: '1.1',
    type: 'ordering',
    prompt: 'Put the steps for fitting a widget in order.',
    items: [
      { id: 'tighten', text: 'Tighten the flange' },
      { id: 'unpack', text: 'Unpack the widget' },
      { id: 'test', text: 'Test the widget' },
    ],
    answer: ['unpack', 'tighten', 'test'],
    explanation: 'Unpack the widget before you tighten it, and test it last.',
    ...overrides,
  }
}

const WIDGET_IMAGE = 'content/example-certification/EXM-100/images/widget.svg'
const WIDGET_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><circle cx="40" cy="40" r="20"/></svg>'

function hotspot(overrides: Record<string, unknown> = {}) {
  return {
    id: 'exm-100-1.1-008',
    objective: '1.1',
    type: 'hotspot',
    prompt: 'Click the sprocket and the flange.',
    image: { src: 'images/widget.svg', alt: 'Diagram of a widget', width: 200, height: 100 },
    regions: [region(), region({ id: 'flange', text: 'Flange', x: 160 })],
    explanation: 'The sprocket is on the left and the flange is on the right.',
    ...overrides,
  }
}

const configFields = [
  { id: 'name', type: 'text', label: 'Widget name', initial: 'widget' },
  {
    id: 'speed',
    type: 'dropdown',
    label: 'Speed',
    options: [
      { id: 'slow', text: 'Slow' },
      { id: 'fast', text: 'Fast' },
    ],
    initial: 'slow',
  },
  { id: 'lock', type: 'toggle', label: 'Lock', initial: false },
]

function configForm(overrides: Record<string, unknown> = {}) {
  return {
    id: 'exm-100-1.1-010',
    objective: '1.1',
    type: 'simulated-config-form',
    prompt: 'Set the widget to run fast and lock it.',
    title: 'Widget settings',
    fields: configFields,
    answer: [
      { field: 'speed', value: 'fast' },
      { field: 'lock', value: true },
    ],
    explanation: 'A fast widget must be locked.',
    ...overrides,
  }
}

function region(overrides: Record<string, unknown> = {}) {
  return { id: 'sprocket', text: 'Sprocket', x: 0, y: 20, width: 40, height: 40, ...overrides }
}

/** A Question's own fields, without those a Task does not have. */
function task(question: Record<string, unknown>) {
  const { objective: _objective, explanation: _explanation, ...fields } = question
  return fields
}

function performanceBased(overrides: Record<string, unknown> = {}) {
  return {
    id: 'exm-100-1.1-007',
    objective: '1.1',
    type: 'performance-based',
    prompt: 'A customer brings in a widget that has stopped turning.',
    tasks: [
      task(singleAnswer({ id: 'job' })),
      task(multipleAnswer({ id: 'parts' })),
      task(matching({ id: 'match' })),
      task(ordering({ id: 'fit' })),
      task(hotspot({ id: 'find' })),
      task(simulatedTerminal({ id: 'restart' })),
      task(configForm({ id: 'set-up' })),
    ],
    explanation: 'The sprocket had worn out.',
    ...overrides,
  }
}

/** Content files as the build reads them: path → raw text. */
function contentWith(questionFiles: Record<string, unknown>): Record<string, string> {
  const files: Record<string, string> = {
    [CERTIFICATION]: JSON.stringify({ ...certification, exams: ['EXM-100'] }),
    [EXAM]: JSON.stringify(exam),
    [WIDGET_IMAGE]: WIDGET_SVG,
  }
  for (const [path, content] of Object.entries(questionFiles)) {
    files[path] = typeof content === 'string' ? content : JSON.stringify(content)
  }
  return files
}

function messages(files: Record<string, string>): string[] {
  return checkQuestionBank(files).map(formatProblem)
}

test('accepts well-formed Questions of every supported Interaction Type', () => {
  const files = contentWith({
    [QUESTIONS_1_1]: { questions: [singleAnswer(), multipleAnswer(), matching(), ordering(), hotspot(), configForm()] },
  })
  expect(checkQuestionBank(files)).toEqual([])
})

test('rejects a Question with no explanation', () => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [singleAnswer({ explanation: undefined })] } })
  expect(messages(files)).toEqual([`${QUESTIONS_1_1}: Question exm-100-1.1-001: needs an explanation`])
})

test('rejects a choice Question with a wrong option that has no explanation', () => {
  const question = multipleAnswer()
  const files = contentWith({
    [QUESTIONS_1_1]: {
      questions: [{ ...question, options: [...question.options.slice(0, 3), { id: 'd', text: 'A doohickey' }] }],
    },
  })
  expect(messages(files)).toEqual([`${QUESTIONS_1_1}: Question exm-100-1.1-002: wrong option d needs an explanation`])
})

test('rejects answer keys that refer to options that do not exist', () => {
  const files = contentWith({
    [QUESTIONS_1_1]: {
      questions: [singleAnswer({ answer: 'z' }), multipleAnswer({ answer: ['a', 'y'], choose: 2 })],
    },
  })
  expect(messages(files)).toEqual([
    `${QUESTIONS_1_1}: Question exm-100-1.1-001: answer key refers to option z, which does not exist`,
    `${QUESTIONS_1_1}: Question exm-100-1.1-002: answer key refers to option y, which does not exist`,
  ])
})

test('rejects a matching Question with no explanation', () => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [matching({ explanation: ' ' })] } })
  expect(messages(files)).toEqual([`${QUESTIONS_1_1}: Question exm-100-1.1-003: needs an explanation`])
})

test('rejects matching pairs that refer to options or targets that do not exist', () => {
  const files = contentWith({
    [QUESTIONS_1_1]: {
      questions: [
        matching({
          answer: [
            { target: 'turns', option: 'gizmo' },
            { target: 'holds', option: 'flange' },
            { target: 'spins', option: 'doohickey' },
          ],
        }),
      ],
    },
  })
  expect(messages(files)).toEqual([
    `${QUESTIONS_1_1}: Question exm-100-1.1-003: answer key refers to option gizmo, which does not exist`,
    `${QUESTIONS_1_1}: Question exm-100-1.1-003: answer key refers to target spins, which does not exist`,
  ])
})

test('rejects a matching answer key that does not pair every target with exactly one option', () => {
  const files = contentWith({
    [QUESTIONS_1_1]: {
      questions: [
        matching({
          answer: [
            { target: 'turns', option: 'sprocket' },
            { target: 'turns', option: 'flange' },
          ],
        }),
        matching({
          id: 'exm-100-1.1-004',
          answer: [
            { target: 'turns', option: 'sprocket' },
            { target: 'holds', option: 'sprocket' },
          ],
        }),
      ],
    },
  })
  expect(messages(files)).toEqual([
    `${QUESTIONS_1_1}: Question exm-100-1.1-003: target turns is in more than one pair in the answer key`,
    `${QUESTIONS_1_1}: Question exm-100-1.1-003: target holds has no pair in the answer key`,
    `${QUESTIONS_1_1}: Question exm-100-1.1-004: option sprocket is in more than one pair in the answer key`,
  ])
})

test('rejects an ordering Question with no explanation', () => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [ordering({ explanation: undefined })] } })
  expect(messages(files)).toEqual([`${QUESTIONS_1_1}: Question exm-100-1.1-005: needs an explanation`])
})

test('rejects an ordering answer key that does not list every item exactly once', () => {
  const files = contentWith({
    [QUESTIONS_1_1]: {
      questions: [
        ordering({ answer: ['unpack', 'tighten', 'polish'] }),
        ordering({ id: 'exm-100-1.1-006', answer: ['unpack', 'tighten', 'test', 'unpack'] }),
      ],
    },
  })
  expect(messages(files)).toEqual([
    `${QUESTIONS_1_1}: Question exm-100-1.1-005: answer key refers to item polish, which does not exist`,
    `${QUESTIONS_1_1}: Question exm-100-1.1-005: item test is not in the answer key`,
    `${QUESTIONS_1_1}: Question exm-100-1.1-006: item unpack is in the answer key more than once`,
  ])
})

test('rejects an ordering Question that shows its items already in the correct order', () => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [ordering({ answer: ['tighten', 'unpack', 'test'] })] } })
  expect(messages(files)).toEqual([
    `${QUESTIONS_1_1}: Question exm-100-1.1-005: lists its items already in the correct order`,
  ])
})

test('accepts a simulated terminal, with a command that prints nothing', () => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [simulatedTerminal()] } })
  expect(messages(files)).toEqual([])
})

test.each([
  ['a known shell', simulatedTerminal({ shell: 'dos' }), ['needs a shell, either "windows" or "linux"']],
  ['a shell prompt', simulatedTerminal({ shellPrompt: undefined }), ['needs a shell prompt, such as "C:\\\\>"']],
  [
    'commands',
    simulatedTerminal({ commands: [] }),
    ['needs a list of commands, each with an ID, one or more ways to type it, and its output'],
  ],
  [
    'output for every command',
    simulatedTerminal({ commands: [{ id: 'spin', accepts: ['spin'] }] }),
    ['needs a list of commands, each with an ID, one or more ways to type it, and its output'],
  ],
  [
    'an answer key of goals',
    simulatedTerminal({ answer: ['spin'] }),
    ['needs an answer key listing goals, each with an ID, text and one or more commands'],
  ],
  [
    'unique command and goal IDs',
    simulatedTerminal({
      commands: [
        { id: 'spin', accepts: ['widget /spin'], output: '' },
        { id: 'spin', accepts: ['widget /stop'], output: '' },
      ],
      answer: [
        { id: 'turn', text: 'Turn it', commands: ['spin'] },
        { id: 'turn', text: 'Turn it again', commands: ['spin'] },
      ],
    }),
    ['has more than one command with ID spin', 'has more than one goal with ID turn'],
  ],
  [
    'commands that exist behind every goal',
    simulatedTerminal({ answer: [{ id: 'turn', text: 'Turn it', commands: ['spin', 'twirl'] }] }),
    ['goal turn refers to command twirl, which does not exist'],
  ],
  [
    'a separate command for each goal',
    simulatedTerminal({
      answer: [
        { id: 'turn', text: 'Turn it', commands: ['spin'] },
        { id: 'look', text: 'Look at it', commands: ['status', 'spin'] },
      ],
    }),
    ['command spin is in more than one goal'],
  ],
  [
    'one meaning for each typed command',
    simulatedTerminal({
      commands: [
        { id: 'spin', accepts: ['widget /spin'], output: '' },
        { id: 'status', accepts: ['widget', 'WIDGET/SPIN'], output: 'Stopped' },
      ],
    }),
    ['commands spin and status can both be typed as "WIDGET/SPIN"'],
  ],
])('rejects a simulated terminal without %s', (_, question, expected) => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [question] } })
  expect(messages(files)).toEqual(expected.map((rule) => `${QUESTIONS_1_1}: Question exm-100-1.1-008: ${rule}`))
})

test('commands that differ only in case are different commands in a Linux shell', () => {
  const commands = [
    { id: 'spin', accepts: ['widget -s'], output: '' },
    { id: 'status', accepts: ['widget -S'], output: 'Stopped' },
  ]
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [simulatedTerminal({ shell: 'linux', commands })] } })
  expect(messages(files)).toEqual([])
})

test('rejects a multiple-answer choice Question whose "Choose N" is not its number of correct options', () => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [multipleAnswer({ choose: 3 })] } })
  expect(messages(files)).toEqual([
    `${QUESTIONS_1_1}: Question exm-100-1.1-002: says "Choose 3" but has 2 correct options`,
  ])
})

test('rejects a Question tagged to an Objective that does not exist in its Exam', () => {
  const files = contentWith({
    'content/example-certification/EXM-100/questions/9.9.json': { questions: [singleAnswer({ objective: '9.9' })] },
  })
  expect(messages(files)).toEqual([
    'content/example-certification/EXM-100/questions/9.9.json: Question exm-100-1.1-001: refers to Objective 9.9, which does not exist in Exam EXM-100',
  ])
})

test('rejects duplicate Question IDs, even across files', () => {
  const QUESTIONS_1_2 = 'content/example-certification/EXM-100/questions/1.2.json'
  const files = contentWith({
    [QUESTIONS_1_1]: { questions: [singleAnswer()] },
    [QUESTIONS_1_2]: { questions: [multipleAnswer({ id: 'exm-100-1.1-001', objective: '1.2' })] },
  })
  expect(messages(files)).toEqual([
    `${QUESTIONS_1_2}: Question exm-100-1.1-001: ID is already used in ${QUESTIONS_1_1}`,
  ])
})

test('rejects a Question file that is not valid JSON', () => {
  const files = contentWith({ [QUESTIONS_1_1]: '{ "questions": [' })
  const problems = messages(files)
  expect(problems).toHaveLength(1)
  expect(problems[0]).toMatch(new RegExp(`^${QUESTIONS_1_1}: is not valid JSON`))
})

test('rejects a Question file with no list of Questions', () => {
  const files = contentWith({ [QUESTIONS_1_1]: { question: [singleAnswer()] } })
  expect(messages(files)).toEqual([`${QUESTIONS_1_1}: needs a "questions" list`])
})

test.each([
  ['an ID', singleAnswer({ id: undefined }), 'Question #1: needs an ID'],
  [
    'an Objective reference',
    singleAnswer({ objective: undefined }),
    'Question exm-100-1.1-001: needs an Objective reference',
  ],
  [
    'a known Interaction Type',
    singleAnswer({ type: 'essay' }),
    'Question exm-100-1.1-001: has unknown Interaction Type "essay"',
  ],
  ['a prompt', singleAnswer({ prompt: '' }), 'Question exm-100-1.1-001: needs a prompt'],
  [
    'options',
    singleAnswer({ options: undefined }),
    'Question exm-100-1.1-001: needs a list of options, each with an ID and text',
  ],
  [
    'options with text',
    singleAnswer({ options: [{ id: 'a' }, { id: 'b', text: 'B', explanation: 'No.' }] }),
    'Question exm-100-1.1-001: needs a list of options, each with an ID and text',
  ],
  [
    'unique option IDs',
    singleAnswer({
      options: [
        { id: 'a', text: 'A' },
        { id: 'a', text: 'Also A', explanation: 'No.' },
      ],
    }),
    'Question exm-100-1.1-001: has more than one option with ID a',
  ],
  [
    'a single answer key',
    singleAnswer({ answer: ['a'] }),
    'Question exm-100-1.1-001: needs an answer key naming one option',
  ],
  [
    'a list answer key',
    multipleAnswer({ answer: 'a' }),
    'Question exm-100-1.1-002: needs an answer key listing the correct options',
  ],
  [
    'a "Choose N"',
    multipleAnswer({ choose: undefined }),
    'Question exm-100-1.1-002: needs a "Choose N" that is a whole number of 2 or more',
  ],
  ['targets', matching({ targets: [] }), 'Question exm-100-1.1-003: needs a list of targets, each with an ID and text'],
  [
    'unique target IDs',
    matching({
      targets: [
        { id: 'turns', text: 'Turns' },
        { id: 'turns', text: 'Also turns' },
      ],
    }),
    'Question exm-100-1.1-003: has more than one target with ID turns',
  ],
  [
    'an answer key of pairs',
    matching({ answer: ['sprocket', 'flange'] }),
    'Question exm-100-1.1-003: needs an answer key listing pairs, each with a target and an option',
  ],
  [
    'items',
    ordering({ items: [{ id: 'unpack', text: 'Unpack' }] }),
    'Question exm-100-1.1-005: needs a list of items, each with an ID and text',
  ],
  [
    'unique item IDs',
    ordering({
      items: [
        { id: 'unpack', text: 'Unpack' },
        { id: 'unpack', text: 'Also unpack' },
      ],
    }),
    'Question exm-100-1.1-005: has more than one item with ID unpack',
  ],
  [
    'an answer key of items',
    ordering({ answer: 'unpack' }),
    'Question exm-100-1.1-005: needs an answer key listing the items in the correct order',
  ],
])('rejects a Question without %s', (_, question, expected) => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [question] } })
  expect(messages(files)).toEqual([`${QUESTIONS_1_1}: ${expected}`])
})

test("rejects a Question that is not in its Objective's file", () => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [singleAnswer({ objective: '1.2' })] } })
  expect(messages(files)).toEqual([
    `${QUESTIONS_1_1}: Question exm-100-1.1-001: refers to Objective 1.2, so it belongs in questions/1.2.json`,
  ])
})

test('rejects a Question file that is not in an Exam folder', () => {
  const file = 'content/example-certification/EXM-999/questions/1.1.json'
  const files = contentWith({ [file]: { questions: [singleAnswer()] } })
  expect(messages(files)).toEqual([
    `${file}: is not in an Exam folder: content/example-certification/EXM-999/exam.json is missing or broken`,
  ])
})

test('reports a duplicate ID even when the Question has other problems', () => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [singleAnswer(), singleAnswer({ prompt: '' })] } })
  expect(messages(files)).toEqual([
    `${QUESTIONS_1_1}: Question exm-100-1.1-001: ID is already used in ${QUESTIONS_1_1}`,
    `${QUESTIONS_1_1}: Question exm-100-1.1-001: needs a prompt`,
  ])
})

test('accepts a well-formed Performance-Based Question, with Tasks of every Interaction Type', () => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [performanceBased()] } })
  expect(messages(files)).toEqual([])
})

test.each([
  ['a scenario', performanceBased({ prompt: '' }), ['needs a prompt']],
  ['an explanation', performanceBased({ explanation: undefined }), ['needs an explanation']],
  ['a list of Tasks', performanceBased({ tasks: undefined }), ['needs a list of one or more Tasks']],
  ['any Tasks', performanceBased({ tasks: [] }), ['needs a list of one or more Tasks']],
  ['Tasks that are objects', performanceBased({ tasks: ['job'] }), ['Task #1: must be an object']],
  [
    'an ID and a prompt on every Task',
    performanceBased({ tasks: [task(singleAnswer({ id: undefined })), task(ordering({ id: 'fit', prompt: ' ' }))] }),
    ['Task #1: needs an ID', 'Task fit: needs a prompt'],
  ],
  [
    'unique Task IDs',
    performanceBased({ tasks: [task(singleAnswer({ id: 'job' })), task(ordering({ id: 'job' }))] }),
    ['has more than one Task with ID job'],
  ],
  [
    'one Interaction Type for each Task',
    performanceBased({ tasks: [{ ...performanceBased(), id: 'job' }] }),
    ['Task job: has unknown Interaction Type "performance-based"'],
  ],
  [
    'the fields each Task needs',
    performanceBased({ tasks: [task(singleAnswer({ id: 'job', options: undefined }))] }),
    ['Task job: needs a list of options, each with an ID and text'],
  ],
  [
    'a valid answer key in every Task',
    performanceBased({
      tasks: [
        task(singleAnswer({ id: 'job', answer: 'z' })),
        task(multipleAnswer({ id: 'parts', choose: 3 })),
        task(ordering({ id: 'fit', answer: ['tighten', 'unpack', 'test'] })),
      ],
    }),
    [
      'Task job: answer key refers to option z, which does not exist',
      'Task parts: says "Choose 3" but has 2 correct options',
      'Task fit: lists its items already in the correct order',
    ],
  ],
])('rejects a Performance-Based Question without %s', (_, question, expected) => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [question] } })
  expect(messages(files)).toEqual(expected.map((rule) => `${QUESTIONS_1_1}: Question exm-100-1.1-007: ${rule}`))
})

const NEEDS_IMAGE = 'needs an image with a file, a description, and a width and height in whole numbers'
const NEEDS_REGIONS = 'needs a list of regions, each with an ID, text, and a position and size in whole numbers'

test.each([
  ['an image', { image: undefined }, [NEEDS_IMAGE]],
  ['a description of the image', { image: { ...hotspot().image, alt: ' ' } }, [NEEDS_IMAGE]],
  ['a size for the image', { image: { ...hotspot().image, width: 0 } }, [NEEDS_IMAGE]],
  ['any regions', { regions: [] }, [NEEDS_REGIONS]],
  ['text on every region', { regions: [region({ text: '' })] }, [NEEDS_REGIONS]],
  ['a size for every region', { regions: [region({ height: 0 })] }, [NEEDS_REGIONS]],
  ['whole-number positions', { regions: [region({ x: 1.5 })] }, [NEEDS_REGIONS]],
  ['unique region IDs', { regions: [region(), region({ x: 100 })] }, ['has more than one region with ID sprocket']],
  [
    'an image file that exists',
    { image: { ...hotspot().image, src: 'images/gadget.svg' } },
    ['refers to image images/gadget.svg, which does not exist'],
  ],
  [
    'an SVG image',
    { image: { ...hotspot().image, src: 'exam.json' } },
    ['refers to image exam.json, which is not an SVG file'],
  ],
  [
    "the image's real size",
    { image: { ...hotspot().image, width: 300 } },
    ['says image images/widget.svg is 300 by 100, but its viewBox is not "0 0 300 100"'],
  ],
  [
    'every region inside the image',
    {
      regions: [
        region({ id: 'left', x: -1 }),
        region({ id: 'right', x: 161 }),
        region({ id: 'above', x: 50, y: -1 }),
        region({ id: 'below', x: 100, y: 61 }),
      ],
    },
    ['left', 'right', 'above', 'below'].map((id) => `region ${id} is not inside the image`),
  ],
  [
    'regions that are apart',
    { regions: [region(), region({ id: 'flange', x: 39, y: 59 })] },
    ['regions sprocket and flange overlap'],
  ],
])('rejects a hotspot Question without %s', (_, overrides, expected) => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [hotspot(overrides)] } })
  expect(messages(files)).toEqual(expected.map((rule) => `${QUESTIONS_1_1}: Question exm-100-1.1-008: ${rule}`))
})

test('accepts regions that only touch', () => {
  const files = contentWith({
    [QUESTIONS_1_1]: { questions: [hotspot({ regions: [region(), region({ id: 'flange', x: 40 })] })] },
  })
  expect(messages(files)).toEqual([])
})

test('checks the image and regions of a hotspot Task', () => {
  const find = task(
    hotspot({ id: 'find', image: { ...hotspot().image, src: 'images/gadget.svg' }, regions: [region({ x: 190 })] }),
  )
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [performanceBased({ tasks: [find] })] } })
  expect(messages(files)).toEqual([
    `${QUESTIONS_1_1}: Question exm-100-1.1-007: Task find: refers to image images/gadget.svg, which does not exist`,
    `${QUESTIONS_1_1}: Question exm-100-1.1-007: Task find: region sprocket is not inside the image`,
  ])
})

test.each(['width="100" height="100"', 'preserveAspectRatio="none"'])(
  'rejects a hotspot image whose %s could move the drawing away from its regions',
  (attributes) => {
    const files = contentWith({ [QUESTIONS_1_1]: { questions: [hotspot()] } })
    files[WIDGET_IMAGE] = WIDGET_SVG.replace('<svg', `<svg ${attributes}`)
    expect(messages(files)).toEqual([
      `${QUESTIONS_1_1}: Question exm-100-1.1-008: refers to image images/widget.svg, whose <svg> tag must have no width, height or preserveAspectRatio`,
    ])
  },
)

test('accepts a config form with typed answers, and fields with nothing set or scored', () => {
  const fields = [
    { id: 'name', type: 'text', label: 'Widget name' },
    { id: 'speed', type: 'dropdown', label: 'Speed', options: configFields[1]!.options },
    { id: 'lock', type: 'toggle', label: 'Lock' },
  ]
  const files = contentWith({
    [QUESTIONS_1_1]: { questions: [configForm({ fields, answer: [{ field: 'name', value: 'Whirly' }] })] },
  })
  expect(messages(files)).toEqual([])
})

const NEEDS_FIELDS = 'needs a list of fields, each with an ID, a label and a type of text, dropdown or toggle'
const NEEDS_SETTINGS = 'needs an answer key listing settings, each with a field and its correct value'

test.each([
  ['a title', configForm({ title: undefined }), [`needs a title`]],
  ['fields', configForm({ fields: undefined }), [NEEDS_FIELDS]],
  ['any fields', configForm({ fields: [] }), [NEEDS_FIELDS]],
  ['a label on every field', configForm({ fields: [{ id: 'lock', type: 'toggle' }] }), [NEEDS_FIELDS]],
  ['known field types', configForm({ fields: [{ id: 'lock', type: 'slider', label: 'Lock' }] }), [NEEDS_FIELDS]],
  [
    'unique field IDs',
    configForm({ fields: [...configFields, configFields[2]] }),
    ['has more than one field with ID lock'],
  ],
  [
    'options in a dropdown',
    configForm({ fields: [{ id: 'speed', type: 'dropdown', label: 'Speed' }] }),
    ['field speed: needs a list of options, each with an ID and text'],
  ],
  [
    'starting values that suit their fields',
    configForm({
      fields: [
        { ...configFields[0], initial: 7 },
        { ...configFields[1], initial: 'medium' },
        { ...configFields[2], initial: 'off' },
      ],
    }),
    [
      'field name: starts with 7, which is not text',
      'field speed: starts with "medium", which is not one of its options',
      'field lock: starts with "off", which is not true or false',
    ],
  ],
  ['an answer key', configForm({ answer: undefined }), [NEEDS_SETTINGS]],
  ['any scored fields', configForm({ answer: [] }), [NEEDS_SETTINGS]],
  ['a value for every scored field', configForm({ answer: [{ field: 'lock' }] }), [NEEDS_SETTINGS]],
  [
    'an answer key that refers to fields on the form',
    configForm({ answer: [{ field: 'colour', value: 'red' }] }),
    ['answer key refers to field colour, which does not exist'],
  ],
  [
    'each field once at most in the answer key',
    configForm({
      answer: [
        { field: 'speed', value: 'fast' },
        { field: 'speed', value: 'slow' },
      ],
    }),
    ['field speed is in the answer key more than once'],
  ],
  [
    'correct values that suit their fields',
    configForm({
      answer: [
        { field: 'name', value: true },
        { field: 'speed', value: 'medium' },
        { field: 'lock', value: 'on' },
      ],
    }),
    [
      'answer key gives field name the value true, which is not text',
      'answer key gives field speed the value "medium", which is not one of its options',
      'answer key gives field lock the value "on", which is not true or false',
    ],
  ],
  [
    'anything to change',
    configForm({
      answer: [
        { field: 'name', value: 'widget' },
        { field: 'speed', value: 'slow' },
        { field: 'lock', value: false },
      ],
    }),
    ['starts with every scored field already correct'],
  ],
])('rejects a config form without %s', (_, question, expected) => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [question] } })
  expect(messages(files)).toEqual(expected.map((rule) => `${QUESTIONS_1_1}: Question exm-100-1.1-010: ${rule}`))
})

test('names the Task when a config form in it is broken', () => {
  const tasks = [task(configForm({ id: 'set-up', answer: [{ field: 'colour', value: 'red' }] }))]
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [performanceBased({ tasks })] } })
  expect(messages(files)).toEqual([
    `${QUESTIONS_1_1}: Question exm-100-1.1-007: Task set-up: answer key refers to field colour, which does not exist`,
  ])
})

test('rejects a multiple-answer key that names one option twice', () => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [multipleAnswer({ answer: ['a', 'a', 'b'] })] } })
  expect(messages(files)).toEqual([
    `${QUESTIONS_1_1}: Question exm-100-1.1-002: option a is in the answer key more than once`,
  ])
})

test.each([
  [
    'names an Exam that does not exist',
    { exams: ['EXM-100', 'EXM-300'] },
    'lists Exam EXM-300, but content/example-certification/EXM-300/exam.json is missing',
  ],
  ['lists an Exam twice', { exams: ['EXM-100', 'EXM-100'] }, 'lists Exam EXM-100 more than once'],
  ['has no Exams', { exams: [] }, 'needs a list of one or more Exam codes'],
  ['has no ID', { id: '' }, 'needs an ID'],
  ['has no name', { name: undefined }, 'needs a name'],
])('rejects a Certification that %s', (_, overrides, rule) => {
  const files = contentWith({ [CERTIFICATION]: { ...certification, exams: ['EXM-100'], ...overrides } })
  expect(messages(files)).toEqual([`${CERTIFICATION}: ${rule}`])
})

test('rejects two Certifications with the same ID', () => {
  const copy = 'content/copy/certification.json'
  const files = contentWith({
    [copy]: { ...certification, exams: ['EXM-100'] },
    'content/copy/EXM-100/exam.json': exam,
  })
  expect(messages(files)).toEqual([`${copy}: ID is already used in ${CERTIFICATION}`])
})

test('rejects a Certification file that is not valid JSON', () => {
  expect(messages(contentWith({ [CERTIFICATION]: '{' }))).toEqual([
    expect.stringContaining(`${CERTIFICATION}: is not valid JSON`),
  ])
})

const [widgets, ...otherDomains] = exam.domains

test.each([
  ['whose code is not its folder', { code: 'EXM-999' }, 'has code EXM-999, but its folder is EXM-100'],
  ['with no name', { name: ' ' }, 'needs a name'],
  [
    'with a Question limit that is not a number',
    { questionLimit: '90' },
    'needs a Question limit that is a whole number above zero',
  ],
  [
    'with a time limit of zero',
    { timeLimitMinutes: 0 },
    'needs a time limit in minutes that is a whole number above zero',
  ],
  ['with a scale that goes down', { scale: { min: 900, max: 100 } }, 'needs a scale with a min below its max'],
  ['with a pass mark off its scale', { passMark: 5000 }, 'needs a pass mark on its scale'],
  ['with no Domains', { domains: [] }, 'needs a list of one or more Domains'],
  [
    'with a weighting that is not a number',
    { domains: [{ ...widgets, weighting: '60' }, ...otherDomains] },
    'Domain 1.0: needs a weighting above zero',
  ],
  [
    'with a Domain that has no Objectives',
    { domains: [widgets, { ...otherDomains[0], objectives: [] }] },
    'Domain 2.0: needs a list of Objectives, each with a number and text',
  ],
  [
    'with two Domains of the same number',
    { domains: [widgets, { ...otherDomains[0], number: '1.0' }] },
    'has more than one Domain with number 1.0',
  ],
  [
    'with two Objectives of the same number',
    { domains: [widgets, { ...otherDomains[0], objectives: widgets!.objectives.slice(0, 1) }] },
    'has more than one Objective with number 1.1',
  ],
])('rejects an Exam %s', (_, overrides, rule) => {
  const files = contentWith({ [EXAM]: { ...exam, ...overrides } })
  expect(messages(files)).toEqual([expect.stringContaining(`${EXAM}: ${rule}`)])
})

test('rejects an Exam file that is not valid JSON, even with no Question files', () => {
  expect(messages(contentWith({ [EXAM]: '{' }))).toEqual([expect.stringContaining(`${EXAM}: is not valid JSON`)])
})
