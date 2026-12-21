import mongoose from 'mongoose'

const MONGODB_URI = process.env.MONGODB_URI ?? 'mongodb://localhost:27017/ukraine-quiz'

/** Runs a CLI script's work on an open connection; a failure is logged and exits with code 1. */
export const runDbScript = async (runScript: () => Promise<void>): Promise<void> => {
  try {
    await mongoose.connect(MONGODB_URI)
    await runScript()
    await mongoose.disconnect()
  } catch (scriptError: unknown) {
    console.error(scriptError)
    process.exit(1)
  }
}
