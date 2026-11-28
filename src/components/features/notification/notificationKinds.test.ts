import { describe, expect, it } from 'vitest'

import {
    isInternalPath,
    notificationKind,
    safeExternalUrl
} from './notificationKinds'

// 계약 qa-cloud/contracts/notification-types.md 의 ALARM type 15개
const CONTRACT_TYPES = [
    'POST_TAGGED',
    'POST_LIKED',
    'COMMENT_CREATED',
    'REPLY_CREATED',
    'ANNOUNCEMENT_JOINED',
    'MATCHING_COMPLETED',
    'INVITATION_SENT',
    'INVITATION_ACCEPTED',
    'INVITATION_REJECTED',
    'MEETING_COORDINATING',
    'MEETING_CONFIRMED',
    'MEETING_REMINDER',
    'REFERRAL_ACTIVITY',
    'CHALLENGE_ACHIEVED',
    'COUPON_ISSUED'
]

describe('notificationKind (F25)', () => {
    it('계약의 15종 모두 기본값이 아닌 이동 문구를 가진다', () => {
        for (const type of CONTRACT_TYPES) {
            expect(notificationKind(type).action, type).not.toBe('자세히 보기')
        }
    })
    it('모르는 type 은 기본 카드로 보인다', () => {
        expect(notificationKind('SOMETHING_NEW')).toEqual({
            icon: 'matching',
            action: '자세히 보기'
        })
    })
})

describe('isInternalPath', () => {
    it.each([
        ['/post/7?comment=3', true],
        ['/meeting?type=INVITATION&id=4', true],
        ['//evil.example/x', false],
        ['/\\evil.example', false],
        ['https://example.org', false],
        ['javascript:alert(1)', false],
        [null, false]
    ])('%s → %s', (url, expected) => {
        expect(isInternalPath(url)).toBe(expected)
    })
})

describe('safeExternalUrl', () => {
    it('http(s) 만 링크로 만든다', () => {
        expect(safeExternalUrl('https://example.org/news/1')).toBe(
            'https://example.org/news/1'
        )
        expect(safeExternalUrl('javascript:alert(1)')).toBeNull()
        expect(safeExternalUrl('data:text/html,hi')).toBeNull()
        expect(safeExternalUrl('not a url')).toBeNull()
        expect(safeExternalUrl(null)).toBeNull()
    })
})
