import { describe, expect, it } from 'vitest'
import type { PostResponse } from '@/apis/dto'
import {
    JOIN_REQUEST_POLL_MS,
    hasJoinRequestWaiting,
    joinRequestPollInterval
} from './joinRequestPolling'

const post = (over: Partial<PostResponse> = {}): PostResponse =>
    ({
        postId: 1,
        author: { authorId: 9 },
        participants: [],
        status: 'OPEN',
        ...over
    }) as unknown as PostResponse

describe('승인제 신청 결과 폴링', () => {
    it('목록이 없으면 묻지 않는다', () => {
        expect(joinRequestPollInterval(undefined, '1')).toBe(false)
        expect(joinRequestPollInterval([], '1')).toBe(false)
    })

    it('내 신청이 승인 대기 중이면 짧게 다시 묻는다', () => {
        const list = [post(), post({ postId: 2, myRequest: 'PENDING' })]
        expect(hasJoinRequestWaiting(list, '1')).toBe(true)
        expect(joinRequestPollInterval(list, '1')).toBe(JOIN_REQUEST_POLL_MS)
    })

    it('거절·승인 결과를 받으면 멈춘다', () => {
        expect(
            joinRequestPollInterval([post({ myRequest: 'REJECTED' })], '1')
        ).toBe(false)
        expect(joinRequestPollInterval([post({ myRequest: null })], '1')).toBe(
            false
        )
    })

    it('내가 올린 승인제 공고가 모집 중이면 새 신청을 보려고 묻는다', () => {
        const mine = post({ approvalRequired: true })
        expect(hasJoinRequestWaiting([mine], '9')).toBe(true)
        expect(hasJoinRequestWaiting([mine], 9 as unknown as string)).toBe(true)
    })

    it('승인제가 아니거나 마감된 내 공고, 남의 승인제 공고는 묻지 않는다', () => {
        expect(hasJoinRequestWaiting([post()], '9')).toBe(false)
        expect(
            hasJoinRequestWaiting(
                [post({ approvalRequired: true, status: 'CLOSED' })],
                '9'
            )
        ).toBe(false)
        expect(
            hasJoinRequestWaiting([post({ approvalRequired: true })], '1')
        ).toBe(false)
        expect(
            hasJoinRequestWaiting([post({ approvalRequired: true })], null)
        ).toBe(false)
    })
})
