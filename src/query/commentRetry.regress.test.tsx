// C-SP6 회귀: 댓글을 보냈는데 응답만 끊겨 다시 누르면 같은 작성 키로 보낸다(서버가 댓글을 하나만 만든다).
// 성공했거나 서버가 4xx 로 거절하면 키를 버리고, 다음 댓글은 새 키로 보낸다.
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import type { CommentPostRequest } from '@/apis/dto'

const api = vi.hoisted(() => ({ postArticleComment: vi.fn() }))
vi.mock('@/apis', () => api)

import { AxiosError, AxiosHeaders } from 'axios'
import { useCommentArticle } from './articlesQuery'

const httpError = (status: number) =>
    new AxiosError('x', String(status), undefined, undefined, {
        status,
        statusText: '',
        data: {},
        headers: {},
        config: { headers: new AxiosHeaders() }
    })

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>
        {children}
    </QueryClientProvider>
)

function setup() {
    const onSuccess = vi.fn()
    const onError = vi.fn()
    const { result } = renderHook(() => useCommentArticle(onSuccess, onError), {
        wrapper
    })
    const send = (articleId: number, comment: CommentPostRequest) =>
        act(() => result.current.mutate({ articleId, comment }))
    const keys = () =>
        api.postArticleComment.mock.calls.map(c => c[2] as string)
    return { send, onSuccess, onError, keys }
}

afterEach(() => vi.clearAllMocks())

describe('useCommentArticle 작성 키', () => {
    it('응답이 끊긴 뒤 같은 댓글을 다시 보내면 같은 키를 쓴다', async () => {
        const { send, onSuccess, onError, keys } = setup()
        api.postArticleComment
            .mockRejectedValueOnce(new Error('Network Error'))
            .mockResolvedValueOnce(undefined)

        send(7, { content: '맛있겠다' })
        await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
        send(7, { content: '맛있겠다' })
        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))

        const [first, second] = keys()
        expect(first).toMatch(/^[A-Za-z0-9_-]{8,64}$/)
        expect(second).toBe(first)
    })

    it('5xx 뒤에도 같은 키, 성공한 뒤 같은 글을 또 쓰면 새 키', async () => {
        const { send, onSuccess, onError, keys } = setup()
        api.postArticleComment
            .mockRejectedValueOnce(httpError(502))
            .mockResolvedValue(undefined)

        send(7, { content: '또 가자', parentCommentId: 3 })
        await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
        send(7, { content: '또 가자', parentCommentId: 3 })
        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
        send(7, { content: '또 가자', parentCommentId: 3 })
        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(2))

        const [a, b, c] = keys()
        expect(b).toBe(a)
        expect(c).not.toBe(a)
    })

    it('4xx 로 거절되면 키를 버린다(다른 댓글에 쓴 키 422 포함)', async () => {
        const { send, onSuccess, onError, keys } = setup()
        api.postArticleComment
            .mockRejectedValueOnce(httpError(422))
            .mockResolvedValueOnce(undefined)

        send(7, { content: '안녕' })
        await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
        send(7, { content: '안녕' })
        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))

        const [first, second] = keys()
        expect(second).not.toBe(first)
    })

    it('글·답글 대상·내용이 다르면 키를 나눠 쓰지 않는다', async () => {
        const { send, onError, keys } = setup()
        api.postArticleComment.mockRejectedValue(new Error('Network Error'))

        send(7, { content: '안녕' })
        await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
        send(8, { content: '안녕' })
        await waitFor(() => expect(onError).toHaveBeenCalledTimes(2))
        send(7, { content: '안녕', parentCommentId: 1 })
        await waitFor(() => expect(onError).toHaveBeenCalledTimes(3))
        send(7, { content: '안녕!' })
        await waitFor(() => expect(onError).toHaveBeenCalledTimes(4))

        expect(new Set(keys()).size).toBe(4)
    })
})
