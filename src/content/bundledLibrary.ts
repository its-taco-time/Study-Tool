import { loadLibraryInParts } from './library'

/** The Certifications and the outline of each Exam, in the app's first file. */
const outlineFiles = import.meta.glob(['/content/*/certification.json', '/content/*/*/exam.json'], {
  eager: true,
  import: 'default',
})

/** The real Questions. The build puts each Exam's in a file of its own, which is loaded when needed. */
const questionFiles = import.meta.glob('/content/*/*/questions/*.json', { import: 'default' })

/** The addresses of the images that Questions use. The service worker pre-caches the files. */
const imageAddresses = import.meta.glob<string>('/content/**/*.svg', { eager: true, query: '?url', import: 'default' })

export const bundledLibrary = loadLibraryInParts(outlineFiles, questionFiles, imageAddresses)
