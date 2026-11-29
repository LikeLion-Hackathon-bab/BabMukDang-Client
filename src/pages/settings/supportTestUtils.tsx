import type { ReactNode } from 'react'
import { render } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, AxiosHeaders } from 'axios'

// 설정 아래 화면 시험 공용(경로 하나와 그 주변 경로를 띄운다)
export function LocationProbe({ label }: { label: string }) {
    const location = useLocation()
    return (
        <p>
            {label}:{(location.state as { notice?: string } | null)?.notice}
        </p>
    )
}

export function renderAt(
    path: string | { pathname: string; state?: unknown },
    routes: { path: string; element: ReactNode }[]
) {
    const qc = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false }
        }
    })
    return {
        qc,
        ...render(
            <QueryClientProvider client={qc}>
                <MemoryRouter initialEntries={[path]}>
                    <Routes>
                        {routes.map(r => (
                            <Route
                                key={r.path}
                                path={r.path}
                                element={r.element}
                            />
                        ))}
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        )
    }
}

export function apiError(status: number, code?: string, blob = false) {
    const headers = new AxiosHeaders()
    const body = code ? { code } : {}
    return new AxiosError('x', String(status), { headers }, null, {
        status,
        statusText: '',
        headers: {},
        config: { headers },
        data: blob
            ? new Blob([JSON.stringify(body)], { type: 'application/json' })
            : body
    })
}
