import mongoose from 'mongoose'
import { backfillLegacyAttempts } from './backfill-attempts.core'

const MONGODB_URI = process.env.MONGODB_URI ?? 'mongodb://localhost:27017/ukraine-quiz'

const shouldApply = process.argv.includes('--apply')

const runBackfill = async (): Promise<void> => {
  await mongoose.connect(MONGODB_URI)
  const { missingCounts, fixableCount, updatedCount, unfixableIds } = await backfillLegacyAttempts({ shouldApply })

  console.log(`Database: ${mongoose.connection.name}`)
  Object.entries(missingCounts).forEach(([field, attemptCount]) => {
    console.log(`  without ${field}: ${attemptCount}`)
  })
  console.log(
    shouldApply
      ? `Updated ${updatedCount} attempts.`
      : `${fixableCount} attempts to update. Dry run, nothing written: add "-- --apply" to write.`,
  )

  if (unfixableIds.length > 0) {
    console.error(`${unfixableIds.length} attempts lack data that can't be derived, left as they are:`)
    console.error(unfixableIds.join('\n'))
    process.exitCode = 1
  }
  await mongoose.disconnect()
}

try {
  await runBackfill()
} catch (backfillError: unknown) {
  console.error(backfillError)
  process.exit(1)
}
