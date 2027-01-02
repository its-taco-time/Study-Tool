/**
 * The Question schema. Questions live in one JSON file per Objective:
 *   <certification-folder>/<exam-code>/questions/<objective-number>.json
 * holding `{ "questions": [...] }`.
 */

export interface ChoiceOption {
  /** Unique within its Question; the answer key refers to it. */
  id: string
  text: string
  /** Why this option is wrong. Required on every wrong option. */
  explanation?: string
}

/** What every Question has, whatever its form. */
interface QuestionBase {
  /** Stable and unique across the whole Question Bank. Attempts and Reports refer to it. */
  id: string
  /** The number of an Objective in the same Exam, such as "2.1". */
  objective: string
  /** What the learner is asked. In a Performance-Based Question, the scenario. */
  prompt: string
  /** Why the correct answer is correct. */
  explanation: string
  /** Written to be harder than the real Exam. A Mock Exam can be limited to these. */
  harder?: boolean
}

/** What the learner answers through one Interaction Type: a whole Question, or one Task. */
interface InteractionBase {
  id: string
  prompt: string
}

export interface SingleAnswerChoice extends InteractionBase {
  type: 'single-answer-choice'
  options: ChoiceOption[]
  /** The id of the one correct option. */
  answer: string
}

export interface MultipleAnswerChoice extends InteractionBase {
  type: 'multiple-answer-choice'
  /** The "Choose N": how many options the learner must select. */
  choose: number
  options: ChoiceOption[]
  /** The ids of the correct options. */
  answer: string[]
}

/** Something the learner places, or a place it goes, in a matching Question. */
export interface MatchingEntry {
  /** Unique among the Question's options, or among its targets; the answer key refers to it. */
  id: string
  text: string
}

/** One correct pair in a matching Question's answer key. */
export interface MatchingPair {
  /** The id of a target. */
  target: string
  /** The id of the option that belongs on that target. */
  option: string
}

export interface Matching extends InteractionBase {
  type: 'matching'
  /** What the learner places, such as port numbers. There may be more options than targets. */
  options: MatchingEntry[]
  /** Where the options go, such as protocols. Each target takes one option. */
  targets: MatchingEntry[]
  /** One pair for each target. Each pair is one Part. */
  answer: MatchingPair[]
}

/** Something the learner puts in its place in an ordering Question. */
export interface OrderingItem {
  /** Unique within its Question; the answer key refers to it. */
  id: string
  text: string
}

export interface Ordering extends InteractionBase {
  type: 'ordering'
  /** What the learner puts in order, listed in the order they first see it. */
  items: OrderingItem[]
  /** The ids of all the items, in the correct order. Each position is one Part. */
  answer: string[]
}

/** The image in a hotspot Question. */
export interface HotspotImage {
  /**
   * The image file. A content file gives its path from the Exam's folder, such as
   * "images/motherboard.svg". In the Library, it is the address the app loads the image from.
   */
  src: string
  /** Describes the image, without giving the answer away. */
  alt: string
  /** The size that regions are measured against, which is the size in the SVG's viewBox. */
  width: number
  height: number
}

/** A rectangle on the image, in whole units of the image's size, measured from its top left. */
export interface HotspotRegion {
  /** Unique within its Question. */
  id: string
  /** What is there, such as "CPU socket". The learner sees it only after answering. */
  text: string
  x: number
  y: number
  width: number
  height: number
}

export interface Hotspot extends InteractionBase {
  type: 'hotspot'
  image: HotspotImage
  /** The correct places, which are the answer key. The learner marks one place for each. Each region is one Part. */
  regions: HotspotRegion[]
}

/** The command line that a simulated terminal imitates. It decides how commands are compared and how errors read. */
export type TerminalShell = 'windows' | 'linux'

/** A command that the simulated terminal knows. */
export interface TerminalCommand {
  /** Unique within its Question; the answer key refers to it. */
  id: string
  /** Every way to type the command, the usual one first. Spacing never matters, nor does case in a Windows shell. */
  accepts: string[]
  /** What the terminal prints, with line breaks. It is empty for a command that prints nothing. */
  output: string
}

/** A required command, or a result that any one of several commands gives. */
export interface TerminalGoal {
  /** Unique within its Question. */
  id: string
  /** What the learner had to do, in words. It is shown only in the feedback. */
  text: string
  /** The ids of the commands that reach the goal. Running any one of them is enough. */
  commands: string[]
}

export interface SimulatedTerminal extends InteractionBase {
  type: 'simulated-terminal'
  shell: TerminalShell
  /** What the terminal shows before each command, such as "C:\\>". */
  shellPrompt: string
  /**
   * The script. Real commands that a learner may well try belong here too, even if they reach no
   * goal: the terminal says that a program missing from the script does not exist.
   */
  commands: TerminalCommand[]
  /** What the learner has to do, in any order. Each goal is one Part. */
  answer: TerminalGoal[]
}

interface ConfigFieldBase {
  /** Unique within its form; the answer key refers to it. */
  id: string
  /** The setting's name, such as "Security mode". */
  label: string
}

/** A setting the learner types. */
export interface ConfigTextField extends ConfigFieldBase {
  type: 'text'
  /** What the field holds at the start. Without it, the field starts empty. */
  initial?: string
}

/** A setting the learner picks from a list. */
export interface ConfigDropdownField extends ConfigFieldBase {
  type: 'dropdown'
  options: ConfigDropdownOption[]
  /** The id of the option chosen at the start. Without it, none is. */
  initial?: string
}

export interface ConfigDropdownOption {
  /** Unique within its field; the answer key refers to it. */
  id: string
  text: string
}

/** A setting the learner turns on or off. */
export interface ConfigToggleField extends ConfigFieldBase {
  type: 'toggle'
  /** Whether the setting is on at the start. Without it, the setting is off. */
  initial?: boolean
}

export type ConfigField = ConfigTextField | ConfigDropdownField | ConfigToggleField

/** The correct value of one scored field in a simulated config form's answer key. */
export interface ConfigSetting {
  /** The id of a field. */
  field: string
  /**
   * For a text field, the exact text, though spaces around it do not count. For a dropdown, the id of an option.
   * For a toggle, whether it is on.
   */
  value: string | boolean
}

export interface SimulatedConfigForm extends InteractionBase {
  type: 'simulated-config-form'
  /** The heading of the simulated screen, such as "Wireless settings". */
  title: string
  fields: ConfigField[]
  /** The scored fields. Each is one Part. A field that is not listed is on the screen but earns no Point. */
  answer: ConfigSetting[]
}

/** Anything answered through one Interaction Type. */
export type Interaction =
  SingleAnswerChoice | MultipleAnswerChoice | Matching | Ordering | Hotspot | SimulatedTerminal | SimulatedConfigForm

/** What a Question or Task of one Interaction Type holds, by its `type`. */
export type InteractionOfType<T extends Interaction['type']> = Extract<Interaction, { type: T }>

/** One step of a Performance-Based Question. Its id is unique within its Question; Attempts refer to it. */
export type Task = Interaction

export interface PerformanceBasedQuestion extends QuestionBase {
  type: 'performance-based'
  /** In the order the learner works through them. */
  tasks: Task[]
}

export type Question = (QuestionBase & Interaction) | PerformanceBasedQuestion
