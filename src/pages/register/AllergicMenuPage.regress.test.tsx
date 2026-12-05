// A-03: 가입 저장이 끝나면 화면을 이미 떠났어도 가입 완료로 남기고,
// 다른 곳에서 먼저 가입을 마쳐 막혔으면 남은 초대 코드를 한 번만 등록해 보고 지운다.
import { act, cleanup, render } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const cb = vi.hoisted(() => ({
    ok: null as null | ((r: { prefsSkipped: boolean }) => Promise<void>),
    err: null as null | ((e: unknown) => void)
}))
const referral = vi.hoisted(() => ({
    read: vi.fn<() => string | null>(),
    clear: vi.fn(),
    redeem: vi.fn<(code: string) => Promise<void>>()
}))
const show = vi.hoisted(() => vi.fn())

vi.mock('@/components', () => ({
    ActionToast: () => null,
    CardChoice: () => null,
    CustomFoodInput: () => null,
    NextButton: () => null
}))
vi.mock('@/query/registerQuery', () => ({
    ONBOARDING_STATUS_KEY: ['onboardingStatus'],
    useSubmitOnboarding: (
        ok: (r: { prefsSkipped: boolean }) => Promise<void>,
        err: (e: unknown) => void
    ) => {
        cb.ok = ok
        cb.err = err
        return { mutate: vi.fn(), isPending: false }
    }
}))
vi.mock('@/apis/referral', () => ({
    readPendingReferralCode: () => referral.read(),
    clearPendingReferralCode: () => referral.clear(),
    redeemReferral: (code: string) => referral.redeem(code)
}))
vi.mock('@/query/referralQuery', () => ({
    redeemSuccessMessage: async () => '초대 코드를 등록했어요.',
    redeemErrorMessage: () => '등록하지 못했어요.'
}))
vi.mock('@/apis/upload', () => ({ isUploadFileError: () => false }))
vi.mock('@/components/features/terms', () => ({
    useAllergyConsent: () => ({
        ensure: async () => true,
        declineMessage: (m: string) => m,
        sheet: null
    })
}))
vi.mock('@/store', async importOriginal => ({
    ...(await importOriginal<typeof import('@/store')>()),
    useNoticeStore: (pick: (s: { show: typeof show }) => unknown) =>
        pick({ show })
}))

import { useRegisterStore } from '@/store/registerStore'
import { AllergicMenuPage } from './AllergicMenuPage'

const draw = () => {
    const qc = new QueryClient()
    const view = render(
        <QueryClientProvider client={qc}>
            <MemoryRouter initialEntries={['/allergic-menu']}>
                <AllergicMenuPage />
            </MemoryRouter>
        </QueryClientProvider>
    )
    return { qc, view }
}

describe('AllergicMenuPage 가입 완료 표시(A-03)', () => {
    beforeEach(() => {
        referral.read.mockReturnValue(null)
        referral.clear.mockReset()
        referral.redeem.mockReset().mockResolvedValue(undefined)
        show.mockReset()
        useRegisterStore.setState({ completed: false })
    })
    afterEach(cleanup)

    it('저장이 끝나기 전에 화면을 떠났어도 가입 완료로 남긴다', async () => {
        const { qc, view } = draw()
        view.unmount()
        expect(qc.getQueryData(['onboardingStatus'])).toBeUndefined()
        await act(() => cb.ok!({ prefsSkipped: false }))
        expect(qc.getQueryData(['onboardingStatus'])).toBe(true)
    })

    it('화면이 남아 있으면 완료 화면으로 넘어가며 내려갈 때 남긴다', async () => {
        const { qc, view } = draw()
        await act(() => cb.ok!({ prefsSkipped: false }))
        expect(qc.getQueryData(['onboardingStatus'])).toBeUndefined()
        view.unmount()
        expect(qc.getQueryData(['onboardingStatus'])).toBe(true)
    })

    it('이미 가입한 계정이면 남은 초대 코드를 한 번 등록해 보고 지운다', async () => {
        referral.read.mockReturnValue('ABC123')
        const { qc } = draw()
        await act(async () => {
            cb.err!({
                response: {
                    status: 409,
                    data: { code: 'ONBOARDING_ALREADY_DONE' }
                }
            })
        })
        expect(qc.getQueryData(['onboardingStatus'])).toBe(true)
        expect(referral.clear).toHaveBeenCalledTimes(1)
        expect(referral.redeem).toHaveBeenCalledWith('ABC123')
        expect(show).toHaveBeenCalledWith(
            '이미 가입을 마친 계정이에요. 홈으로 이동했어요.'
        )
        expect(show).toHaveBeenLastCalledWith('초대 코드를 등록했어요.')
    })

    it('초대 코드 등록이 실패해도 조용히 넘긴다', async () => {
        referral.read.mockReturnValue('ABC123')
        referral.redeem.mockRejectedValue(new Error('used'))
        draw()
        await act(async () => {
            cb.err!({
                response: {
                    status: 409,
                    data: { code: 'ONBOARDING_ALREADY_DONE' }
                }
            })
        })
        expect(referral.clear).toHaveBeenCalledTimes(1)
        expect(show).toHaveBeenCalledTimes(1)
    })
})
