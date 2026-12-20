const MONGO_DUPLICATE_KEY_ERROR = 11000

/** A write rejected by a unique index: the losing side of a race on a value that must stay unique. */
export const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === MONGO_DUPLICATE_KEY_ERROR
