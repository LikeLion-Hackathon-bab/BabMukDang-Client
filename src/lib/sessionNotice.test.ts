import { AxiosError, type AxiosResponse } from 'axios'
import { describe, expect, it } from 'vitest'
import { sessionRestoreNotice } from './sessionNotice'

const withStatus = (status: number) =>
    new AxiosError('fail', String(status), undefined, undefined, {
        status,
        data: {}
    } as AxiosResponse)

describe('로그인 복원 실패 안내(CE-34)', () => {
    it('응답이 없으면 연결 문제로 알린다', () => {
        expect(
            sessionRestoreNotice(new AxiosError('Network Error', 'ERR_NETWORK'))
        ).toBe(
            '인터넷 연결이 불안정해요. 연결을 확인하고 다시 로그인해 주세요.'
        )
    })
    it('5xx는 서버 문제로 알린다', () => {
        expect(sessionRestoreNotice(withStatus(502))).toBe(
            '지금 서버에 연결할 수 없어요. 잠시 후 다시 로그인해 주세요.'
        )
    })
    it('로그인이 풀린 경우와 axios 오류가 아닌 값은 알리지 않는다', () => {
        expect(sessionRestoreNotice(withStatus(401))).toBeUndefined()
        expect(sessionRestoreNotice(withStatus(400))).toBeUndefined()
        expect(sessionRestoreNotice(new Error('session ended'))).toBeUndefined()
    })
})
