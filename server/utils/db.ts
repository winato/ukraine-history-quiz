import mongoose from 'mongoose'

interface MongooseCache {
  connection: typeof mongoose | null
  promise: Promise<typeof mongoose> | null
}

// Use a module-level cache to reuse the connection across hot reloads in dev
const cache: MongooseCache = {
  connection: null,
  promise: null,
}

export const connectToDatabase = async (): Promise<typeof mongoose> => {
  if (cache.connection) {
    return cache.connection
  }

  if (!cache.promise) {
    const config = useRuntimeConfig()
    const mongodbUri = config.mongodbUri

    if (!mongodbUri) {
      throw new Error('MONGODB_URI is not defined in runtime config')
    }

    cache.promise = mongoose.connect(mongodbUri, {
      bufferCommands: false,
    })
  }

  cache.connection = await cache.promise
  return cache.connection
}
