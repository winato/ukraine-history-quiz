import mongoose from 'mongoose'
import { backfillLegacyAttempts } from './backfill-attempts.core'
import { runDbScript } from './script-db'

const shouldApply = process.argv.includes('--apply')

const runBackfill = async (): Promise<void> => {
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
}

await runDbScript(runBackfill)
