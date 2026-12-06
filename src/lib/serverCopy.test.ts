import { describe, expect, it } from 'vitest'
import { AxiosError, type AxiosResponse } from 'axios'
import { apiErrorOf, springReasonCopy } from './serverCopy'

const httpError = (status: number, data: object = {}) =>
    new AxiosError('fail', String(status), undefined, undefined, {
        status,
        data
    } as AxiosResponse)

describe('서버 사유 문구를 화면 문구로(CE-02, CE-18, CE-19, CE-63)', () => {
    it('알려진 합니다체 사유는 해요체 문구로 바꾼다', () => {
        expect(
            springReasonCopy(
                httpError(409, { message: '이미 확정된 밥약입니다.' })
            )
        ).toBe('이미 확정된 밥약이에요. 내 밥약에서 확인해 주세요.')
        expect(
            springReasonCopy(
                httpError(409, {
                    message: '참여자가 있는 공고는 삭제할 수 없습니다.'
                })
            )
        ).toBe('참여한 친구가 있어서 삭제할 수 없어요. 공고를 마감해 주세요.')
    })

    it('모집 중인 공고가 이미 있으면 해요체로 안내한다(TimeToEat#461)', () => {
        expect(
            springReasonCopy(
                httpError(409, { message: '모집 중인 공고가 이미 있습니다.' })
            )
        ).toBe('모집 중인 공고가 이미 있어요.\n마감하면 새로 올릴 수 있어요.')
    })

    it('빈자리 알림·승인제 사유도 해요체로 바꾼다(E2E-12)', () => {
        const cases: [string, string][] = [
            [
                '거절된 신청은 다시 보낼 수 없습니다.',
                '거절된 신청은 다시 보낼 수 없어요.'
            ],
            [
                '모집 중인 공고만 승인할 수 있습니다.',
                '모집이 끝난 공고라 승인할 수 없어요.'
            ],
            ['이미 처리된 신청입니다.', '이미 승인하거나 거절한 신청이에요.'],
            [
                '내 공고는 알림을 받을 수 없습니다.',
                '내가 올린 공고는 빈자리 알림을 켤 수 없어요.'
            ],
            ['모집이 끝난 공고입니다.', '모집이 끝난 공고예요.'],
            [
                '이미 알림을 구독한 공고입니다.',
                '이미 빈자리 알림을 켜 둔 공고예요.'
            ],
            [
                '빈자리 알림은 50개까지 켤 수 있습니다.',
                '빈자리 알림은 50개까지 켤 수 있어요. 안 쓰는 알림을 먼저 꺼 주세요.'
            ],
            [
                '거절된 공고는 알림을 받을 수 없습니다.',
                '신청이 거절된 공고라 빈자리 알림을 켤 수 없어요.'
            ]
        ]
        for (const [server, screen] of cases)
            expect(springReasonCopy(httpError(409, { message: server }))).toBe(
                screen
            )
    })

    it('모르는 사유와 axios 오류가 아닌 값은 undefined', () => {
        expect(
            springReasonCopy(httpError(409, { message: 'Conflict' }))
        ).toBeUndefined()
        expect(springReasonCopy(httpError(500))).toBeUndefined()
        expect(springReasonCopy(new Error('x'))).toBeUndefined()
    })

    it('apiErrorOf는 상태·code·message를 꺼낸다', () => {
        expect(
            apiErrorOf(httpError(400, { code: 'REQUEST_001', message: 'm' }))
        ).toEqual({ status: 400, code: 'REQUEST_001', message: 'm' })
        expect(apiErrorOf('x')).toEqual({})
    })

    it('같은 시간대 밥약은 하나라는 사유를 해요체로 안내한다(N-B1)', () => {
        expect(
            springReasonCopy(
                httpError(409, {
                    message: '같은 시간대에 다른 밥약이 있습니다.'
                })
            )
        ).toBe(
            '앞뒤 2시간 안에 다른 밥약이 있어요. 내 밥약에서 시간을 확인해 주세요.'
        )
        expect(
            springReasonCopy(
                httpError(409, {
                    message: '같은 시간대에 다른 밥약이 있는 신청입니다.'
                })
            )
        ).toBe('이 친구는 같은 시간대에 다른 밥약이 생겨 승인할 수 없어요.')
    })
})
