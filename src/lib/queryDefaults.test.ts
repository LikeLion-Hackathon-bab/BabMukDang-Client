import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { QUERY_DEFAULTS } from './queryDefaults'

// react-query 기본 staleTime 30초(C-SP3). 화면에 들어오는 것(observer 붙이기)을 흉내 낸다.
const settle = () => new Promise(r => setTimeout(r, 0))

const visit = async (
    client: QueryClient,
    key: string[],
    queryFn: () => Promise<number>,
    staleTime?: number
) => {
    const observer = new QueryObserver(client, {
        queryKey: key,
        queryFn,
        ...(staleTime === undefined ? {} : { staleTime })
    })
    const off = observer.subscribe(() => {})
    await settle()
    off()
}

describe('QUERY_DEFAULTS', () => {
    afterEach(() => vi.useRealTimers())

    it('30초 안에 다시 들어오면 다시 받지 않는다', async () => {
        const client = new QueryClient({ defaultOptions: QUERY_DEFAULTS })
        const fn = vi.fn(async () => 1)
        await visit(client, ['homeArticles'], fn)
        await visit(client, ['homeArticles'], fn)
        expect(fn).toHaveBeenCalledTimes(1)
    })

    it('30초가 지나면 들어올 때 다시 받는다', async () => {
        vi.useFakeTimers({ toFake: ['Date'] })
        const client = new QueryClient({ defaultOptions: QUERY_DEFAULTS })
        const fn = vi.fn(async () => 1)
        await visit(client, ['homeArticles'], fn)
        vi.setSystemTime(Date.now() + 30_001)
        await visit(client, ['homeArticles'], fn)
        expect(fn).toHaveBeenCalledTimes(2)
    })

    it('글을 쓴 뒤(invalidateQueries) 홈에 오면 30초 안이어도 새로 받는다', async () => {
        const client = new QueryClient({ defaultOptions: QUERY_DEFAULTS })
        const fn = vi.fn(async () => 1)
        await visit(client, ['homeArticles'], fn)
        // SearchRestaurantPage 가 글을 올린 뒤 하는 일
        await client.invalidateQueries()
        await visit(client, ['homeArticles'], fn)
        expect(fn).toHaveBeenCalledTimes(2)
    })

    it('staleTime 0 을 둔 쿼리는 들어올 때마다 받는다', async () => {
        const client = new QueryClient({ defaultOptions: QUERY_DEFAULTS })
        const fn = vi.fn(async () => 1)
        await visit(client, ['meetings', '1'], fn, 0)
        await visit(client, ['meetings', '1'], fn, 0)
        expect(fn).toHaveBeenCalledTimes(2)
    })
})
