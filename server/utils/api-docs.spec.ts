import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nitroGlobals } from '~~/tests/unit/server/nitro-globals'
import { assertApiDocsEnabled } from './api-docs'
import { renderApiDocsPage } from './api-docs-page'

describe('assertApiDocsEnabled', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // Vitest is not `nuxt dev` (`import.meta.dev` is unset), so these cover a built app
  it('allows the docs when NUXT_API_DOCS is on', () => {
    nitroGlobals.useRuntimeConfig.mockReturnValue({ quizDurationSeconds: 600, apiDocs: true } as never)
    expect(() => assertApiDocsEnabled()).not.toThrow()
  })

  it.each([
    ['off', false],
    ['unset', undefined],
    ['a non-boolean string', 'true'],
  ])('answers 404 when NUXT_API_DOCS is %s', (_case, apiDocs) => {
    nitroGlobals.useRuntimeConfig.mockReturnValue({ quizDurationSeconds: 600, apiDocs } as never)
    expect(() => assertApiDocsEnabled()).toThrow(expect.objectContaining({ statusCode: 404 }))
  })
})

describe('renderApiDocsPage', () => {
  it('mounts Scalar on #app with the given spec URL', () => {
    const page = renderApiDocsPage('/pr-preview/pr-1/docs/openapi.json')

    expect(page).toMatch(/^<!doctype html>/)
    expect(page).toContain('<div id="app"></div>')
    expect(page).toContain("Scalar.createApiReference('#app', { url: \"/pr-preview/pr-1/docs/openapi.json\" })")
  })

  it('embeds the spec URL as a JSON string, so quotes can\'t break out of the script', () => {
    expect(renderApiDocsPage('/spec".json')).toContain('{ url: "/spec\\".json" }')
  })
})
