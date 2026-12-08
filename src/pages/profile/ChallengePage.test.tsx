import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

const q = vi.hoisted(() => ({ useMyChallenge: vi.fn() }))
vi.mock('@/apis/client', () => ({ client: {}, tokenSubject: () => null }))
vi.mock('@/query/challengeQuery', () => ({
    useMyChallenge: q.useMyChallenge,
    useClaimChallengeReward: () => ({ mutate: vi.fn(), isPending: false })
}))
vi.mock('@/assets/graphics', () => {
    const g = () => null
    return {
        ChallengeDay0: g,
        ChallengeDay1: g,
        ChallengeDay2: g,
        ChallengeDay3: g,
        ChallengeDay4: g,
        ChallengeDay5: g,
        ChallengeDay6: g,
        ChallengeDay7: g,
        RandomCouponGraphic: g
    }
})
vi.mock('@/components', () => ({
    ActionToast: () => null,
    MutalButton: ({ text }: { text: string }) => <button>{text}</button>
}))
vi.mock('@/hooks', () => ({
    useHeader: () => ({ setTitle: vi.fn(), resetHeader: vi.fn() })
}))

import { ChallengePage } from './ChallengePage'

function renderWith(days: boolean[], extra: Record<string, unknown> = {}) {
    q.useMyChallenge.mockReturnValue({
        data: {
            data: {
                week: {
                    days,
                    completed: days.filter(Boolean).length,
                    goal: 7
                },
                month: { count: 0, goal: 31 },
                weekRewardAvailable: false,
                monthRewardAvailable: false,
                ...extra
            }
        },
        isLoading: false,
        isError: false,
        refetch: vi.fn()
    })
    render(
        <MemoryRouter>
            <ChallengePage />
        </MemoryRouter>
    )
}

describe('챌린지 규칙 안내(E-16)', () => {
    afterEach(() => {
        cleanup()
        vi.clearAllMocks()
    })

    it('연속 규칙과 인정되는 글을 화면에 적는다', () => {
        renderWith([false, false, false, false, false, false, false])
        expect(screen.getByText(/7일 연속 하면 쿠폰을 받아요/)).toBeTruthy()
        expect(screen.getByText(/하루라도 빠지면 1일째부터/)).toBeTruthy()
        expect(screen.getByText(/메뉴를 고른 글만 인증으로 쳐요/)).toBeTruthy()
        expect(screen.getByRole('status').textContent).toBe(
            '오늘 인증하면 1일째부터 시작해요.'
        )
    })

    it('하루 빠진 뒤에는 최근 7일 올린 날 수가 아니라 연속 일수를 보인다', () => {
        // 최근 7일 중 6일 올렸지만 사흘 전에 빠졌다: 연속 2일
        renderWith([true, true, true, false, true, true, false])
        expect(screen.getByLabelText('밥 인증 연속 2/7일')).toBeTruthy()
        expect(screen.getByRole('status').textContent).toBe(
            '어제까지 연속 2일째예요. 오늘 인증하면 3일째가 돼요.'
        )
    })

    it('7일을 채우면 쿠폰 받기를 안내한다', () => {
        renderWith([true, true, true, true, true, true, true], {
            weekRewardAvailable: true
        })
        expect(screen.getByRole('status').textContent).toBe(
            '7일 연속 인증을 채웠어요! 쿠폰을 받아 가세요.'
        )
        expect(screen.getByRole('button', { name: '쿠폰 받기' })).toBeTruthy()
    })
})
