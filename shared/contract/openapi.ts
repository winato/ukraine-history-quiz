import { createDocument } from 'zod-openapi'
import type { ZodOpenApiResponseObject } from 'zod-openapi'
import type { ZodType } from 'zod'
import { errorResponseSchema } from './common'
import { questionListResponseSchema } from './questions'
import {
  submitTestPayloadSchema,
  submitTestResultSchema,
  testAttemptDetailSchema,
  testAttemptIdParamsSchema,
  testAttemptListResponseSchema,
} from './tests'
import { registerPayloadSchema, registeredUserSchema } from './auth'

const jsonResponse = (description: string, schema: ZodType): ZodOpenApiResponseObject => ({
  description,
  content: { 'application/json': { schema } },
})

const errorResponse = (description: string): ZodOpenApiResponseObject =>
  jsonResponse(description, errorResponseSchema)

const UNAUTHORIZED = errorResponse('No active session')

/**
 * The API contract: the single source of truth for request and response shapes.
 * `npm run api:generate` turns it into `openapi/openapi.json` and the typed client in `app/api/generated`.
 */
export const openApiDocument = createDocument({
  openapi: '3.1.0',
  info: {
    title: 'Ukraine History Quiz API',
    version: '1.0.0',
  },
  tags: [
    { name: 'questions', description: 'Quiz questions' },
    { name: 'tests', description: 'Test attempts of the current user' },
    { name: 'auth', description: 'Registration' },
  ],
  paths: {
    '/api/questions': {
      get: {
        operationId: 'listQuestions',
        tags: ['questions'],
        summary: 'Get 10 random questions for a new quiz',
        responses: {
          200: jsonResponse('Random questions without correct answers', questionListResponseSchema),
          401: UNAUTHORIZED,
        },
      },
    },
    '/api/tests': {
      get: {
        operationId: 'listTestAttempts',
        tags: ['tests'],
        summary: 'List test attempts of the current user, newest first',
        responses: {
          200: jsonResponse('Test attempt summaries', testAttemptListResponseSchema),
          401: UNAUTHORIZED,
        },
      },
      post: {
        operationId: 'submitTest',
        tags: ['tests'],
        summary: 'Submit answers and save a graded test attempt',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: submitTestPayloadSchema } },
        },
        responses: {
          200: jsonResponse('Graded attempt', submitTestResultSchema),
          400: errorResponse('Invalid body or unknown question'),
          401: UNAUTHORIZED,
        },
      },
    },
    '/api/tests/{id}': {
      get: {
        operationId: 'getTestAttempt',
        tags: ['tests'],
        summary: 'Get a test attempt with per-question review',
        requestParams: { path: testAttemptIdParamsSchema },
        responses: {
          200: jsonResponse('Test attempt details', testAttemptDetailSchema),
          400: errorResponse('Invalid attempt ID'),
          401: UNAUTHORIZED,
          404: errorResponse('Attempt not found or owned by another user'),
        },
      },
      delete: {
        operationId: 'deleteTestAttempt',
        tags: ['tests'],
        summary: 'Permanently delete a test attempt of the current user',
        requestParams: { path: testAttemptIdParamsSchema },
        responses: {
          204: { description: 'Deleted' },
          400: errorResponse('Invalid attempt ID'),
          401: UNAUTHORIZED,
          404: errorResponse('Attempt not found or owned by another user'),
        },
      },
    },
    '/api/auth/register': {
      post: {
        operationId: 'registerUser',
        tags: ['auth'],
        summary: 'Create an account with email and password',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: registerPayloadSchema } },
        },
        responses: {
          200: jsonResponse('Created user', registeredUserSchema),
          400: errorResponse('Invalid email or password'),
          409: errorResponse('Email already registered'),
        },
      },
    },
  },
})
