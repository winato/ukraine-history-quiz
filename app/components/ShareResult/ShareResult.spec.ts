import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import ShareResult from './ShareResult.vue'

const SHARE_URL = 'https://quiz.test/base/r/share-token'

const mockShare = vi.fn()
const mockRevoke = vi.fn()
const mockWriteText = vi.fn()
const isSharing = ref(false)

vi.mock('vue-router', () => ({ useRouter: () => ({ resolve: (path: string) => ({ href: `/base${path}` }) }) }))
vi.mock('~/composables/useQuiz', () => ({
  useShareTestAttempt: () => ({ mutateAsync: mockShare, isPending: isSharing }),
  useRevokeTestAttemptShare: () => ({ mutateAsync: mockRevoke, isPending: ref(false) }),
}))
vi.stubGlobal('useRequestURL', () => new URL('https://quiz.test/base/quiz/results/attempt-1'))

const mountShareResult = (shareToken: string | null): VueWrapper => {
  const wrapper = mount(ShareResult, { props: { attemptId: 'attempt-1', shareToken }, attachTo: document.body })
  // The real mutations update the cached attempt, which changes the prop
  mockShare.mockImplementation(async () => {
    await wrapper.setProps({ shareToken: 'share-token' })
    return { token: 'share-token' }
  })
  mockRevoke.mockImplementation(async () => {
    await wrapper.setProps({ shareToken: null })
  })
  return wrapper
}

const clickButton = async (wrapper: VueWrapper, label: string): Promise<void> => {
  await wrapper.findAll('button').find((button) => button.text() === label)?.trigger('click')
  await flushPromises()
}

const getStatus = (wrapper: VueWrapper): string => wrapper.find('[role="status"]').text()

describe('ShareResult', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    document.body.innerHTML = ''
    isSharing.value = false
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: mockWriteText }, configurable: true })
  })

  it('offers only sharing while there is no link', () => {
    const wrapper = mountShareResult(null)
    expect(wrapper.findAll('button').map((button) => button.text())).toEqual(['Поділитися'])
    expect(wrapper.find('input').exists()).toBe(false)
    expect(getStatus(wrapper)).toBe('')
  })

  it('creates the link, copies it and moves focus to it', async () => {
    const wrapper = mountShareResult(null)

    await clickButton(wrapper, 'Поділитися')

    expect(mockShare).toHaveBeenCalledWith({ id: 'attempt-1' })
    expect(mockWriteText).toHaveBeenCalledWith(SHARE_URL)
    expect(wrapper.find('input').element.value).toBe(SHARE_URL)
    expect(document.activeElement).toBe(wrapper.find('input').element)
    expect(getStatus(wrapper)).toBe('Посилання скопійовано')
  })

  it('keeps the link on screen when the browser refuses the clipboard', async () => {
    mockWriteText.mockRejectedValue(new Error('NotAllowedError'))
    const wrapper = mountShareResult(null)

    await clickButton(wrapper, 'Поділитися')

    expect(wrapper.find('input').element.value).toBe(SHARE_URL)
    expect(getStatus(wrapper)).toContain('Не вдалося скопіювати')
  })

  it('copies the link of an already shared result', async () => {
    const wrapper = mountShareResult('share-token')

    await clickButton(wrapper, 'Скопіювати')

    expect(mockShare).not.toHaveBeenCalled()
    expect(mockWriteText).toHaveBeenCalledWith(SHARE_URL)
    expect(getStatus(wrapper)).toBe('Посилання скопійовано')
  })

  it('revokes the link and moves focus back to the share button', async () => {
    const wrapper = mountShareResult('share-token')

    await clickButton(wrapper, 'Скасувати доступ')

    expect(mockRevoke).toHaveBeenCalledWith({ id: 'attempt-1' })
    expect(wrapper.find('input').exists()).toBe(false)
    expect(document.activeElement?.textContent?.trim()).toBe('Поділитися')
    expect(getStatus(wrapper)).toContain('Доступ скасовано')
  })

  it('reports a failed share and a failed revoke', async () => {
    const unsharedWrapper = mountShareResult(null)
    mockShare.mockRejectedValue(new Error('Request failed'))
    await clickButton(unsharedWrapper, 'Поділитися')
    expect(getStatus(unsharedWrapper)).toContain('Не вдалося створити посилання')
    expect(mockWriteText).not.toHaveBeenCalled()

    const sharedWrapper = mountShareResult('share-token')
    mockRevoke.mockRejectedValue(new Error('Request failed'))
    await clickButton(sharedWrapper, 'Скасувати доступ')
    expect(getStatus(sharedWrapper)).toContain('Не вдалося скасувати доступ')
    expect(sharedWrapper.find('input').exists()).toBe(true)
  })

  it('blocks a second click while the link is being created', () => {
    isSharing.value = true
    expect(mountShareResult(null).find('button').attributes('disabled')).toBeDefined()
  })
})
