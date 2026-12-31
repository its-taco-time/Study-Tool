/**
 * How a simulated terminal reads what is typed. The app and the Question Bank check
 * share it, so keep this module free of browser and Vite APIs.
 */

import type { SimulatedTerminal, TerminalCommand, TerminalShell } from './questions'

/** Each shell the terminal can imitate. */
export const terminalShells: Record<TerminalShell, { normalise: (line: string) => string; unknown: (program: string) => string }> = {
  windows: {
    // The Windows command prompt ignores case, and lets a switch follow the program with no space: "ipconfig/all".
    normalise: (line) => collapseSpaces(line).replace(/^([^\s/]+)\//, '$1 /').toLowerCase(),
    unknown: (program) =>
      `'${program}' is not recognized as an internal or external command,\noperable program or batch file.`,
  },
  linux: {
    normalise: collapseSpaces,
    unknown: (program) => `bash: ${program}: command not found`,
  },
}

type Script = Pick<SimulatedTerminal, 'shell' | 'commands'>

/** The scripted command that a typed line runs, if there is one. */
export function commandFor({ shell, commands }: Script, line: string): TerminalCommand | undefined {
  const { normalise } = terminalShells[shell]
  const typed = normalise(line)
  return commands.find((command) => command.accepts.some((accepted) => normalise(accepted) === typed))
}

/** What the terminal prints for a typed line: the scripted output, or an error. */
export function outputFor(script: Script, line: string): string {
  const command = commandFor(script, line)
  if (command) return command.output

  const { normalise, unknown } = terminalShells[script.shell]
  const programOf = (text: string) => normalise(text).split(' ')[0]!
  const program = programOf(line)
  const isKnown = script.commands.some(({ accepts }) => accepts.some((accepted) => programOf(accepted) === program))
  // Calling a real program unknown would teach the learner something false.
  if (isKnown) return `${program}: this simulation has no output for those options.`
  // The program as the learner typed it, which is as long as its normalised form.
  return unknown(line.trim().slice(0, program.length))
}

function collapseSpaces(line: string) {
  return line.trim().replace(/\s+/g, ' ')
}
