/// <reference types="vitest/config" />
import fs from 'node:fs'
import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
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
        if (!entry.endsWith('.json') && !entry.endsWith('.svg')) continue
        const file = `content/${entry.split(path.sep).join('/')}`
        files[file] = fs.readFileSync(path.join(root, file), 'utf8')
      }
      const problems = checkQuestionBank(files)
      if (problems.length > 0) {
        this.error(
          `Question Bank check found ${problems.length} problem(s):\n${problems.map(formatProblem).join('\n')}`,
        )
      }
    },
  }
}

/**
 * Makes the app installable and fully usable offline. The service worker pre-caches every built
 * file that the app uses, which includes the whole Question Bank (one JavaScript file for each Exam). A new version
 * waits until the learner accepts the update prompt.
 */
function offlineApp() {
  return VitePWA({
    registerType: 'prompt',
    injectRegister: false,
    // The manifest icons are pre-cached without being listed here.
    includeAssets: ['favicon.ico', 'icon.svg', 'apple-touch-icon-180x180.png'],
    manifest: {
      name: 'Study Tool',
      short_name: 'Study Tool',
      description: 'Offline study for certification exams such as CompTIA A+ and Network+.',
      theme_color: '#171717',
      background_color: '#ffffff',
      display: 'standalone',
      start_url: '.',
      scope: '.',
      icons: [
        { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
        { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
        { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: {
      globPatterns: ['**/*.{html,js,css,woff2,svg}'],
      // The app is in English, so it does not need the font's letters for other languages.
      globIgnores: ['**/geist-{cyrillic,cyrillic-ext,latin-ext,vietnamese}-*.woff2'],
      // An Exam's Question file must be pre-cached however large it grows.
      maximumFileSizeToCacheInBytes: 20 * 1024 * 1024,
      cleanupOutdatedCaches: true,
      // The page of a first visit is served from the device as soon as the files are stored, so
      // an Exam can be opened with no connection without opening the app again.
      clientsClaim: true,
    },
  })
}

// GitHub Pages serves the app from /<repo-name>/.
export default defineConfig({
  base: '/Study-Tool/',
  plugins: [questionBankCheck(), react(), tailwindcss(), offlineApp()],
  build: {
    rolldownOptions: {
      output: {
        // One file for each Exam's Questions, which the app loads when the Exam is needed.
        codeSplitting: {
          groups: [
            {
              name: (id) => /\/content\/[^/]+\/([^/]+)\/questions\//.exec(id)?.[1]?.replace(/^/, 'questions-') ?? null,
            },
          ],
        },
      },
    },
  },
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./test/setup.ts'],
  },
})
