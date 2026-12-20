// A dedicated port and database keep e2e runs isolated from a locally running dev server
// and from real seeded questions, which would make scores non-deterministic
export const E2E_PORT = 3001
export const E2E_BASE_URL = `http://localhost:${E2E_PORT}`
export const E2E_MONGODB_URI = 'mongodb://localhost:27017/ukraine-quiz-e2e'
export const E2E_QUIZ_DURATION_SECONDS = 15
// Long enough to answer a few tasks of each type and reload, short enough for a timeout spec to wait it out
export const E2E_EXAM_DURATION_SECONDS = 45
