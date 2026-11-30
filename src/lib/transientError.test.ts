import { describe, expect, it } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'
import { IDEMPOTENT_RETRY, isTransientServerError } from './transientError'

const withStatus = (status: number) =>
    new AxiosError('x', 'ERR_BAD_RESPONSE', undefined, undefined, {
        status,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: null
    })

describe('isTransientServerError (TM-2)', () => {
    it('배포 중 502·503·504와 연결 오류는 다시 보낼 만하다', () => {
        expect(isTransientServerError(withStatus(502))).toBe(true)
        expect(isTransientServerError(withStatus(503))).toBe(true)
        expect(isTransientServerError(withStatus(504))).toBe(true)
        expect(
            isTransientServerError(
                new AxiosError('Network Error', 'ERR_NETWORK')
            )
        ).toBe(true)
    })
    it('4xx·500·취소·일반 오류는 다시 보내지 않는다', () => {
        expect(isTransientServerError(withStatus(400))).toBe(false)
        expect(isTransientServerError(withStatus(401))).toBe(false)
        expect(isTransientServerError(withStatus(404))).toBe(false)
        expect(isTransientServerError(withStatus(500))).toBe(false)
        expect(
            isTransientServerError(new AxiosError('c', 'ERR_CANCELED'))
        ).toBe(false)
        expect(isTransientServerError(new Error('x'))).toBe(false)
        expect(
            isTransientServerError(
                new AxiosError('세션 끝', 'ERR_SESSION_ENDED')
            )
        ).toBe(false)
        expect(
            isTransientServerError(new AxiosError('timeout', 'ECONNABORTED'))
        ).toBe(true)
    })
    it('최대 두 번, 1초·2초 쉬고', () => {
        const e = withStatus(502)
        expect(IDEMPOTENT_RETRY.retry(0, e)).toBe(true)
        expect(IDEMPOTENT_RETRY.retry(1, e)).toBe(true)
        expect(IDEMPOTENT_RETRY.retry(2, e)).toBe(false)
        expect(IDEMPOTENT_RETRY.retry(0, withStatus(400))).toBe(false)
        expect(IDEMPOTENT_RETRY.retryDelay(0)).toBe(1000)
        expect(IDEMPOTENT_RETRY.retryDelay(1)).toBe(2000)
    })
})
