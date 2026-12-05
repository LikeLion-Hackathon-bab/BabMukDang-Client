import { describe, expect, it } from 'vitest'
import { AxiosError, type AxiosResponse } from 'axios'
import type { PostResponse } from '@/apis/dto'
import {
    canToggleSeatAlert,
    endedPostNotice,
    fillsLastSeat,
    joinCompleteContent,
    isFullPost,
    isPendingResult,
    joinButtonLabel,
    joinStateOf,
    postIdParam,
    seatAlertAfterError
} from './seatAlert'
import { announcementClosedLabel } from './announcementTime'

const post = (over: Partial<PostResponse> = {}): PostResponse => ({
    postId: 7,
    author: { authorId: 1, name: '작성자', profileImageUrl: '' },
    createdAt: '2026-11-29T12:00',
    message: '밥 먹어요',
    meetingAt: '2026-11-29T18:00',
    location: '정문',
    targetCount: 4,
    participants: [],
    status: 'OPEN',
    ...over
})

const httpError = (status: number, message?: string) =>
    new AxiosError('fail', String(status), undefined, undefined, {
        status,
        data: message === undefined ? {} : { message }
    } as AxiosResponse)

describe('참여 상태(E2E-12)', () => {
    it('참여가 먼저고, 다음은 내 신청 상태다', () => {
        expect(joinStateOf(post({ myRequest: 'PENDING' }), true)).toBe('joined')
        expect(joinStateOf(post({ myRequest: 'PENDING' }), false)).toBe(
            'pending'
        )
        expect(joinStateOf(post({ myRequest: 'REJECTED' }), false)).toBe(
            'rejected'
        )
        expect(joinStateOf(post({ myRequest: null }), false)).toBe('none')
        expect(joinStateOf(post(), false)).toBe('none')
    })

    it('참여 응답이 PENDING 일 때만 신청으로 본다. 옛 서버(data 없음)는 참여', () => {
        expect(isPendingResult({ data: { status: 'PENDING' } })).toBe(true)
        expect(isPendingResult({ data: { status: 'JOINED' } })).toBe(false)
        expect(isPendingResult({})).toBe(false)
        expect(isPendingResult(undefined)).toBe(false)
    })

    it('버튼 글자: 승인제는 참여 신청, 대기·거절·마감을 구분한다', () => {
        const label = (o: Partial<Parameters<typeof joinButtonLabel>[0]>) =>
            joinButtonLabel({
                state: 'none',
                approvalRequired: false,
                closedLabel: null,
                pending: false,
                ...o
            })
        expect(label({})).toBe('참여하기')
        expect(label({ approvalRequired: true })).toBe('참여 신청')
        expect(label({ approvalRequired: true, pending: true })).toBe(
            '신청하는 중…'
        )
        expect(label({ pending: true })).toBe('참여하는 중…')
        expect(label({ state: 'pending' })).toBe('승인 대기 중')
        expect(label({ state: 'pending', closedLabel: '마감' })).toBe('마감')
        expect(label({ state: 'rejected', closedLabel: '마감' })).toBe(
            '신청이 거절됐어요'
        )
        expect(label({ state: 'joined', closedLabel: '마감' })).toBe(
            '참여 완료'
        )
        expect(label({ closedLabel: '기간 만료' })).toBe('기간 만료')
    })
})

describe('빈자리 알림 토글(E2E-12)', () => {
    it('자리가 남은 모집 중 공고에는 보이지 않는다(바로 참여하면 된다, B-10)', () => {
        const base = { myId: '2', state: 'none' as const }
        expect(canToggleSeatAlert({ ...base, announcement: post() })).toBe(
            false
        )
        expect(
            canToggleSeatAlert({
                ...base,
                announcement: post({ status: 'CLOSED' })
            })
        ).toBe(false)
    })

    it('인원이 다 차서 마감된 남의 공고에서, 참여·신청하지 않았을 때만 켤 수 있다', () => {
        const base = { myId: '2', state: 'none' as const }
        const full = post({ status: 'CLOSED', closeReason: 'FULL' })
        expect(isFullPost(full)).toBe(true)
        expect(canToggleSeatAlert({ ...base, announcement: full })).toBe(true)
        expect(
            canToggleSeatAlert({ ...base, myId: '1', announcement: full })
        ).toBe(false)
        for (const state of ['joined', 'pending', 'rejected'] as const)
            expect(
                canToggleSeatAlert({ ...base, state, announcement: full })
            ).toBe(false)
        for (const closeReason of ['EXPIRED', 'MANUAL'] as const)
            expect(
                canToggleSeatAlert({
                    ...base,
                    announcement: post({ status: 'CLOSED', closeReason })
                })
            ).toBe(false)
        // 모집 기간이 지나도 다 찬 공고는 '마감'
        expect(
            announcementClosedLabel(
                { ...full, expiredAt: '2000-01-01T00:00' },
                Date.now()
            )
        ).toBe('마감')
        expect(
            announcementClosedLabel(
                post({
                    status: 'CLOSED',
                    closeReason: 'EXPIRED',
                    expiredAt: '2000-01-01T00:00'
                }),
                Date.now()
            )
        ).toBe('기간 만료')
    })

    it('켜기 실패에서 "이미 구독" 409 는 켜진 것으로, 그 밖은 원래대로 되돌린다', () => {
        expect(
            seatAlertAfterError(
                httpError(409, '이미 알림을 구독한 공고입니다.'),
                true
            )
        ).toBe(true)
        expect(
            seatAlertAfterError(httpError(409, '모집이 끝난 공고입니다.'), true)
        ).toBe(false)
        expect(seatAlertAfterError(new Error('network'), true)).toBe(false)
        // 끄기 실패면 켜진 채로 둔다
        expect(seatAlertAfterError(httpError(500), false)).toBe(true)
    })
})

describe('알림에서 들어온 공고(E2E-12)', () => {
    it('post 값은 양의 정수만 받는다', () => {
        expect(postIdParam('12')).toBe(12)
        for (const bad of [
            null,
            '',
            '0',
            '-1',
            '1.5',
            'abc',
            '1e3',
            '99999999999999999999'
        ])
            expect(postIdParam(bad)).toBeNull()
    })

    it('끝난 공고 안내: 구독이 끝났으면 함께 알린다', () => {
        expect(endedPostNotice(post({ status: 'CLOSED' }))).toBe(
            '모집이 끝난 공고예요.'
        )
        expect(
            endedPostNotice(
                post({
                    status: 'COMPLETED',
                    subscribedByMe: true,
                    subscriptionEnded: true
                })
            )
        ).toBe('모집이 끝난 공고예요. 빈자리 알림도 끝났어요.')
        expect(endedPostNotice(post({ status: 'CANCELED' }))).toBe(
            '작성자가 취소한 공고예요.'
        )
        expect(endedPostNotice(undefined)).toBe(
            '공고를 찾을 수 없어요. 삭제됐을 수 있어요.'
        )
    })
})

describe('참여 완료 대화상자(B-09)', () => {
    const person = { name: '참여자', profileImageUrl: '' }
    it('남은 한 자리를 채우면 모집 완료로 본다', () => {
        expect(
            fillsLastSeat(post({ targetCount: 3, participants: [person] }))
        ).toBe(false)
        expect(
            fillsLastSeat(
                post({ targetCount: 3, participants: [person, person] })
            )
        ).toBe(true)
    })
    it('마지막 자리를 채웠으면 대기실 입장하기', () => {
        expect(
            joinCompleteContent({
                outcome: 'joined',
                full: true,
                canAskPush: true
            })
        ).toEqual({
            title: '모집 완료!',
            description: '대기실에서 약속을 정해요.',
            acceptText: '대기실 입장하기',
            action: 'enter-room'
        })
    })
    it('마감을 확인하는 동안은 입장 버튼 대신 기다림', () => {
        expect(
            joinCompleteContent({
                outcome: 'joined',
                full: true,
                checking: true,
                canAskPush: true
            })
        ).toEqual({
            title: '참여했어요!',
            description: '모집이 끝났는지 확인하고 있어요.',
            acceptText: '대기실 확인 중…',
            action: 'wait'
        })
    })
    it('일반 참여는 푸시 권한을 물을 수 있을 때만 푸시 알림 켜기, 아니면 확인', () => {
        const ask = joinCompleteContent({
            outcome: 'joined',
            full: false,
            canAskPush: true
        })
        expect(ask.title).toBe('참여했어요!')
        expect(ask.acceptText).toBe('푸시 알림 켜기')
        expect(ask.action).toBe('enable-push')
        const granted = joinCompleteContent({
            outcome: 'joined',
            full: false,
            canAskPush: false
        })
        expect(granted.acceptText).toBe('확인')
        expect(granted.action).toBe('close')
    })
    it('승인제 신청은 모집 완료가 아니다', () => {
        const c = joinCompleteContent({
            outcome: 'pending',
            full: true,
            canAskPush: false
        })
        expect(c.title).toBe('신청했어요!')
        expect(c.acceptText).toBe('확인')
    })
})
