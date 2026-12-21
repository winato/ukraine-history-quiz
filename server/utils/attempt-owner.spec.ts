import { beforeEach, describe, expect, it } from 'vitest'
import {
  FAKE_EVENT,
  GUEST_ID,
  mockConnectToDatabase,
  resetHandlerSpec,
  signInAsUser,
  signOut,
  USER_ID,
  withGuestCookie,
} from '~~/tests/unit/server/handler-harness'
import { nitroGlobals } from '~~/tests/unit/server/nitro-globals'
import { fakeTestAttemptModel, getFakeAttempts, insertFakeAttempt } from '~~/tests/unit/server/fake-models'

const { claimGuestAttempts, claimGuestSession, ownerFilter, resolveAttemptOwner } = await import('./attempt-owner')

const DUPLICATE_KEY_ERROR = Object.assign(new Error('E11000 duplicate key error'), { code: 11000 })

describe('ownerFilter', () => {
  it('scopes a user by userId and a guest by guestId only', () => {
    expect(ownerFilter({ kind: 'user', userId: USER_ID })).toEqual({ userId: USER_ID })
    expect(ownerFilter({ kind: 'guest', guestId: GUEST_ID })).toEqual({ guestId: GUEST_ID })
  })
})

describe('claimGuestAttempts', () => {
  beforeEach(() => {
    resetHandlerSpec()
  })

  it('moves the guest\'s attempts to the user and drops guestId, leaving other guests alone', async () => {
    insertFakeAttempt({ guestId: GUEST_ID, status: 'completed' })
    insertFakeAttempt({ guestId: 'guest-2', status: 'completed' })

    await claimGuestAttempts(GUEST_ID, USER_ID)

    const [claimedAttempt, otherGuestAttempt] = getFakeAttempts()
    expect(claimedAttempt).toMatchObject({ userId: USER_ID })
    expect(claimedAttempt).not.toHaveProperty('guestId')
    expect(otherGuestAttempt).toMatchObject({ guestId: 'guest-2' })
    expect(otherGuestAttempt).not.toHaveProperty('userId')
  })

  it('is idempotent', async () => {
    insertFakeAttempt({ guestId: GUEST_ID, status: 'completed' })

    await claimGuestAttempts(GUEST_ID, USER_ID)
    await claimGuestAttempts(GUEST_ID, USER_ID)

    expect(getFakeAttempts()).toMatchObject([{ userId: USER_ID }])
  })

  it('retries without in-progress attempts when the user already has an active one (duplicate key)', async () => {
    fakeTestAttemptModel.updateMany.mockRejectedValueOnce(DUPLICATE_KEY_ERROR)
    insertFakeAttempt({ guestId: GUEST_ID, status: 'in_progress' })
    insertFakeAttempt({ guestId: GUEST_ID, status: 'completed' })

    await claimGuestAttempts(GUEST_ID, USER_ID)

    expect(fakeTestAttemptModel.updateMany).toHaveBeenLastCalledWith(
      { guestId: GUEST_ID, status: 'completed' },
      expect.anything(),
    )
    expect(getFakeAttempts().map((attempt) => attempt.userId?.toString())).toEqual([undefined, USER_ID.toString()])
  })

  it('rethrows other database errors', async () => {
    fakeTestAttemptModel.updateMany.mockRejectedValueOnce(new Error('connection lost'))
    await expect(claimGuestAttempts(GUEST_ID, USER_ID)).rejects.toThrow('connection lost')
  })
})

describe('claimGuestSession', () => {
  beforeEach(() => {
    resetHandlerSpec()
  })

  it('does nothing without a guest cookie', async () => {
    await claimGuestSession(FAKE_EVENT, USER_ID)

    expect(fakeTestAttemptModel.updateMany).not.toHaveBeenCalled()
    expect(nitroGlobals.deleteCookie).not.toHaveBeenCalled()
  })

  it('claims the guest\'s attempts and clears the cookie', async () => {
    withGuestCookie()
    insertFakeAttempt({ guestId: GUEST_ID, status: 'completed' })

    await claimGuestSession(FAKE_EVENT, USER_ID)

    expect(getFakeAttempts()).toMatchObject([{ userId: USER_ID }])
    expect(nitroGlobals.deleteCookie).toHaveBeenCalledWith(FAKE_EVENT, 'uhq-guest', expect.anything())
  })
})

describe('resolveAttemptOwner', () => {
  beforeEach(() => {
    resetHandlerSpec()
    signOut()
  })

  it('answers 401 without a session and a cookie, before touching the database', async () => {
    await expect(resolveAttemptOwner(FAKE_EVENT, { allowGuest: true })).rejects.toMatchObject({ statusCode: 401 })
    expect(mockConnectToDatabase).not.toHaveBeenCalled()
  })

  it('answers 401 to a guest on a user-only handler', async () => {
    withGuestCookie()
    await expect(resolveAttemptOwner(FAKE_EVENT, { allowGuest: false })).rejects.toMatchObject({ statusCode: 401 })
  })

  it('answers 401 for a tampered cookie', async () => {
    nitroGlobals.getCookie.mockReturnValue('forged')
    nitroGlobals.unsealSession.mockRejectedValue(new Error('bad seal'))
    await expect(resolveAttemptOwner(FAKE_EVENT, { allowGuest: true })).rejects.toMatchObject({ statusCode: 401 })
  })

  it('resolves a guest when guests are allowed', async () => {
    withGuestCookie()

    await expect(resolveAttemptOwner(FAKE_EVENT, { allowGuest: true })).resolves.toEqual({
      kind: 'guest',
      guestId: GUEST_ID,
    })
    expect(mockConnectToDatabase).toHaveBeenCalledOnce()
  })

  it('resolves the user without claiming when there is no guest cookie', async () => {
    signInAsUser()

    await expect(resolveAttemptOwner(FAKE_EVENT, { allowGuest: false })).resolves.toEqual({
      kind: 'user',
      userId: USER_ID,
    })
    expect(fakeTestAttemptModel.updateMany).not.toHaveBeenCalled()
    expect(nitroGlobals.deleteCookie).not.toHaveBeenCalled()
  })

  it('prefers the user over a guest cookie, claims the guest\'s attempts once and clears the cookie', async () => {
    signInAsUser()
    withGuestCookie()
    insertFakeAttempt({ guestId: GUEST_ID, status: 'completed' })

    await expect(resolveAttemptOwner(FAKE_EVENT, { allowGuest: false })).resolves.toEqual({
      kind: 'user',
      userId: USER_ID,
    })

    expect(getFakeAttempts()).toMatchObject([{ userId: USER_ID }])
    expect(getFakeAttempts()[0]).not.toHaveProperty('guestId')
    expect(nitroGlobals.deleteCookie).toHaveBeenCalledOnce()
    expect(mockConnectToDatabase).toHaveBeenCalledOnce()
  })
})
