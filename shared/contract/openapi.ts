import { createDocument } from 'zod-openapi'
import type { ZodOpenApiResponseObject } from 'zod-openapi'
import type { ZodType } from 'zod'
import { errorResponseSchema } from './common'
import {
  mistakesSummarySchema,
  saveTestAnswerPayloadSchema,
  sharedResultParamsSchema,
  sharedResultSchema,
  shareLinkSchema,
  startTestAttemptPayloadSchema,
  submitTestPayloadSchema,
  submitTestResultSchema,
  testAttemptDetailSchema,
  testAttemptIdParamsSchema,
  testAttemptListQuerySchema,
  testAttemptListResponseSchema,
  testAttemptSessionSchema,
} from './tests'
import { registerPayloadSchema, registeredUserSchema } from './auth'
import { guestSessionSchema } from './guest'
import {
  examAttemptDetailSchema,
  examAttemptIdParamsSchema,
  examAttemptListQuerySchema,
  examAttemptListResponseSchema,
  examAttemptSessionSchema,
  examAttemptSummarySchema,
  examSlugParamsSchema,
  examVariantListSchema,
  saveExamAnswerPayloadSchema,
  startExamAttemptPayloadSchema,
  submitExamAttemptPayloadSchema,
} from './exams'

const jsonResponse = (description: string, schema: ZodType): ZodOpenApiResponseObject => ({
  description,
  content: { 'application/json': { schema } },
})

const errorResponse = (description: string): ZodOpenApiResponseObject =>
  jsonResponse(description, errorResponseSchema)

const UNAUTHORIZED = errorResponse('No user session (a guest cookie is not enough)')
const UNAUTHORIZED_OR_GUEST = errorResponse('Neither a user session nor a guest cookie')
const INVALID_ATTEMPT_ID = errorResponse('Invalid attempt ID')
const ATTEMPT_NOT_FOUND = errorResponse('Attempt not found or owned by another user')
const EXAM_ATTEMPT_NOT_FOUND = errorResponse('Exam attempt not found or owned by another user')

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
    { name: 'tests', description: 'Test attempts of the current user or guest' },
    { name: 'auth', description: 'Registration' },
    { name: 'guest', description: 'Guest mode: one quiz without registration' },
    { name: 'exams', description: 'Full НМТ exam: a 60-minute attempt on one demo variant, users only' },
  ],
  paths: {
    '/api/tests': {
      get: {
        operationId: 'listTestAttempts',
        tags: ['tests'],
        summary: 'List completed test attempts of the current user, newest first, 10 per page',
        requestParams: { query: testAttemptListQuerySchema },
        responses: {
          200: jsonResponse('A page of test attempt summaries', testAttemptListResponseSchema),
          400: errorResponse('Invalid cursor'),
          401: UNAUTHORIZED,
        },
      },
    },
    '/api/tests/start': {
      post: {
        operationId: 'startTestAttempt',
        tags: ['tests'],
        summary: 'Start a test attempt with 10 questions, or resume the active one',
        description:
          'A user or guest has at most one active attempt. It is resumed when `mode` is omitted or matches; an ' +
          'active attempt in another mode answers 409 unless `finishActiveAttempt` is set, which grades it from ' +
          'its saved answers first. `random` issues 10 random questions; `mistakes` issues up to 10 of the ' +
          'questions whose latest answer was incorrect. ' +
          'The time limit is the full duration for 10 questions and proportionally less for fewer. The deadline ' +
          'is set once, at creation, and is never extended. A guest (cookie from `POST /api/guest/session`) gets ' +
          'one attempt: once it is completed, further starts answer 403.',
        requestBody: {
          required: false,
          content: { 'application/json': { schema: startTestAttemptPayloadSchema } },
        },
        responses: {
          200: jsonResponse('The active attempt, resumed with its saved answers', testAttemptSessionSchema),
          201: jsonResponse('A new attempt', testAttemptSessionSchema),
          401: UNAUTHORIZED_OR_GUEST,
          400: errorResponse('Invalid body'),
          403: errorResponse('Guest already completed an attempt: `message` asks to register'),
          409: errorResponse('An active attempt in another mode; resend with `finishActiveAttempt` to replace it'),
          422: errorResponse('`mode: mistakes` but there are no mistakes'),
          503: errorResponse('No questions available'),
        },
      },
    },
    '/api/tests/mistakes/summary': {
      get: {
        operationId: 'getMistakesSummary',
        tags: ['tests'],
        summary: 'Count the questions whose latest answer in a completed attempt was incorrect',
        responses: {
          200: jsonResponse('Number of current mistakes', mistakesSummarySchema),
          401: UNAUTHORIZED,
        },
      },
    },
    '/api/tests/{id}': {
      get: {
        operationId: 'getTestAttempt',
        tags: ['tests'],
        summary: 'Get a completed test attempt with per-question review',
        requestParams: { path: testAttemptIdParamsSchema },
        responses: {
          200: jsonResponse('Test attempt details', testAttemptDetailSchema),
          400: INVALID_ATTEMPT_ID,
          401: UNAUTHORIZED_OR_GUEST,
          404: ATTEMPT_NOT_FOUND,
          409: errorResponse('Attempt still in progress'),
        },
      },
      delete: {
        operationId: 'deleteTestAttempt',
        tags: ['tests'],
        summary: 'Permanently delete a test attempt of the current user, or abandon the active one',
        requestParams: { path: testAttemptIdParamsSchema },
        responses: {
          204: { description: 'Deleted' },
          400: INVALID_ATTEMPT_ID,
          401: UNAUTHORIZED,
          404: ATTEMPT_NOT_FOUND,
        },
      },
    },
    '/api/tests/{id}/answers': {
      put: {
        operationId: 'saveTestAnswer',
        tags: ['tests'],
        summary: 'Save or clear (`null`) the answer to one question of the active attempt',
        requestParams: { path: testAttemptIdParamsSchema },
        requestBody: {
          required: true,
          content: { 'application/json': { schema: saveTestAnswerPayloadSchema } },
        },
        responses: {
          204: { description: 'Saved' },
          400: errorResponse('Invalid body, foreign question or option index out of range'),
          401: UNAUTHORIZED_OR_GUEST,
          404: ATTEMPT_NOT_FOUND,
          409: errorResponse('Attempt expired or already completed'),
        },
      },
    },
    '/api/tests/{id}/submit': {
      post: {
        operationId: 'submitTest',
        tags: ['tests'],
        summary: 'Submit the final answers and grade the attempt',
        description:
          'In time: grades the body. After the deadline plus a 5 s grace: ignores the body and grades the saved ' +
          'answers (`finishReason: timeout`). An already completed attempt returns its existing result.',
        requestParams: { path: testAttemptIdParamsSchema },
        requestBody: {
          required: true,
          content: { 'application/json': { schema: submitTestPayloadSchema } },
        },
        responses: {
          200: jsonResponse('Graded attempt', submitTestResultSchema),
          400: errorResponse('Invalid body, or answers do not cover exactly the issued questions'),
          401: UNAUTHORIZED_OR_GUEST,
          404: ATTEMPT_NOT_FOUND,
        },
      },
    },
    '/api/tests/{id}/share': {
      post: {
        operationId: 'shareTestAttempt',
        tags: ['tests'],
        summary: 'Create a public link to a completed attempt, or return the existing one',
        requestParams: { path: testAttemptIdParamsSchema },
        responses: {
          200: jsonResponse('Token of the public link', shareLinkSchema),
          400: INVALID_ATTEMPT_ID,
          401: UNAUTHORIZED,
          404: ATTEMPT_NOT_FOUND,
          409: errorResponse('Attempt still in progress'),
        },
      },
      delete: {
        operationId: 'revokeTestAttemptShare',
        tags: ['tests'],
        summary: 'Revoke the public link of an attempt; sharing it again creates a new one',
        requestParams: { path: testAttemptIdParamsSchema },
        responses: {
          204: { description: 'Revoked, or was not shared' },
          400: INVALID_ATTEMPT_ID,
          401: UNAUTHORIZED,
          404: ATTEMPT_NOT_FOUND,
        },
      },
    },
    '/api/shared-results/{token}': {
      get: {
        operationId: 'getSharedResult',
        tags: ['tests'],
        summary: 'Get a shared result by its public token, without authentication',
        requestParams: { path: sharedResultParamsSchema },
        responses: {
          200: jsonResponse('Score, date and per-question review', sharedResultSchema),
          404: errorResponse('Unknown or revoked token'),
        },
      },
    },
    '/api/exams': {
      get: {
        operationId: 'listExamVariants',
        tags: ['exams'],
        summary: 'List the exam variants, newest first, with the user\'s active attempt and best score on each',
        responses: {
          200: jsonResponse('Exam variants', examVariantListSchema),
          401: UNAUTHORIZED,
        },
      },
    },
    '/api/exams/{slug}/start': {
      post: {
        operationId: 'startExamAttempt',
        tags: ['exams'],
        summary: 'Start an exam attempt on a variant, or resume the active one',
        description:
          'A user has at most one active exam attempt (independent of the quiz). An active attempt on the same ' +
          'variant is resumed; one on another variant answers 409 unless `finishActiveAttempt` is set, which ' +
          'grades it from its saved answers first. The deadline is set once, at creation, and is never extended.',
        requestParams: { path: examSlugParamsSchema },
        requestBody: {
          required: false,
          content: { 'application/json': { schema: startExamAttemptPayloadSchema } },
        },
        responses: {
          200: jsonResponse('The active attempt, resumed with its saved answers', examAttemptSessionSchema),
          201: jsonResponse('A new attempt', examAttemptSessionSchema),
          400: errorResponse('Invalid slug or body'),
          401: UNAUTHORIZED,
          404: errorResponse('Unknown exam variant'),
          409: errorResponse('An active attempt on another variant; resend with `finishActiveAttempt` to replace it'),
        },
      },
    },
    '/api/exam-attempts': {
      get: {
        operationId: 'listExamAttempts',
        tags: ['exams'],
        summary: 'List completed exam attempts of the current user, newest first, 10 per page',
        requestParams: { query: examAttemptListQuerySchema },
        responses: {
          200: jsonResponse('A page of exam attempt summaries', examAttemptListResponseSchema),
          400: errorResponse('Invalid cursor'),
          401: UNAUTHORIZED,
        },
      },
    },
    '/api/exam-attempts/{id}': {
      get: {
        operationId: 'getExamAttempt',
        tags: ['exams'],
        summary: 'Get a completed exam attempt with section totals and a per-task review',
        requestParams: { path: examAttemptIdParamsSchema },
        responses: {
          200: jsonResponse('Exam attempt details', examAttemptDetailSchema),
          400: INVALID_ATTEMPT_ID,
          401: UNAUTHORIZED,
          404: EXAM_ATTEMPT_NOT_FOUND,
          409: errorResponse('Attempt still in progress'),
        },
      },
      delete: {
        operationId: 'deleteExamAttempt',
        tags: ['exams'],
        summary: 'Permanently delete an exam attempt of the current user, or abandon the active one',
        requestParams: { path: examAttemptIdParamsSchema },
        responses: {
          204: { description: 'Deleted' },
          400: INVALID_ATTEMPT_ID,
          401: UNAUTHORIZED,
          404: EXAM_ATTEMPT_NOT_FOUND,
        },
      },
    },
    '/api/exam-attempts/{id}/answers': {
      put: {
        operationId: 'saveExamAnswer',
        tags: ['exams'],
        summary: 'Save the answer to one task of the active exam attempt (`null` slots clear it)',
        requestParams: { path: examAttemptIdParamsSchema },
        requestBody: {
          required: true,
          content: { 'application/json': { schema: saveExamAnswerPayloadSchema } },
        },
        responses: {
          204: { description: 'Saved' },
          400: errorResponse('Invalid body, unknown task, answer type not matching the task, or index out of range'),
          401: UNAUTHORIZED,
          404: EXAM_ATTEMPT_NOT_FOUND,
          409: errorResponse('Attempt expired or already completed'),
        },
      },
    },
    '/api/exam-attempts/{id}/submit': {
      post: {
        operationId: 'submitExamAttempt',
        tags: ['exams'],
        summary: 'Submit the final answers and grade the exam attempt',
        description:
          'Blanks are allowed: a task without an answer scores 0. In time: grades the body. After the deadline ' +
          'plus a 5 s grace: ignores the body and grades the saved answers (`finishReason: timeout`). An already ' +
          'completed attempt returns its existing result.',
        requestParams: { path: examAttemptIdParamsSchema },
        requestBody: {
          required: true,
          content: { 'application/json': { schema: submitExamAttemptPayloadSchema } },
        },
        responses: {
          200: jsonResponse('Graded attempt', examAttemptSummarySchema),
          400: errorResponse('Invalid body, duplicate or unknown task, or answer type not matching the task'),
          401: UNAUTHORIZED,
          404: EXAM_ATTEMPT_NOT_FOUND,
        },
      },
    },
    '/api/guest/session': {
      post: {
        operationId: 'createGuestSession',
        tags: ['guest'],
        summary: 'Get a guest identity (httpOnly cookie) to take one quiz without registration',
        description:
          'Reuses a valid guest cookie; otherwise sets a new one (7 days), at most 10 new guest sessions per IP ' +
          'per hour. Registering or signing in moves the guest attempts to the account and clears the cookie.',
        responses: {
          200: jsonResponse('Guest cookie is set', guestSessionSchema),
          409: errorResponse('Already signed in'),
          429: errorResponse('Too many guest sessions from this IP'),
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
          200: jsonResponse('Created user; attempts of a guest cookie are moved to it', registeredUserSchema),
          400: errorResponse('Invalid email or password'),
          409: errorResponse('Email already registered'),
        },
      },
    },
  },
})
