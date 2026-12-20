import mongoose from 'mongoose'
import { apiError } from '~~/server/utils/api-errors'
import { connectToDatabase } from '~~/server/utils/db'

interface HealthStatus {
  readonly status: 'ok'
}

// Below a typical probe timeout (Docker: 5 s). Without it an unreachable MongoDB holds the request for
// Mongoose's 30 s server selection, and the probe times out instead of getting a 503
const DATABASE_PING_TIMEOUT_MILLISECONDS = 3000

const databaseUnavailable = (cause?: unknown): Error => apiError('DATABASE_UNAVAILABLE', { cause })

const pingDatabase = async (): Promise<void> => {
  await connectToDatabase()
  const database = mongoose.connection.db
  if (!database) throw databaseUnavailable()
  await database.admin().ping()
}

const rejectAfter = (milliseconds: number): Promise<never> =>
  new Promise((_resolve, reject) => {
    setTimeout(() => reject(new Error(`Database ping timed out after ${milliseconds} ms`)), milliseconds).unref()
  })

/**
 * Readiness probe for a load balancer or container healthcheck: 200 once MongoDB answers a ping, 503
 * otherwise. Outside `/api`, so it is not part of the API contract and needs no session.
 */
export default defineEventHandler(async (): Promise<HealthStatus> => {
  try {
    await Promise.race([pingDatabase(), rejectAfter(DATABASE_PING_TIMEOUT_MILLISECONDS)])
  } catch (pingError: unknown) {
    throw databaseUnavailable(pingError)
  }
  return { status: 'ok' }
})
