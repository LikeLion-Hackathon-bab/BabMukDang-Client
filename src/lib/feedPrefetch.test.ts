import { afterEach, describe, expect, it, vi } from 'vitest'
import { takeFeedPrefetch } from './feedPrefetch'

// index.html 이 먼저 보낸 홈 피드 요청을 앱이 한 번만, 맞을 때만 쓴다(C-PF8)
const page = { content: [{ articleId: 1 }], last: true }
const URL = '/api/v1/articles/home?page=0'

function stub(prefetch: unknown) {
    vi.stubGlobal('window', { __bmdFeedPrefetch: prefetch })
    return globalThis.window as unknown as { __bmdFeedPrefetch?: unknown }
}

afterEach(() => vi.unstubAllGlobals())

describe('takeFeedPrefetch(C-PF8)', () => {
    it('주소·토큰이 같고 30초 안이면 미리 받은 첫 쪽을 쓰고, 한 번만 꺼낸다', async () => {
        const w = stub({
            url: URL,
            token: 't1',
            at: 1_000,
            promise: Promise.resolve(page)
        })
        expect(await takeFeedPrefetch(URL, 't1', 2_000)).toBe(page)
        expect(w.__bmdFeedPrefetch).toBeUndefined()
        expect(await takeFeedPrefetch(URL, 't1', 2_000)).toBeNull()
    })

    it('토큰이 바뀌었으면(갱신·다른 계정) 쓰지 않는다', async () => {
        stub({ url: URL, token: 't0', at: 0, promise: Promise.resolve(page) })
        expect(await takeFeedPrefetch(URL, 't1', 10)).toBeNull()
    })

    it('30초가 지났으면 쓰지 않는다', async () => {
        stub({ url: URL, token: 't1', at: 0, promise: Promise.resolve(page) })
        expect(await takeFeedPrefetch(URL, 't1', 30_001)).toBeNull()
    })

    it('실패(401 등으로 null)나 모양이 다른 응답이면 쓰지 않는다', async () => {
        stub({ url: URL, token: 't1', at: 0, promise: Promise.resolve(null) })
        expect(await takeFeedPrefetch(URL, 't1', 10)).toBeNull()
        stub({
            url: URL,
            token: 't1',
            at: 0,
            promise: Promise.resolve({ code: 401 })
        })
        expect(await takeFeedPrefetch(URL, 't1', 10)).toBeNull()
        stub({
            url: URL,
            token: 't1',
            at: 0,
            promise: Promise.reject(new Error('offline'))
        })
        expect(await takeFeedPrefetch(URL, 't1', 10)).toBeNull()
    })

    it('미리 받기가 없으면 null', async () => {
        stub(undefined)
        expect(await takeFeedPrefetch(URL, 't1', 10)).toBeNull()
    })
})
