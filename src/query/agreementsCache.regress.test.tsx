import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

// 서버 GET/POST /members/me/agreements 를 흉내 낸다. 알림 설정과 약관 화면이 같은 자원을 쓴다(CQ-8).
const get = vi.fn()
const post = vi.fn()
vi.mock('@/apis/client', () => ({
    client: {
        get: (url: string) => get(url),
        post: (url: string, body: unknown) => post(url, body)
    }
}))

import { useMyAgreements } from './termsQuery'
import {
    useMarketingAgreement,
    useUpdateMarketingAgreement
} from './notificationSettingsQuery'

const status = (marketing: boolean) => ({
    allRequiredAgreed: true,
    items: [
        {
            type: 'SERVICE',
            title: '서비스 이용약관',
            required: true,
            currentVersion: 'v1',
            agreed: true,
            agreedVersion: 'v1',
            changedAt: '2026-12-01T10:00:00'
        },
        {
            type: 'MARKETING',
            title: '광고성 정보 수신',
            required: false,
            currentVersion: 'v1',
            agreed: marketing,
            agreedVersion: marketing ? 'v1' : null,
            changedAt: '2026-12-08T09:00:00'
        }
    ]
})

const ok = (data: unknown) => ({ data: { code: 200, message: '', data } })

function setup() {
    const cache = new QueryClient({
        defaultOptions: { queries: { retry: false } }
    })
    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={cache}>{children}</QueryClientProvider>
    )
    return { cache, wrapper }
}

afterEach(() => {
    vi.clearAllMocks()
})

describe('광고성 정보 동의 캐시', () => {
    it('알림 설정에서 바꾸면 약관 화면(myAgreements)도 새 값을 보여 준다', async () => {
        const { wrapper } = setup()
        get.mockResolvedValue(ok(status(true)))
        post.mockResolvedValue(ok(status(false)))

        // 약관 화면을 먼저 열어 캐시를 채운다(staleTime Infinity)
        const terms = renderHook(() => useMyAgreements(true), { wrapper })
        await waitFor(() => expect(terms.result.current.data).toBeDefined())
        terms.unmount()

        const settings = renderHook(
            () => ({
                marketing: useMarketingAgreement(),
                update: useUpdateMarketingAgreement(vi.fn(), vi.fn())
            }),
            { wrapper }
        )
        await waitFor(() =>
            expect(settings.result.current.marketing.data?.agreed).toBe(true)
        )
        await act(async () => {
            await settings.result.current.update.mutateAsync({
                version: 'v1',
                agreed: false
            })
        })
        await waitFor(() =>
            expect(settings.result.current.marketing.data?.agreed).toBe(false)
        )
        settings.unmount()

        // 다시 약관 화면: 새로 받지 않아도 바뀐 값이어야 한다
        get.mockClear()
        const again = renderHook(() => useMyAgreements(true), { wrapper })
        const marketing = again.result.current.data?.items.find(
            i => i.type === 'MARKETING'
        )
        expect(marketing?.agreed).toBe(false)
        expect(get).not.toHaveBeenCalled()
    })

    it('서버에 동의 API가 없으면(404) 광고 항목을 숨기고 다시 묻지 않는다', async () => {
        const { wrapper } = setup()
        get.mockRejectedValue(
            Object.assign(new Error('404'), { response: { status: 404 } })
        )
        const { result } = renderHook(() => useMarketingAgreement(), {
            wrapper
        })
        await waitFor(() => expect(result.current.isError).toBe(true))
        expect(result.current.data).toBeUndefined()
        expect(get).toHaveBeenCalledTimes(1)
    })

    it('MARKETING 항목이 없으면 null', async () => {
        const { wrapper } = setup()
        get.mockResolvedValue(
            ok({ allRequiredAgreed: true, items: [status(true).items[0]] })
        )
        const { result } = renderHook(() => useMarketingAgreement(), {
            wrapper
        })
        await waitFor(() => expect(result.current.isSuccess).toBe(true))
        expect(result.current.data).toBeNull()
    })
})
