// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'

// Encodes the project code style (const-only, arrow functions, no loops, no in-place mutation,
// `Array<T>`, template → script → style), so it is enforced by CI instead of review
const BANNED_SYNTAX = [
  { selector: 'VariableDeclaration[kind="let"]', message: 'Use const: create a new variable instead of reassigning.' },
  { selector: 'ForStatement', message: 'Loops are banned: use map/filter/reduce/find/some/every.' },
  { selector: 'ForInStatement', message: 'Loops are banned: use Object.entries/keys with array methods.' },
  { selector: 'ForOfStatement', message: 'Loops are banned: use map/filter/reduce/find/some/every.' },
  { selector: 'WhileStatement', message: 'Loops are banned: use array methods or recursion.' },
  { selector: 'DoWhileStatement', message: 'Loops are banned: use array methods or recursion.' },
]

// `sort` is left out (Mongoose queries use `.sort({ ... })`; arrays use `toSorted`), and so is `router.push`
const BANNED_ARRAY_MUTATION = {
  selector:
    'CallExpression[callee.property.name=/^(push|pop|shift|unshift|splice)$/]:not([callee.object.name=/^router$/i])',
  message: 'Do not mutate arrays: use spread, filter, slice or toSpliced.',
}

export default withNuxt(
  {
    ignores: ['app/api/generated/**', 'public/mockServiceWorker.js', '.claude/**', 'openapi/**'],
  },
  {
    rules: {
      'no-var': 'error',
      'prefer-const': 'error',
      'no-restricted-syntax': ['error', ...BANNED_SYNTAX, BANNED_ARRAY_MUTATION],
      'func-style': ['error', 'expression'],
      'prefer-arrow-callback': 'error',
      'prefer-template': 'error',
      'object-shorthand': 'error',
      '@typescript-eslint/array-type': ['error', { default: 'generic', readonly: 'generic' }],
      '@typescript-eslint/no-explicit-any': 'error',
      'vue/block-order': ['error', { order: ['template', 'script', 'style'] }],
      // Optional props are typed `T | undefined` via defineProps<...>(); a default would only restate that
      'vue/require-default-prop': 'off',
      'vue/html-self-closing': ['warn', { html: { void: 'any' } }],
    },
  },
  {
    // Specs collect requests and events from callbacks; pushing into a local array is the plain way to do that
    files: ['**/*.spec.ts', 'tests/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...BANNED_SYNTAX],
    },
  },
)
