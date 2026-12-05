// E-03, A-10: 초대 코드는 한 명만 쓸 수 있다. 시트를 열면 코드를 받아 보이고, 쓰인 코드면 복사할 때 새 코드를 받는다.
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest'

const api = vi.hoisted(() => ({
    getMyReferrals: vi.fn(),
    createReferral: vi.fn(),
    redeemReferral: vi.fn(),
    getReferralStatus: vi.fn()
}))
vi.mock('@/apis/referral', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/apis/referral')
    return { ...actual, ...api }
})
vi.mock('@/assets/graphics', () => ({ RandomCouponGraphic: () => null }))
vi.mock('@/components', async () => ({
    BaseModal: (await import('./BaseModal')).BaseModal
}))
// 아이콘(svg?react)은 이 설정에서 컴포넌트가 아니다. 어떤 이름이든 빈 컴포넌트로
vi.mock(
    '@/assets/icons',
    () =>
        new Proxy(
            {},
            {
                has: (_t, key) => key !== 'then',
                get: (_t, key) =>
                    key === 'then' || key === '__esModule'
                        ? undefined
                        : () => null
            }
        )
)

import { savePendingReferralCode } from '@/apis/referral'
import { FriendInviteModal } from './FriendInviteModal'

// jsdom 은 popover 를 모른다. 열림 상태와 toggle 이벤트만 흉내 낸다.
beforeAll(() => {
    const proto = HTMLElement.prototype as HTMLElement & {
        showPopover: () => void
        hidePopover: () => void
    }
    const open = new WeakSet<Element>()
    const fire = (el: Element, newState: string) => {
        const e = new Event('toggle')
        Object.assign(e, { newState })
        el.dispatchEvent(e)
    }
    proto.showPopover = function () {
        open.add(this)
        fire(this, 'open')
    }
    proto.hidePopover = function () {
        open.delete(this)
        fire(this, 'closed')
    }
    const matches = Element.prototype.matches
    Element.prototype.matches = function (sel: string) {
        if (sel === ':popover-open') return open.has(this)
        return matches.call(this, sel)
    }
})

const item = (code: string, used = false) => ({
    code,
    createdAt: '2026-12-01T09:00:00',
    expiresAt: '2099-01-01T00:00:00',
    used,
    usedByMemberId: used ? 9 : null,
    usedByUserName: used ? '서연' : null
})
const writeText = vi.fn()

function openSheet() {
    const qc = new QueryClient({
        defaultOptions: { queries: { retry: false } }
    })
    const { container } = render(
        <QueryClientProvider client={qc}>
            <FriendInviteModal id="invite" />
        </QueryClientProvider>
    )
    const el = container.querySelector('#invite') as HTMLElement & {
        showPopover: () => void
    }
    act(() => el.showPopover())
}
const codeValue = () => screen.getByLabelText('내 초대 코드 값').textContent

beforeEach(() => {
    localStorage.clear()
    api.getReferralStatus.mockResolvedValue({ data: null })
    api.redeemReferral.mockResolvedValue(undefined)
    writeText.mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true
    })
})
afterEach(() => {
    cleanup()
    vi.clearAllMocks()
    vi.useRealTimers()
})

describe('친구 초대 시트: 1회용 초대 코드', () => {
    it('코드가 없어도 열면 새 코드를 받아 보인다(A-10)', async () => {
        api.getMyReferrals.mockResolvedValue({ data: [] })
        api.createReferral.mockResolvedValue({
            data: { code: 'NEW1', link: 'https://x/invite?code=NEW1' }
        })
        openSheet()
        await waitFor(() => expect(codeValue()).toBe('NEW1'))
        expect(api.createReferral).toHaveBeenCalledTimes(1)
        expect(
            screen.getByText(/링크 하나로 한 명이 가입할 수 있어요/)
        ).toBeTruthy()
    })

    it('쓸 수 있는 코드가 있으면 새로 만들지 않는다', async () => {
        api.getMyReferrals.mockResolvedValue({ data: [item('OLD1')] })
        openSheet()
        await waitFor(() => expect(codeValue()).toBe('OLD1'))
        fireEvent.click(screen.getByText('초대 링크 복사하기'))
        await waitFor(() =>
            expect(screen.getByText('초대 링크를 복사했어요.')).toBeTruthy()
        )
        expect(writeText.mock.calls[0][0]).toContain('code=OLD1')
        expect(api.createReferral).not.toHaveBeenCalled()
    })

    it('연 뒤 시간이 지나 그 코드가 쓰였으면 복사할 때 새 코드를 받아 복사한다', async () => {
        vi.useFakeTimers({ toFake: ['Date'] })
        vi.setSystemTime(new Date('2026-12-05T10:00:00Z'))
        api.getMyReferrals.mockResolvedValue({ data: [item('OLD1')] })
        openSheet()
        await waitFor(() => expect(codeValue()).toBe('OLD1'))

        // 친구가 OLD1 로 가입했다
        vi.setSystemTime(new Date('2026-12-05T10:05:00Z'))
        api.getMyReferrals.mockResolvedValue({ data: [item('OLD1', true)] })
        api.createReferral.mockResolvedValue({
            data: { code: 'NEW2', link: 'https://x/invite?code=NEW2' }
        })
        fireEvent.click(screen.getByText('초대 링크 복사하기'))
        await waitFor(() =>
            expect(
                screen.getByText(
                    '앞 링크로 친구가 가입해서 새 초대 링크를 복사했어요.'
                )
            ).toBeTruthy()
        )
        expect(writeText.mock.calls[0][0]).toContain('code=NEW2')
        expect(codeValue()).toBe('NEW2')
    })

    it('코드를 못 받으면 다시 받기 버튼', async () => {
        api.getMyReferrals.mockRejectedValue(new Error('down'))
        openSheet()
        const retry = await screen.findByRole('button', {
            name: '코드를 받지 못했어요. 다시 받기'
        })
        api.getMyReferrals.mockResolvedValue({ data: [item('OK1')] })
        fireEvent.click(retry)
        await waitFor(() => expect(codeValue()).toBe('OK1'))
    })

    it('로그인한 채 초대 링크로 왔으면 열 때 그 코드를 한 번 등록한다', async () => {
        api.getMyReferrals.mockResolvedValue({ data: [item('MINE')] })
        savePendingReferralCode('FRIEND9')
        openSheet()
        await waitFor(() =>
            expect(api.redeemReferral).toHaveBeenCalledWith('FRIEND9')
        )
        expect(api.redeemReferral).toHaveBeenCalledTimes(1)
        await waitFor(() =>
            expect(localStorage.getItem('pendingReferralCode')).toBeNull()
        )
    })
})
