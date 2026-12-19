/// <reference types="vitest/config" />
import fs from 'node:fs'
import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { checkQuestionBank, formatProblem } from './src/content/questionBankCheck.ts'

/** Fails the build if any content file breaks the Question Bank check. */
function questionBankCheck(): Plugin {
  return {
    name: 'question-bank-check',
    apply: 'build',
    buildStart() {
      const root = import.meta.dirname
      const files: Record<string, string> = {}
      for (const entry of fs.readdirSync(path.join(root, 'content'), { recursive: true, encoding: 'utf8' })) {
        if (!entry.endsWith('.json')) continue
        const file = `content/${entry.split(path.sep).join('/')}`
        files[file] = fs.readFileSync(path.join(root, file), 'utf8')
      }
      const problems = checkQuestionBank(files)
      if (problems.length > 0) {
        this.error(`Question Bank check found ${problems.length} problem(s):\n${problems.map(formatProblem).join('\n')}`)
      }
    },
  }
}

// GitHub Pages serves the app from /<repo-name>/.
export default defineConfig({
  base: '/Study-Tool/',
  plugins: [questionBankCheck(), react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./test/setup.ts'],
  },
})
