import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { openApiDocument } from '../shared/contract/openapi'

const OUTPUT_PATH = resolve(import.meta.dirname, '../openapi/openapi.json')

await mkdir(dirname(OUTPUT_PATH), { recursive: true })
await writeFile(OUTPUT_PATH, `${JSON.stringify(openApiDocument, null, 2)}\n`)

console.log(`OpenAPI spec written to ${OUTPUT_PATH}`)
