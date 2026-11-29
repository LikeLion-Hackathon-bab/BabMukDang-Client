import { render } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, AxiosHeaders } from 'axios'
import { MemoryRouter } from 'react-router-dom'
import type { ReactNode } from 'react'

// 친구 요청 화면 시험 공용: 가짜 응답 모양·오류·렌더.
export const ok = <T,>(data: T) => ({ code: 200, message: '', data })

export function apiError(status: number, code: string) {
    const config = { headers: new AxiosHeaders() }
    return new AxiosError('x', 'ERR', config, null, {
        status,
        statusText: '',
        headers: {},
        config,
        data: { code, message: '서버 문구입니다.' }
    })
}

export function deferred<T>() {
    let resolve!: (v: T) => void
    let reject!: (e: unknown) => void
    const promise = new Promise<T>((res, rej) => {
        resolve = res
        reject = rej
    })
    return { promise, resolve, reject }
}

export function renderWithClient(ui: ReactNode, path = '/') {
    const cache = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false }
        }
    })
    render(
        <QueryClientProvider client={cache}>
            <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
        </QueryClientProvider>
    )
    return cache
}
