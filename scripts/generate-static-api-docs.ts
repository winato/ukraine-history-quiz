import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { openApiDocument } from '../shared/contract/openapi'
import { renderApiDocsPage } from '../server/utils/api-docs-page'

// A static build (PR mock preview) has no server routes, so `/docs` is written out as files.
// The spec URL is relative: the preview lives under a sub-path whose name isn't known here
const DOCS_DIR = resolve(import.meta.dirname, '../.output/public/docs')

await mkdir(DOCS_DIR, { recursive: true })
await writeFile(resolve(DOCS_DIR, 'openapi.json'), `${JSON.stringify(openApiDocument, null, 2)}\n`)
await writeFile(resolve(DOCS_DIR, 'index.html'), renderApiDocsPage('openapi.json'))

console.log(`Static API docs written to ${DOCS_DIR}`)
