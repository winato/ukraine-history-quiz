// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const APP_DIRECTORY = resolve(import.meta.dirname, '../../app')

const readAppFile = (relativePath: string): string => readFileSync(resolve(APP_DIRECTORY, relativePath), 'utf8')

const themeStylesheet = readAppFile('assets/css/theme.css')

const getThemeTokens = (selector: string): ReadonlyArray<string> => {
  const blockStart = themeStylesheet.indexOf(`${selector} {`)
  const block = themeStylesheet.slice(blockStart, themeStylesheet.indexOf('\n}', blockStart))
  return [...block.matchAll(/^ {2}(--[\w-]+):/gm)].map(([, tokenName]) => tokenName ?? '')
}

const HARDCODED_COLOR = /#[\da-f]{3,8}\b|\b(?:rgb|hsl)a?\(|:\s*(?:white|black)\b/i

const toStyles = (source: string): string => source.slice(source.indexOf('<style'))

const vueFiles = readdirSync(APP_DIRECTORY, { recursive: true, encoding: 'utf8' }).filter((path) => path.endsWith('.vue'))

describe('theme tokens', () => {
  const lightTokens = getThemeTokens(':root')

  it('have a value in both themes', () => {
    expect(lightTokens.length).toBeGreaterThan(0)
    expect(getThemeTokens(':root.dark')).toEqual(lightTokens)
  })

  it('match the Sass aliases one to one', () => {
    const aliasedTokens = [...readAppFile('assets/scss/_variables.scss').matchAll(/var\((--[\w-]+)\)/g)].map(
      ([, tokenName]) => tokenName,
    )
    expect(aliasedTokens.toSorted()).toEqual(lightTokens.toSorted())
  })

  it('are the only colors in components, pages and mixins', () => {
    const filesWithHardcodedColors = vueFiles.filter((path) => HARDCODED_COLOR.test(toStyles(readAppFile(path))))
    expect(vueFiles.length).toBeGreaterThan(0)
    expect(filesWithHardcodedColors).toEqual([])
    expect(readAppFile('assets/scss/_mixins.scss')).not.toMatch(HARDCODED_COLOR)
  })
})
