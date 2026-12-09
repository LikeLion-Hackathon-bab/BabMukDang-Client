import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, AxiosHeaders } from 'axios'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ getArticle: vi.fn() }))
vi.mock('@/apis', () => ({ getArticle: api.getArticle }))

import { useGetArticle } from './articlesQuery'

const httpError = (status: number, code: string) =>
    new AxiosError('fail', String(status), undefined, undefined, {
        status,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { code, message: 'x' }
    })

// 앱과 같은 기본값(한 번 더 묻기). 다시 묻기 사이 기다림만 없앤다
function setup() {
    const cache = new QueryClient({
        defaultOptions: { queries: { retry: 1, retryDelay: 0 } }
    })
    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={cache}>{children}</QueryClientProvider>
    )
    return renderHook(() => useGetArticle(5), { wrapper }).result
}

describe('글 단건 조회 404 는 다시 묻지 않는다(C-UX2b)', () => {
    it('ARTICLE_HIDDEN 이면 한 번만 묻고 바로 오류를 준다', async () => {
        api.getArticle.mockReset()
        api.getArticle.mockRejectedValue(httpError(404, 'ARTICLE_HIDDEN'))
        const result = setup()
        await waitFor(() => expect(result.current.error).toBeTruthy())
        expect(api.getArticle).toHaveBeenCalledTimes(1)
    })

    it('ARTICLE_NOT_FOUND 도 한 번만 묻는다', async () => {
        api.getArticle.mockReset()
        api.getArticle.mockRejectedValue(httpError(404, 'ARTICLE_NOT_FOUND'))
        const result = setup()
        await waitFor(() => expect(result.current.error).toBeTruthy())
        expect(api.getArticle).toHaveBeenCalledTimes(1)
    })

    it('서버 오류(500)는 지금처럼 한 번 더 묻는다', async () => {
        api.getArticle.mockReset()
        api.getArticle.mockRejectedValue(httpError(500, 'INTERNAL'))
        const result = setup()
        await waitFor(() => expect(result.current.error).toBeTruthy())
        expect(api.getArticle).toHaveBeenCalledTimes(2)
    })
})
