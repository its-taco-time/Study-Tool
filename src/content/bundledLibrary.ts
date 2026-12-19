import { loadLibrary } from './library'

/** The real content, bundled into the app at build time. */
const contentFiles = import.meta.glob('/content/**/*.json', { eager: true, import: 'default' })

export const bundledLibrary = loadLibrary(contentFiles)
