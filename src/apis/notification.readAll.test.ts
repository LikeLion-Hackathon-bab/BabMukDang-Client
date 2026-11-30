import { beforeEach, describe, expect, it, vi } from 'vitest'

const patch = vi.fn()
vi.mock('./client', () => ({
    client: { patch: (...a: unknown[]) => patch(...a) }
}))

import { markAllNotificationsRead } from './notification'

describe('모두 읽음은 화면이 받은 목록까지만(BUG-G5-01)', () => {
    beforeEach(() => {
        patch.mockReset().mockResolvedValue({ status: 204 })
    })

    it('upToId 를 쿼리로 보낸다', async () => {
        await markAllNotificationsRead([3, 5], 9)
        expect(patch).toHaveBeenCalledTimes(1)
        expect(patch).toHaveBeenCalledWith(
            expect.stringMatching(/\/notifications\/read-all$/),
            null,
            { params: { upToId: 9 } }
        )
    })

    it('upToId 가 없으면 예전처럼 보낸다', async () => {
        await markAllNotificationsRead([3])
        expect(patch).toHaveBeenCalledWith(
            expect.stringMatching(/\/notifications\/read-all$/),
            null,
            undefined
        )
    })

    it('read-all 이 없는 서버(404)면 받은 안 읽은 알림만 하나씩 읽음', async () => {
        patch
            .mockRejectedValueOnce({ response: { status: 404 } })
            .mockResolvedValue({ status: 204 })
        await markAllNotificationsRead([3, 5], 9)
        const paths = patch.mock.calls.slice(1).map(c => c[0])
        expect(paths).toEqual([
            expect.stringMatching(/\/notifications\/3\/read$/),
            expect.stringMatching(/\/notifications\/5\/read$/)
        ])
    })
})
