import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const del = vi.fn()
vi.mock('./client', () => ({
    client: { delete: (...a: unknown[]) => del(...a) }
}))

import { forgetPushToken, unregisterPushTokenBeforeLogout } from './push'

const KEY = 'bmd-push-token'

describe('로그아웃 전 푸시 토큰 해제(F87, r4-m1)', () => {
    beforeEach(() => {
        localStorage.clear()
        del.mockReset()
    })
    afterEach(() => vi.useRealTimers())

    it('DELETE 가 성공하면 기억한 토큰을 지운다', async () => {
        localStorage.setItem(KEY, 'tok-1')
        del.mockResolvedValue({})
        await unregisterPushTokenBeforeLogout()
        expect(del).toHaveBeenCalledTimes(1)
        expect(localStorage.getItem(KEY)).toBeNull()
    })

    it('DELETE 가 실패하면 토큰을 남겨 다음에 다시 지울 수 있다', async () => {
        localStorage.setItem(KEY, 'tok-1')
        del.mockRejectedValue(new Error('500'))
        await unregisterPushTokenBeforeLogout()
        expect(localStorage.getItem(KEY)).toBe('tok-1')
    })

    it('시간을 넘기면 기다리지 않고, 토큰은 남긴다', async () => {
        vi.useFakeTimers()
        localStorage.setItem(KEY, 'tok-1')
        del.mockReturnValue(new Promise(() => {}))
        const done = unregisterPushTokenBeforeLogout(1500)
        await vi.advanceTimersByTimeAsync(1500)
        await done
        expect(localStorage.getItem(KEY)).toBe('tok-1')
    })

    it('기억한 토큰이 없으면 요청하지 않는다', async () => {
        await unregisterPushTokenBeforeLogout()
        expect(del).not.toHaveBeenCalled()
    })
})

describe('탈퇴 뒤 푸시 토큰 잊기', () => {
    it('요청 없이 기억한 토큰만 지운다', () => {
        localStorage.setItem(KEY, 'tok-1')
        del.mockReset()
        forgetPushToken()
        expect(localStorage.getItem(KEY)).toBeNull()
        expect(del).not.toHaveBeenCalled()
    })
})
