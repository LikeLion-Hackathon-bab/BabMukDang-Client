import { describe, expect, it } from 'vitest'

import {
    isInternalPath,
    notificationKind,
    notificationTarget,
    safeExternalUrl
} from './notificationKinds'

// ALARM type 17개(친구 요청 2개 포함)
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
    'COUPON_ISSUED',
    'FRIEND_REQUEST_RECEIVED',
    'FRIEND_REQUEST_ACCEPTED'
]

describe('notificationKind (F25)', () => {
    it('계약의 17종 모두 기본값이 아닌 이동 문구를 가진다', () => {
        for (const type of CONTRACT_TYPES) {
            expect(notificationKind(type).action, type).not.toBe('자세히 보기')
        }
    })
    it('운영 조치 알림은 이의 제기·게시글로 안내한다(E-05)', () => {
        expect(notificationKind('CONTENT_HIDDEN').action).toBe('이의 제기하기')
        expect(notificationKind('CONTENT_RESTORED').action).toBe('밥 인증 보기')
        expect(
            isInternalPath(
                '/settings/inquiries/new?appeal=article-8',
                'https://app.invalid'
            )
        ).toBe(true)
    })
    it('문의 답변 알림은 내 문의 상세로 안내한다(TimeToEat #826)', () => {
        expect(notificationKind('INQUIRY_ANSWERED')).toEqual({
            icon: 'comment',
            action: '답변 보기'
        })
        expect(
            isInternalPath('/settings/inquiries/12', 'https://app.invalid')
        ).toBe(true)
    })
    it('모집이 끝난 내 공고 알림은 다른 공고 알림과 같이 공고 보기로 안내한다(TimeToEat #506)', () => {
        expect(notificationKind('ANNOUNCEMENT_EXPIRED')).toEqual({
            icon: 'matching',
            action: '공고 보기'
        })
    })
    it('밥약·대기실에서 빠진 알림은 실제로 열리는 곳에 맞춰 버튼 문구를 바꾼다(C-UX1)', () => {
        expect(
            notificationKind('MEETING_LEFT', '/announcement/waiting/21').action
        ).toBe('대기실 입장하기')
        expect(
            notificationKind('MEETING_LEFT', '/invitation/waiting/7').action
        ).toBe('대기실 입장하기')
        expect(
            notificationKind('MEETING_LEFT', '/matching?tab=announcement')
                .action
        ).toBe('공고 보기')
        expect(
            notificationKind('MEETING_LEFT', '/meeting?detail=ANNOUNCEMENT:1')
                .action
        ).toBe('밥약 보기')
        expect(notificationKind('MEETING_LEFT').action).toBe('밥약 보기')
        expect(notificationKind('MEETING_LEFT', null).icon).toBe('people')
        // 다른 type 은 주소와 상관없이 그대로
        expect(
            notificationKind('MEETING_CONFIRMED', '/announcement/waiting/1')
                .action
        ).toBe('밥약 보기')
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
        ['/friends/requests', true],
        ['/friend-profile?memberId=12', true],
        ['//evil.example/x', false],
        ['/\\evil.example', false],
        ['/\t/evil.example/x', false],
        ['/\n/evil.example/x', false],
        ['/\r/evil.example/x', false],
        ['/post/1\u0000', false],
        ['/post/1\\..\\x', false],
        ['https://example.org', false],
        ['javascript:alert(1)', false],
        [null, false]
    ])('%j → %s', (url, expected) => {
        expect(isInternalPath(url)).toBe(expected)
    })
    it('해석한 주소의 origin 이 앱과 같아야 한다', () => {
        expect(
            isInternalPath('/post/7', 'https://babmuckdang.vercel.app')
        ).toBe(true)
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

// C-GP3: 거절 알림 버튼은 '다른 친구 초대하기'인데 서버 주소 /matching 은 공고 탭을 연다
describe('notificationTarget (C-GP3)', () => {
    it('초대 거절 알림은 매칭의 초대장 탭을 연다', () => {
        expect(notificationTarget('INVITATION_REJECTED', '/matching')).toBe(
            '/matching?tab=invitation'
        )
        expect(notificationKind('INVITATION_REJECTED').action).toBe(
            '다른 친구 초대하기'
        )
    })

    it('다른 알림·다른 주소는 그대로 둔다', () => {
        expect(
            notificationTarget(
                'ANNOUNCEMENT_JOINED',
                '/matching?tab=announcement'
            )
        ).toBe('/matching?tab=announcement')
        expect(notificationTarget('JOIN_REJECTED', '/matching')).toBe(
            '/matching'
        )
        expect(
            notificationTarget(
                'INVITATION_REJECTED',
                '/matching?tab=invitation'
            )
        ).toBe('/matching?tab=invitation')
    })
})
