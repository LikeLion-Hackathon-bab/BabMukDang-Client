// BUG-G2a-05 회귀: 게시 요청이 실패해 다시 누르면 올린 사진과 작성 키를 다시 쓴다.
// 예전에는 다시 누를 때마다 사진을 새로 올렸고, 응답만 끊긴 경우 같은 글이 두 번 만들어졌다.
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import type { ArticlePostRequest } from '@/apis/dto'

const api = vi.hoisted(() => ({
    presignArticle: vi.fn(),
    uploadArticleS3: vi.fn(),
    postArticle: vi.fn()
}))
vi.mock('@/apis', () => api)
vi.mock('@/lib/compressImage', () => ({
    compressImage: async (file: File) => file
}))

import { AxiosError, AxiosHeaders } from 'axios'
import { newIdempotencyKey, useUploadArticle } from './articlesQuery'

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
const buildRequest = (cdnUrl: string) =>
    ({ imageUrl: cdnUrl, mealTime: '12:00:00' }) as ArticlePostRequest
const photo = (name: string) => new File(['x'], name, { type: 'image/jpeg' })

function setup() {
    let n = 0
    api.presignArticle.mockImplementation(async () => {
        n += 1
        return {
            putUrl: `https://put.test/${n}`,
            cdnUrl: `https://cdn.test/${n}.jpg`
        }
    })
    api.uploadArticleS3.mockResolvedValue(null)
    const onSuccess = vi.fn()
    const onError = vi.fn()
    const { result } = renderHook(() => useUploadArticle(onSuccess, onError), {
        wrapper
    })
    const submit = (file: File) =>
        act(() =>
            result.current.mutate({ currentUserId: '1', file, buildRequest })
        )
    return { submit, onSuccess, onError }
}

afterEach(() => vi.clearAllMocks())

describe('useUploadArticle 다시 시도', () => {
    it('게시가 실패한 뒤 다시 누르면 사진을 새로 올리지 않고 같은 주소와 키로 보낸다', async () => {
        const { submit, onSuccess, onError } = setup()
        api.postArticle
            .mockRejectedValueOnce(new Error('Network Error'))
            .mockResolvedValueOnce(undefined)
        const file = photo('a.jpg')

        submit(file)
        await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
        submit(file)
        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))

        expect(api.presignArticle).toHaveBeenCalledTimes(1)
        expect(api.uploadArticleS3).toHaveBeenCalledTimes(1)
        const [first, second] = api.postArticle.mock.calls.map(c => c[0])
        expect(second.imageUrl).toBe(first.imageUrl)
        expect(second.idempotencyKey).toBe(first.idempotencyKey)
        expect(first.idempotencyKey).toMatch(/^[A-Za-z0-9_-]{8,64}$/)
    })

    it('사진 올리기가 실패하면 다음에 다시 올린다', async () => {
        const { submit, onSuccess, onError } = setup()
        api.uploadArticleS3.mockRejectedValueOnce(new Error('upload failed'))
        api.postArticle.mockResolvedValue(undefined)
        const file = photo('a.jpg')

        submit(file)
        await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
        expect(api.postArticle).not.toHaveBeenCalled()
        submit(file)
        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))

        expect(api.uploadArticleS3).toHaveBeenCalledTimes(2)
        expect(api.postArticle.mock.calls[0][0].imageUrl).toBe(
            'https://cdn.test/2.jpg'
        )
    })

    it('다른 사진이나 게시가 끝난 사진은 새 주소와 새 키로 보낸다', async () => {
        const { submit, onSuccess } = setup()
        api.postArticle.mockResolvedValue(undefined)
        const file = photo('a.jpg')

        submit(file)
        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
        submit(photo('b.jpg'))
        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(2))
        submit(file)
        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(3))

        const sent = api.postArticle.mock.calls.map(c => c[0])
        expect(new Set(sent.map(r => r.imageUrl)).size).toBe(3)
        expect(new Set(sent.map(r => r.idempotencyKey)).size).toBe(3)
    })

    it('서버가 4xx 로 거절하면 다음에는 사진을 새로 올리고 새 키로 보낸다', async () => {
        const { submit, onSuccess, onError } = setup()
        api.postArticle
            .mockRejectedValueOnce(httpError(400))
            .mockResolvedValueOnce(undefined)
        const file = photo('a.jpg')

        submit(file)
        await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
        submit(file)
        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))

        expect(api.uploadArticleS3).toHaveBeenCalledTimes(2)
        const [first, second] = api.postArticle.mock.calls.map(c => c[0])
        expect(second.imageUrl).not.toBe(first.imageUrl)
        expect(second.idempotencyKey).not.toBe(first.idempotencyKey)
    })

    it('서버 5xx 뒤에는 같은 사진·키로 다시 보낸다', async () => {
        const { submit, onSuccess, onError } = setup()
        api.postArticle
            .mockRejectedValueOnce(httpError(503))
            .mockResolvedValueOnce(undefined)
        const file = photo('a.jpg')

        submit(file)
        await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
        submit(file)
        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))

        expect(api.uploadArticleS3).toHaveBeenCalledTimes(1)
        const [first, second] = api.postArticle.mock.calls.map(c => c[0])
        expect(second.idempotencyKey).toBe(first.idempotencyKey)
    })
})

describe('newIdempotencyKey', () => {
    it('randomUUID 가 없어도 서버 형식(영문·숫자·-, 8~64자)', () => {
        const orig = globalThis.crypto
        vi.stubGlobal('crypto', {})
        try {
            for (let i = 0; i < 20; i++)
                expect(newIdempotencyKey()).toMatch(/^[A-Za-z0-9_-]{8,64}$/)
        } finally {
            vi.stubGlobal('crypto', orig)
        }
        expect(newIdempotencyKey()).toMatch(/^[A-Za-z0-9_-]{8,64}$/)
    })
})
