import type mongoose from 'mongoose'
import type {
  ExamAnswer,
  ExamAttemptDetail,
  ExamAttemptSession,
  ExamAttemptSummary,
  ExamSectionScore,
  ExamTaskResponse,
  ExamTaskReview,
  ExamVariantRef,
} from '#shared/contract/exams'
import type { FinishReason } from '#shared/contract/tests'
import { EXAM_ANSWER_SLOT_COUNT } from '#shared/exam-rules'
import type { ExamTask, ExamVariantData } from '~~/server/data/exams/exam-data.types'
import { EXAM_VARIANTS, getTaskMaxPoints } from '~~/server/data/exams'
import { apiError } from '~~/server/utils/api-errors'
import { completeOnce, findExpiredAttempts } from '~~/server/utils/attempt-lifecycle'
import type { UserAttemptOwner } from '~~/server/utils/attempt-owner'
import { gradeExam } from '~~/server/utils/exam-grading'
import {
  ExamAttempt,
  type ExamAnswerRecord,
  type ExamAttemptDocument,
  type ExamAttemptRecord,
} from '~~/server/models/ExamAttempt'

type GradedExamFields = 'score' | 'maxScore' | 'completedAt' | 'finishReason'

export type CompletedExamAttempt = ExamAttemptRecord & Required<Pick<ExamAttemptRecord, GradedExamFields>>

interface CompleteExamAttemptInput {
  readonly attempt: ExamAttemptRecord
  readonly variant: ExamVariantData
  readonly answers: ReadonlyArray<ExamAnswer>
  readonly finishReason: FinishReason
  readonly now: Date
}

export const getExamDurationSeconds = (): number => Number(useRuntimeConfig().examDurationSeconds)

const EXAM_ATTEMPT_NOT_FOUND = { statusMessage: 'Exam attempt not found' } as const

export const examAttemptNotFound = (): Error => apiError('ATTEMPT_NOT_FOUND', EXAM_ATTEMPT_NOT_FOUND)

const examAttemptDataMissing = (): Error => apiError('DATA_MISSING', { statusMessage: 'Exam attempt data missing' })

const badExamAnswer = (statusMessage: string): Error => apiError('INVALID_SUBMISSION', { statusMessage })

/** The variant for a `slug` from the URL: 404 when there is none. */
export const findExamVariant = (slug: string): ExamVariantData => {
  const variant = EXAM_VARIANTS.find((examVariant) => examVariant.slug === slug)
  if (!variant) throw apiError('EXAM_VARIANT_NOT_FOUND')
  return variant
}

/** The variant a stored attempt was taken on. Variants are never removed, so a missing one is a server error. */
export const getAttemptVariant = (attempt: Pick<ExamAttemptRecord, 'variantSlug'>): ExamVariantData => {
  const variant = EXAM_VARIANTS.find((examVariant) => examVariant.slug === attempt.variantSlug)
  if (!variant) throw examAttemptDataMissing()
  return variant
}

export const isExamAttemptInProgress = (attempt: ExamAttemptRecord): boolean => attempt.status === 'in_progress'

export const toCompletedExamAttempt = <Attempt extends Pick<ExamAttemptRecord, GradedExamFields>>(
  attempt: Attempt,
): Attempt & Required<Pick<ExamAttemptRecord, GradedExamFields>> => {
  const { score, maxScore, completedAt, finishReason } = attempt
  if (score === undefined || maxScore === undefined || !completedAt || !finishReason) throw examAttemptDataMissing()
  return { ...attempt, score, maxScore, completedAt, finishReason }
}

/** Finds an exam attempt of the user; anyone else's is a 404 too, so its existence isn't leaked. */
export const findOwnedExamAttempt = async (
  attemptId: string,
  userId: mongoose.Types.ObjectId,
): Promise<ExamAttemptRecord> => {
  const attempt = await ExamAttempt.findOne({ _id: attemptId, userId }).lean<ExamAttemptRecord>()
  if (!attempt) throw examAttemptNotFound()
  return attempt
}

const answerIndexes = (answer: ExamAnswer): ReadonlyArray<number | null> => {
  if (answer.type === 'single') return [answer.optionIndex]
  if (answer.type === 'matching') return answer.optionIndexes
  if (answer.type === 'ordering') return answer.eventIndexes
  return answer.markedOptionIndexes
}

const taskChoiceCount = (task: ExamTask): number => (task.type === 'ordering' ? task.events : task.options).length

/** 400 unless `answer` belongs to a task of the variant, has its type and picks only existing choices. */
export const assertAnswerFitsVariant = (variant: ExamVariantData, answer: ExamAnswer): void => {
  const task = variant.tasks.find((variantTask) => variantTask.number === answer.taskNumber)
  if (!task) throw badExamAnswer('Task is not part of this exam')
  if (task.type !== answer.type) throw badExamAnswer('Answer type does not match the task')

  const choiceCount = taskChoiceCount(task)
  const isInRange = answerIndexes(answer).every((choiceIndex) => choiceIndex === null || choiceIndex < choiceCount)
  if (!isInRange) throw badExamAnswer('Option index out of range')
}

const emptyAnswerSlots = (): Array<number | null> => Array.from({ length: EXAM_ANSWER_SLOT_COUNT }, () => null)

/** A stored answer in the contract's shape; a blank record becomes an all-`null` (or empty) answer. */
export const toExamAnswer = (answer: ExamAnswerRecord): ExamAnswer => {
  const { taskNumber } = answer
  if (answer.type === 'single') return { taskNumber, type: 'single', optionIndex: answer.optionIndex ?? null }
  if (answer.type === 'matching') {
    return { taskNumber, type: 'matching', optionIndexes: answer.optionIndexes ?? emptyAnswerSlots() }
  }
  if (answer.type === 'ordering') {
    return { taskNumber, type: 'ordering', eventIndexes: answer.eventIndexes ?? emptyAnswerSlots() }
  }
  return { taskNumber, type: 'multiple', markedOptionIndexes: answer.markedOptionIndexes ?? [] }
}

/** The task as the client sees it during the attempt: never with its key. */
export const toExamTask = (task: ExamTask): ExamTaskResponse => {
  const taskBase = { number: task.number, stem: [...task.stem], maxPoints: getTaskMaxPoints(task) }
  if (task.type === 'single') return { ...taskBase, type: 'single', options: [...task.options] }
  if (task.type === 'matching') {
    return { ...taskBase, type: 'matching', items: [...task.items], options: [...task.options] }
  }
  if (task.type === 'ordering') return { ...taskBase, type: 'ordering', events: [...task.events] }
  return { ...taskBase, type: 'multiple', options: [...task.options] }
}

// Spread over the key-less task, so the review shows exactly what the attempt showed
const toExamTaskReview = (task: ExamTask, answerRecord: ExamAnswerRecord | undefined): ExamTaskReview => {
  const points = answerRecord?.points ?? 0
  // A record of another type can only come from a later key fix; it is shown as blank
  const answer = answerRecord?.type === task.type ? toExamAnswer(answerRecord) : undefined
  const clientTask = toExamTask(task)

  if (task.type === 'single' && clientTask.type === 'single') {
    const selectedOptionIndex = answer?.type === 'single' ? answer.optionIndex : null
    return { ...clientTask, points, selectedOptionIndex, correctOptionIndex: task.answer }
  }
  if (task.type === 'matching' && clientTask.type === 'matching') {
    const selectedOptionIndexes = answer?.type === 'matching' ? answer.optionIndexes : emptyAnswerSlots()
    return { ...clientTask, points, selectedOptionIndexes, correctOptionIndexes: [...task.answer] }
  }
  if (task.type === 'ordering' && clientTask.type === 'ordering') {
    const selectedEventIndexes = answer?.type === 'ordering' ? answer.eventIndexes : emptyAnswerSlots()
    return { ...clientTask, points, selectedEventIndexes, correctEventIndexes: [...task.answer] }
  }
  if (task.type === 'multiple' && clientTask.type === 'multiple') {
    const markedOptionIndexes = answer?.type === 'multiple' ? answer.markedOptionIndexes : []
    return { ...clientTask, points, markedOptionIndexes, correctOptionIndexes: [...task.answer] }
  }
  throw examAttemptDataMissing()
}

// Runs of same-type tasks: 1–20, 21–24, 25–27, 28–30 in every НМТ variant
const toSectionScores = (
  tasks: ReadonlyArray<ExamTask>,
  pointsByTaskNumber: ReadonlyMap<number, number>,
): Array<ExamSectionScore> =>
  tasks.reduce<Array<ExamSectionScore>>((sections, task) => {
    const taskPoints = pointsByTaskNumber.get(task.number) ?? 0
    const taskMaxPoints = getTaskMaxPoints(task)
    const currentSection = sections.at(-1)

    if (currentSection?.type !== task.type) {
      return [
        ...sections,
        { type: task.type, firstTaskNumber: task.number, lastTaskNumber: task.number, score: taskPoints, maxScore: taskMaxPoints },
      ]
    }

    return [
      ...sections.slice(0, -1),
      {
        ...currentSection,
        lastTaskNumber: task.number,
        score: currentSection.score + taskPoints,
        maxScore: currentSection.maxScore + taskMaxPoints,
      },
    ]
  }, [])

export const toExamVariantRef = (variant: ExamVariantData): ExamVariantRef => ({
  slug: variant.slug,
  title: variant.title,
  year: variant.year,
})

export const toExamAttemptSession = (
  attempt: ExamAttemptRecord,
  variant: ExamVariantData,
  now: Date,
): ExamAttemptSession => ({
  id: attempt._id.toString(),
  variant: toExamVariantRef(variant),
  tasks: variant.tasks.map(toExamTask),
  savedAnswers: attempt.answers.map(toExamAnswer),
  startedAt: attempt.startedAt.toISOString(),
  expiresAt: attempt.expiresAt.toISOString(),
  serverNow: now.toISOString(),
})

// Spelled out, not derived from the array: that construct breaks Nitro's unimport scan (see quiz-attempts.ts)
type ExamSummaryField = 'variantSlug' | 'score' | 'maxScore' | 'finishReason' | 'startedAt' | 'completedAt'

/** Fields the history list reads: it skips `answers`, the bulk of each document. */
export const EXAM_SUMMARY_FIELDS: ReadonlyArray<ExamSummaryField> = [
  'variantSlug',
  'score',
  'maxScore',
  'finishReason',
  'startedAt',
  'completedAt',
]

/** A summary as read from the database; `toCompletedExamAttempt` turns it into an `ExamSummaryRecord`. */
export type StoredExamSummaryRecord = Pick<ExamAttemptRecord, '_id' | ExamSummaryField>

type ExamSummaryRecord = Pick<CompletedExamAttempt, '_id' | ExamSummaryField>

export const toExamAttemptSummary = (attempt: ExamSummaryRecord): ExamAttemptSummary => ({
  id: attempt._id.toString(),
  variant: toExamVariantRef(getAttemptVariant(attempt)),
  score: attempt.score,
  maxScore: attempt.maxScore,
  finishReason: attempt.finishReason,
  startedAt: attempt.startedAt.toISOString(),
  completedAt: attempt.completedAt.toISOString(),
})

export const toExamAttemptDetail = (attempt: CompletedExamAttempt): ExamAttemptDetail => {
  const variant = getAttemptVariant(attempt)
  const answersByTaskNumber = new Map(attempt.answers.map((answer) => [answer.taskNumber, answer]))
  const pointsByTaskNumber = new Map(attempt.answers.map((answer) => [answer.taskNumber, answer.points ?? 0]))

  return {
    ...toExamAttemptSummary(attempt),
    sections: toSectionScores(variant.tasks, pointsByTaskNumber),
    tasks: variant.tasks.map((task) => toExamTaskReview(task, answersByTaskNumber.get(task.number))),
  }
}

/** Grades and completes an in-progress attempt; concurrent submits grade it once (`completeOnce`). */
export const completeExamAttempt = async ({
  attempt,
  variant,
  answers,
  finishReason,
  now,
}: CompleteExamAttemptInput): Promise<CompletedExamAttempt> => {
  const { gradedAnswers, score, maxScore } = gradeExam(variant, answers)

  const storedAttempt = await completeOnce<ExamAttemptDocument, ExamAttemptRecord>(ExamAttempt, attempt, {
    finishReason,
    now,
    gradedFields: { answers: gradedAnswers, score, maxScore },
    notFound: EXAM_ATTEMPT_NOT_FOUND,
  })

  return toCompletedExamAttempt(storedAttempt)
}

/** Completes an attempt from the answers saved so far: past its deadline, or ended by the user. */
export const completeExamAttemptFromSaved = (
  attempt: ExamAttemptRecord,
  finishReason: FinishReason,
  now: Date,
): Promise<CompletedExamAttempt> =>
  completeExamAttempt({
    attempt,
    variant: getAttemptVariant(attempt),
    answers: attempt.answers.map(toExamAnswer),
    finishReason,
    now,
  })

/** Grades the user's exam attempts past their deadline; exam routes pass it to `defineAttemptHandler` as `finalize`. */
export const finalizeExpiredExamAttempts = async (owner: UserAttemptOwner, now: Date): Promise<void> => {
  const expiredAttempts = await findExpiredAttempts<ExamAttemptDocument, ExamAttemptRecord>(
    ExamAttempt,
    { userId: owner.userId },
    now,
  )

  await Promise.all(
    expiredAttempts.map((expiredAttempt) => completeExamAttemptFromSaved(expiredAttempt, 'timeout', now)),
  )
}
