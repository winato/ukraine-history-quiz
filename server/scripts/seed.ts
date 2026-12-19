import mongoose from 'mongoose'
import * as cheerio from 'cheerio'
import { Question } from '../models/Question'

const MONGODB_URI = process.env.MONGODB_URI ?? 'mongodb://localhost:27017/ukraine-quiz'

// НМТ 2026 Історія України — all available test sessions on zno.osvita.ua
const NMT_2026_TEST_IDS = [713, 848, 849]

const CORRECT_ANSWER_INDEX: Record<string, number> = { a: 0, b: 1, c: 2, d: 3 }

interface ScrapedQuestion {
  text: string
  options: Array<{ text: string; isCorrect: boolean }>
  category: string
  difficulty: 'easy' | 'medium' | 'hard'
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

const parseQuestionsFromPage = (html: string, testId: number): Array<ScrapedQuestion> => {
  const $ = cheerio.load(html)
  const scrapedQuestions: Array<ScrapedQuestion> = []

  $('.task-card').each((_index, element) => {
    const questionEl = $(element)

    // Skip image-based questions (image in the question text)
    const questionDiv = questionEl.find('.question')
    if (questionDiv.find('img').length > 0) return

    const questionText = questionDiv.text().trim()
    if (!questionText || questionText.length < 20) return

    // Extract answer options
    const answerOptions: Array<string> = []
    questionEl.find('.answer').each((_i, answerEl) => {
      const marker = $(answerEl).find('.marker').text()
      const optionText = $(answerEl).text().replace(marker, '').trim()
      answerOptions.push(optionText)
    })

    if (answerOptions.length !== 4) return

    // Skip questions where options are just numbers/letters (image/map based)
    const hasTextOptions = answerOptions.every(
      (optionText) => optionText.length > 2 && !/^\d+$/.test(optionText)
    )
    if (!hasTextOptions) return

    // Correct answer is stored in hidden input: value="a"|"b"|"c"|"d"
    const correctAnswerLetter = questionEl.find('input[name="result"]').val() as string
    const correctAnswerIndex = CORRECT_ANSWER_INDEX[correctAnswerLetter]

    if (correctAnswerIndex === undefined) return

    const questionOptions = answerOptions.map((optionText, optionIndex) => ({
      text: optionText,
      isCorrect: optionIndex === correctAnswerIndex,
    }))

    scrapedQuestions.push({
      text: questionText,
      options: questionOptions,
      category: `НМТ 2026 (варіант ${testId})`,
      difficulty: 'medium',
    })
  })

  console.log(`  Test ${testId}: scraped ${scrapedQuestions.length} text-only questions`)
  return scrapedQuestions
}

const scrapeAllTests = async (): Promise<Array<ScrapedQuestion>> => {
  const allQuestions: Array<ScrapedQuestion> = []

  for (const testId of NMT_2026_TEST_IDS) {
    console.log(`Fetching НМТ 2026 test ${testId}...`)
    const html = await fetchTestPage(testId)
    const pageQuestions = parseQuestionsFromPage(html, testId)
    allQuestions.push(...pageQuestions)
  }

  return allQuestions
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

seed().catch((seedError) => {
  console.error('Seed failed:', seedError)
  process.exit(1)
})
