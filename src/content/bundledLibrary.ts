import { loadLibrary } from './library'

/** The real content, bundled into the app at build time. */
const contentFiles = import.meta.glob('/content/**/*.json', { eager: true, import: 'default' })

/** The addresses of the images that Questions use. The service worker pre-caches the files. */
const imageAddresses = import.meta.glob<string>('/content/**/*.svg', { eager: true, query: '?url', import: 'default' })

export const bundledLibrary = loadLibrary(contentFiles, imageAddresses)
