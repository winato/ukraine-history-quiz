import mongoose from 'mongoose'
import * as cheerio from 'cheerio'
import { Question, type QuestionDifficulty, type QuestionOption } from '../models/Question'

const MONGODB_URI = process.env.MONGODB_URI ?? 'mongodb://localhost:27017/ukraine-quiz'

// НМТ 2026 Історія України — all available test sessions on zno.osvita.ua
const NMT_2026_TEST_IDS: ReadonlyArray<number> = [713, 848, 849]

const CORRECT_ANSWER_INDEX: Readonly<Record<string, number>> = { a: 0, b: 1, c: 2, d: 3 }

const OPTIONS_PER_QUESTION = 4
const MIN_QUESTION_TEXT_LENGTH = 20

// cheerio's element selection, derived so the script doesn't import domhandler (cheerio's own dependency)
type TaskCard = ReturnType<ReturnType<cheerio.CheerioAPI['root']>['find']>

interface ScrapedQuestion {
  readonly text: string
  readonly options: ReadonlyArray<QuestionOption>
  readonly category: string
  readonly difficulty: QuestionDifficulty
}

const fetchTestPage = async (testId: number): Promise<string> => {
  const fetchResponse = await fetch(`https://zno.osvita.ua/ukraine-history/${testId}/`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; seed-script/1.0)' },
  })
  if (!fetchResponse.ok) {
    throw new Error(`Failed to fetch test ${testId}: ${fetchResponse.status}`)
  }
  return fetchResponse.text()
}

const readAnswerOptions = (page: cheerio.CheerioAPI, taskCard: TaskCard): Array<string> =>
  taskCard
    .find('.answer')
    .toArray()
    .map((answerElement) => {
      const answer = page(answerElement)
      return answer.text().replace(answer.find('.marker').text(), '').trim()
    })

// Options that are bare numbers or letters refer to a map or picture the app can't show
const isTextOption = (optionText: string): boolean => optionText.length > 2 && !/^\d+$/.test(optionText)

// Image-based tasks and tasks without four text options are skipped: the quiz shows text only
const parseTaskCard = (page: cheerio.CheerioAPI, taskCard: TaskCard, testId: number): ScrapedQuestion | null => {
  const questionBlock = taskCard.find('.question')
  if (questionBlock.find('img').length > 0) return null

  const questionText = questionBlock.text().trim()
  if (questionText.length < MIN_QUESTION_TEXT_LENGTH) return null

  const answerOptions = readAnswerOptions(page, taskCard)
  if (answerOptions.length !== OPTIONS_PER_QUESTION || !answerOptions.every(isTextOption)) return null

  // The correct answer sits in a hidden input: value="a" | "b" | "c" | "d"
  const correctAnswerLetter = taskCard.find('input[name="result"]').val()
  const correctAnswerIndex = typeof correctAnswerLetter === 'string' ? CORRECT_ANSWER_INDEX[correctAnswerLetter] : undefined
  if (correctAnswerIndex === undefined) return null

  return {
    text: questionText,
    options: answerOptions.map((optionText, optionIndex) => ({
      text: optionText,
      isCorrect: optionIndex === correctAnswerIndex,
    })),
    category: `НМТ 2026 (варіант ${testId})`,
    difficulty: 'medium',
  }
}

const parseQuestionsFromPage = (html: string, testId: number): Array<ScrapedQuestion> => {
  const page = cheerio.load(html)
  const scrapedQuestions = page('.task-card')
    .toArray()
    .map((taskCardElement) => parseTaskCard(page, page(taskCardElement), testId))
    .filter((scrapedQuestion): scrapedQuestion is ScrapedQuestion => scrapedQuestion !== null)

  console.log(`  Test ${testId}: scraped ${scrapedQuestions.length} text-only questions`)
  return scrapedQuestions
}

const scrapeTest = async (testId: number): Promise<Array<ScrapedQuestion>> => {
  console.log(`Fetching НМТ 2026 test ${testId}...`)
  return parseQuestionsFromPage(await fetchTestPage(testId), testId)
}

const scrapeAllTests = async (): Promise<Array<ScrapedQuestion>> => {
  const questionsPerTest = await Promise.all(NMT_2026_TEST_IDS.map(scrapeTest))
  return questionsPerTest.flat()
}

const seed = async (): Promise<void> => {
  await mongoose.connect(MONGODB_URI)
  console.log('Connected to MongoDB\n')

  console.log('Scraping НМТ 2026 questions from zno.osvita.ua...')
  const questions = await scrapeAllTests()
  console.log(`\nTotal text-only questions scraped: ${questions.length}`)

  await Question.deleteMany({})
  console.log('Cleared existing questions')

  await Question.insertMany(questions)
  console.log(`Seeded ${questions.length} real НМТ 2026 questions\n`)

  await mongoose.disconnect()
}

try {
  await seed()
} catch (seedError: unknown) {
  console.error('Seed failed:', seedError)
  process.exit(1)
}
