import { faker } from '@faker-js/faker'
import { defineConfig } from 'orval'

// A quiz question always has 4 options, so mocked arrays have 4 items and indexes stay within them
const MOCK_ARRAY_LENGTH = 4

export default defineConfig({
  quizApi: {
    input: './openapi/openapi.json',
    output: {
      mode: 'tags-split',
      target: './app/api/generated/endpoints',
      schemas: './app/api/generated/model',
      client: 'vue-query',
      httpClient: 'fetch',
      mock: {
        generators: [{ type: 'msw' }],
      },
      clean: true,
      override: {
        mutator: {
          path: './app/api/fetcher.ts',
          name: 'apiFetcher',
        },
        fetch: {
          // The mutator throws on non-2xx (ofetch), so hooks get the body itself, not a { status, data } wrapper
          includeHttpResponseReturnType: false,
        },
        query: {
          signal: true,
        },
        operations: {
          // History is loaded page by page on scroll; `cursor` becomes TanStack's pageParam
          listTestAttempts: {
            query: { useQuery: false, useInfinite: true, useInfiniteQueryParam: 'cursor' },
          },
          listExamAttempts: {
            query: { useQuery: false, useInfinite: true, useInfiniteQueryParam: 'cursor' },
          },
        },
        // These functions are serialized into the generated *.msw.ts files, so they may only use `faker`
        mock: {
          arrayMin: MOCK_ARRAY_LENGTH,
          arrayMax: MOCK_ARRAY_LENGTH,
          properties: {
            id: () => faker.database.mongodbObjectId(),
            questionId: () => faker.database.mongodbObjectId(),
            text: () => faker.lorem.sentence(),
            questionText: () => faker.lorem.sentence(),
            category: () => faker.helpers.arrayElement(['Київська Русь', 'Козацька доба', 'XX століття']),
            email: () => faker.internet.email(),
            score: () => faker.number.int({ min: 0, max: 10 }),
            totalQuestions: () => 10,
            // Mistakes summary: a realistic count, so the mistakes card in the mock preview isn't a 16-digit number
            count: () => faker.number.int({ min: 0, max: 12 }),
            selectedOptionIndex: () => faker.number.int({ min: 0, max: 3 }),
            correctOptionIndex: () => faker.number.int({ min: 0, max: 3 }),
            completedAt: () => faker.date.recent({ days: 30 }).toISOString(),
            startedAt: () => faker.date.recent({ days: 30 }).toISOString(),
            expiresAt: () => faker.date.soon({ days: 1 }).toISOString(),
            serverNow: () => faker.date.recent({ days: 1 }).toISOString(),
            // A random cursor would make every mocked history endless
            nextCursor: () => null,
            activeAttemptId: () => faker.database.mongodbObjectId(),
            token: () => faker.string.alphanumeric(32),
            // Not shared yet, so the mock preview starts with the share button
            shareToken: () => null,
            slug: () => faker.helpers.arrayElement(['nmt-2026-demo', 'nmt-2025-demo', 'nmt-2024-demo', 'nmt-2023-demo']),
            // Tasks 28–30: at most three of seven options, unique (the contract refines it)
            markedOptionIndexes: () =>
              faker.helpers.arrayElements([0, 1, 2, 3, 4, 5, 6], { min: 0, max: 3 }).toSorted((first, second) => first - second),
          },
        },
      },
    },
  },
})
