import { describe, expect, it, vi } from 'vitest'
import { askReadyUserIds, lateFriendIds } from './waitingNudge'

describe('lateFriendIds', () => {
    const people = [{ userId: '1' }, { userId: '2' }, { userId: '3' }]
    it('나와 준비한 사람을 뺀다', () => {
        expect(lateFriendIds(people, 1, ['2'])).toEqual([3])
        expect(lateFriendIds(people, '1', [])).toEqual([2, 3])
        expect(lateFriendIds(people, 1, ['2', '3'])).toEqual([])
    })
    it('숫자가 아닌 id 는 버린다', () => {
        expect(
            lateFriendIds([{ userId: 'x' }, { userId: '4' }], 1, [])
        ).toEqual([4])
    })
})

describe('askReadyUserIds', () => {
    it('ack 의 readyUserIds 를 문자열로 돌려준다', async () => {
        const emitWithAck = vi
            .fn()
            .mockResolvedValue({ readyUserIds: [2, '3'] })
        const socket = { timeout: vi.fn(() => ({ emitWithAck })) }
        expect(await askReadyUserIds(socket)).toEqual(['2', '3'])
        expect(emitWithAck).toHaveBeenCalledWith('ready-users', {})
    })
    it('옛 서버·시간 초과·소켓 없음은 null', async () => {
        const timeoutErr = {
            timeout: () => ({
                emitWithAck: () => Promise.reject(new Error('timeout'))
            })
        }
        expect(await askReadyUserIds(timeoutErr)).toBeNull()
        expect(
            await askReadyUserIds({
                timeout: () => ({ emitWithAck: () => Promise.resolve({}) })
            })
        ).toBeNull()
        expect(await askReadyUserIds(null)).toBeNull()
    })
})
