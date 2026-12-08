import { describe, expect, it } from 'vitest'
import { joinRequestSummary } from './joinRequestSummary'

const base = {
    requestId: 1,
    memberId: 2,
    name: '윤서준',
    requestedAt: '2026-12-05T11:00:00'
}

describe('승인제 신청자 한 줄 소개(N-B7)', () => {
    it('밥약 수와 소개를 함께 보인다', () => {
        expect(
            joinRequestSummary({
                ...base,
                meetingCount: 3,
                bio: ' 학식 좋아해요 '
            })
        ).toBe('밥약 3번 · 학식 좋아해요')
    })
    it('밥약이 없으면 첫 밥약이라고 알린다', () => {
        expect(joinRequestSummary({ ...base, meetingCount: 0, bio: '' })).toBe(
            '첫 밥약'
        )
    })
    it('옛 서버(값 없음)면 빈 문자열', () => {
        expect(joinRequestSummary(base)).toBe('')
    })
})
