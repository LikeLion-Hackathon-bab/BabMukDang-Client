import { describe, expect, it, vi } from 'vitest'

import {
    createRuntimeConfigLoader,
    RUNTIME_CONFIG_PATH,
    RUNTIME_CONFIG_TTL_MS
} from './runtimeConfig'
import { parseWsUrl, runtimeConfigJson } from './runtimeConfigFile'

// 서버 주소는 runtime-config.json 을 먼저, 못 읽으면 env(C-FU1, 보안 RX-3)
const ENV = 'https://ws.old-ip.sslip.io'
const NEW = 'https://ws.new-ip.sslip.io'

const okJson = (body: unknown) =>
    vi.fn(async () => ({ ok: true, json: async () => body }))

describe('runtime-config 읽기', () => {
    it('파일의 wsUrl 을 쓴다. 캐시 없이(no-store) 같은 출처에서 쿠키 없이 받는다', async () => {
        const fetcher = okJson({ wsUrl: `${NEW}/` })
        const loader = createRuntimeConfigLoader({
            fallback: () => ENV,
            fetcher
        })
        await expect(loader.wsUrl()).resolves.toBe(NEW)
        expect(fetcher).toHaveBeenCalledWith(
            RUNTIME_CONFIG_PATH,
            expect.objectContaining({ cache: 'no-store', credentials: 'omit' })
        )
    })

    it.each([
        [
            '네트워크 실패',
            vi.fn(async () => Promise.reject(new TypeError('offline')))
        ],
        ['404', vi.fn(async () => ({ ok: false, json: async () => ({}) }))],
        // 파일이 없으면 Vercel rewrite 가 index.html 을 200 으로 준다
        [
            'JSON 이 아님',
            vi.fn(async () => ({
                ok: true,
                json: async () => {
                    throw new SyntaxError('Unexpected token <')
                }
            }))
        ],
        ['wsUrl 없음', okJson({})],
        ['http(s) 아님', okJson({ wsUrl: 'javascript:alert(1)' })],
        ['계정 정보가 든 주소', okJson({ wsUrl: 'https://a:b@evil.example' })]
    ])('%s 이면 env 값으로 돌아간다', async (_name, fetcher) => {
        const loader = createRuntimeConfigLoader({
            fallback: () => ENV,
            fetcher
        })
        await expect(loader.wsUrl()).resolves.toBe(ENV)
    })

    it('정한 시간 안에 못 받으면 요청을 끊고 env 값으로 간다', async () => {
        vi.useFakeTimers()
        try {
            const fetcher = vi.fn(
                (_url: string, init?: RequestInit) =>
                    new Promise<never>((_resolve, reject) => {
                        init?.signal?.addEventListener('abort', () =>
                            reject(new DOMException('aborted', 'AbortError'))
                        )
                    })
            )
            const loader = createRuntimeConfigLoader({
                fallback: () => ENV,
                fetcher,
                timeoutMs: 3000
            })
            const got = loader.wsUrl()
            await vi.advanceTimersByTimeAsync(3000)
            await expect(got).resolves.toBe(ENV)
        } finally {
            vi.useRealTimers()
        }
    })

    it('받은 값은 잠깐 기억하고, 시간이 지나면 다시 받는다. 동시에 부르면 한 번만 받는다', async () => {
        let t = 0
        const fetcher = okJson({ wsUrl: NEW })
        const loader = createRuntimeConfigLoader({
            fallback: () => ENV,
            fetcher,
            now: () => t
        })
        await Promise.all([loader.wsUrl(), loader.wsUrl()])
        expect(fetcher).toHaveBeenCalledTimes(1)
        expect(loader.peek()).toBe(NEW)
        t += RUNTIME_CONFIG_TTL_MS
        expect(loader.peek()).toBeNull()
        await loader.wsUrl()
        expect(fetcher).toHaveBeenCalledTimes(2)
    })

    it('실패는 기억하지 않는다(다음에 다시 읽어 본다)', async () => {
        const fetcher = vi
            .fn()
            .mockRejectedValueOnce(new TypeError('offline'))
            .mockResolvedValueOnce({
                ok: true,
                json: async () => ({ wsUrl: NEW })
            })
        const loader = createRuntimeConfigLoader({
            fallback: () => ENV,
            fetcher
        })
        await expect(loader.wsUrl()).resolves.toBe(ENV)
        expect(loader.peek()).toBeNull()
        await expect(loader.wsUrl()).resolves.toBe(NEW)
    })
})

describe('runtime-config 만들기(빌드)', () => {
    it('VITE_WEBSOCKET_URL 로 {"wsUrl"} 을 만든다', () => {
        expect(
            JSON.parse(
                runtimeConfigJson({ VITE_WEBSOCKET_URL: `${NEW}/` }) ?? ''
            )
        ).toEqual({ wsUrl: NEW })
    })

    it('비었거나 틀린 값이면 만들지 않는다', () => {
        expect(runtimeConfigJson({})).toBeNull()
        expect(
            runtimeConfigJson({ VITE_WEBSOCKET_URL: 'not a url' })
        ).toBeNull()
    })

    it('parseWsUrl 은 http(s) 만 받는다', () => {
        expect(parseWsUrl('http://localhost:3000')).toBe(
            'http://localhost:3000'
        )
        expect(parseWsUrl('wss://x.example')).toBeNull()
        expect(parseWsUrl(42)).toBeNull()
    })
})
