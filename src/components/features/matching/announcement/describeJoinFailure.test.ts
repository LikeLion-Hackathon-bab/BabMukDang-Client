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
    it('경합에서 지면 서버 문구를 그대로 쓰고 참여 완료로 보지 않는다', () => {
        expect(
            describeJoinFailure(
                httpError(409, '이미 마감되었거나 인원이 가득 찬 공고입니다')
            )
        ).toEqual({
            message: '이미 마감되었거나 인원이 가득 찬 공고입니다',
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

    it('410과 404는 원인별 안내를 쓴다', () => {
        expect(describeJoinFailure(httpError(410)).message).toBe(
            '만료된 공고예요.'
        )
        expect(describeJoinFailure(httpError(404)).message).toBe(
            '없어진 공고예요.'
        )
    })
})
