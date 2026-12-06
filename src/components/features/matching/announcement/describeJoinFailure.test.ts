import { describe, expect, it } from 'vitest'
import { AxiosError, type AxiosResponse } from 'axios'
import { describeJoinFailure } from './AnnouncementJoinButton'

function httpError(status: number, message?: string) {
    return new AxiosError('fail', String(status), undefined, undefined, {
        status,
        data: message === undefined ? {} : { message }
    } as AxiosResponse)
}

describe('describeJoinFailure (C-F32)', () => {
    it('경합에서 지면 화면 문구로 안내하고 참여 완료로 보지 않는다(CE-01)', () => {
        for (const reason of [
            '마감되었거나 인원이 가득 찬 공고입니다.',
            '이미 마감되었거나 인원이 가득 찬 공고입니다'
        ])
            expect(describeJoinFailure(httpError(409, reason))).toEqual({
                message:
                    '모집이 끝났거나 자리가 다 찼어요. 다른 공고를 둘러보세요.',
                joined: false
            })
    })

    it('모르는 409 사유는 서버 문구 대신 기본 안내를 쓴다', () => {
        expect(describeJoinFailure(httpError(409, '새 사유입니다.'))).toEqual({
            message: '이미 참여했거나 모집이 끝난 공고예요.',
            joined: false
        })
    })

    it('같은 시간대 다른 밥약이 있으면 그 이유를 알리고 참여로 보지 않는다(N-B1)', () => {
        expect(
            describeJoinFailure(
                httpError(409, '같은 시간대에 다른 밥약이 있습니다.')
            )
        ).toEqual({
            message:
                '앞뒤 2시간 안에 다른 밥약이 있어요. 내 밥약에서 시간을 확인해 주세요.',
            joined: false
        })
    })

    it('이미 신청한 공고면 참여 완료로 본다', () => {
        expect(
            describeJoinFailure(httpError(409, '이미 신청한 공고입니다.'))
        ).toEqual({ message: '이미 참여한 공고예요.', joined: true })
    })

    it('409 문구가 없으면 기본 안내를 쓴다', () => {
        expect(describeJoinFailure(httpError(409))).toEqual({
            message: '이미 참여했거나 모집이 끝난 공고예요.',
            joined: false
        })
    })

    it('410, 404, 400은 원인별 안내를 쓴다', () => {
        expect(describeJoinFailure(httpError(410)).message).toBe(
            '모집 기간이 끝난 공고예요.'
        )
        expect(describeJoinFailure(httpError(404)).message).toBe(
            '삭제된 공고예요. 다른 공고를 둘러보세요.'
        )
        expect(describeJoinFailure(httpError(400)).message).toBe(
            '참여할 수 없는 공고예요.'
        )
    })

    it('403 내 공고 참여는 다시 시도 대신 이유를 알려 준다', () => {
        expect(
            describeJoinFailure(
                httpError(403, '자신의 공고에는 신청할 수 없습니다.')
            ).message
        ).toBe('내가 올린 공고에는 참여할 수 없어요.')
    })
})
