import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { test as base } from '@playwright/test'

const DIST = path.resolve(import.meta.dirname, '../dist')
const BASE = '/Study-Tool/'

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
}

/** The built app on a web server of its own, as GitHub Pages serves it. */
interface BuiltApp {
  url: string
  /** From now on the server has a new version of the app. */
  publishNewVersion(): void
}

export const test = base.extend<{ app: BuiltApp }>({
  // Playwright reads the fixtures a fixture needs from this pattern, even when there are none.
  // oxlint-disable-next-line no-empty-pattern
  app: async ({}, provide) => {
    if (!fs.existsSync(path.join(DIST, 'sw.js'))) throw new Error('There is no built app. Run "npm run build" first.')
    let isNewVersion = false

    const server = http.createServer((request, response) => {
      const { pathname } = new URL(request.url!, 'http://localhost')
      const file = path.join(DIST, pathname.slice(BASE.length) || 'index.html')
      if (!pathname.startsWith(BASE) || !file.startsWith(DIST) || !fs.existsSync(file)) {
        response.writeHead(404).end()
        return
      }
      response.writeHead(200, { 'Content-Type': CONTENT_TYPES[path.extname(file)] ?? 'application/octet-stream' })
      response.write(fs.readFileSync(file))
      // The browser sees a new version when a single byte of the service worker differs.
      if (isNewVersion && pathname.endsWith('/sw.js')) response.write('\n// A new version')
      response.end()
    })
    await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve))

    await provide({
      url: `http://localhost:${(server.address() as AddressInfo).port}${BASE}`,
      publishNewVersion() {
        isNewVersion = true
      },
    })
    server.closeAllConnections()
    server.close()
  },
})

export { expect } from '@playwright/test'
